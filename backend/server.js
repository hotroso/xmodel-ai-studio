require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { connectDb, getDb, ObjectId } = require('./db');
const { AUTH_ENABLED, authenticate, registerAuthRoutes } = require('./auth');
const { validateTable } = require('./collections');
const { IMAGE_PROCESSOR_MODE, processUploadedImage } = require('./imageProcessor');

const app = express();

// Multer config for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  exposedHeaders: ['X-Total-Count', 'RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset']
}));
app.use(express.json({ limit: '50mb' }));

// Public health check, auth routes & static tracker (before auth middleware)
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    version: '2.0.0',
    authEnabled: AUTH_ENABLED,
    imageProcessorMode: IMAGE_PROCESSOR_MODE,
    timestamp: new Date().toISOString()
  });
});

app.get('/tracker.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'tracker.html'));
});

// Optional built-in static CDN serving for standalone local dev
const staticCdnDir = process.env.CDN_DIR || path.join(__dirname, '../cdn/images');
app.use('/cdn/images', express.static(staticCdnDir, {
  maxAge: '1y',
  immutable: true,
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
}));

// Register /auth/config, /auth/login, /auth/me
registerAuthRoutes(app);

// Protect all API & upload routes below
app.use(authenticate);

// Enforce collection whitelist on all /rest/v1 routes
app.use('/rest/v1/bulk/:table', validateTable);
app.use('/rest/v1/:table', (req, res, next) => {
  if (req.params.table === 'bulk') return next();
  return validateTable(req, res, next);
});

// Rate limiting (skip internal service-to-service worker requests)
app.use('/rest/v1', rateLimit({
  windowMs: 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT || '300'),
  skip: (req) => req.user?.authType === 'apikey',
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' }
}));

// Helper: Validate field name to prevent NoSQL injection
const isValidField = (field) => /^[a-zA-Z0-9_.]{1,64}$/.test(field);

// Helper: Get schema from header
const getSchema = (req) => {
  return req.headers['x-schema'] || req.query.schema || 'default';
};

// Helper: Build filter from query params
const buildFilter = (query) => {
  const filter = {};

  // Reserved keys that are not filters
  const reserved = ['apikey', 'schema', '_limit', '_offset', '_sort', '_page', '_groupBy', '_latestBy', '_fields', '_search', '_searchFields'];

  Object.keys(query).forEach(key => {
    if (reserved.includes(key)) return;

    let value = query[key];

    // Advanced filtering: key=op:value
    // Operators: gt, gte, lt, lte, ne, like, in
    if (typeof value === 'string' && value.includes(':')) {
      const parts = value.split(':');
      const op = parts[0];
      const val = parts.slice(1).join(':'); // Rejoin rest in case value has :

      switch (op) {
        case 'gt': filter[key] = { $gt: val }; break;
        case 'gte': filter[key] = { $gte: val }; break;
        case 'lt': filter[key] = { $lt: val }; break;
        case 'lte': filter[key] = { $lte: val }; break;
        case 'ne': filter[key] = { $ne: val }; break;
        case 'like': filter[key] = { $regex: val, $options: 'i' }; break;
        case 'in': filter[key] = { $in: val.split(',') }; break;
        default: filter[key] = value; // Treat as exact match if op not recognized
      }
    } else {
      filter[key] = value;
    }

    // Handle specific mappings
    if (key === 'id') {
      // logic moved to inside if needed, but handled by direct mapping below if simple
      // but here we are building the filter object directly
    }
  });

  // Convert id to _id for MongoDB if it exists in filter
  if (filter.id) {
    if (typeof filter.id === 'object') {
      // Handle advanced filter on id? usually id is exact, but let's support it via _id mapping
      filter._id = filter.id;
    } else {
      filter._id = filter.id;
    }
    delete filter.id;
  }

  return filter;
};

// Helper: Build projection from _fields param
const buildProjection = (fieldsParam) => {
  if (!fieldsParam) return null;
  const projection = { _id: 1 };
  fieldsParam.split(',').forEach(f => {
    const field = f.trim();
    if (isValidField(field)) projection[field] = 1;
  });
  return projection;
};

// Helper: Build sort from _sort param (supports multiple: field:asc,field2:desc)
const buildSort = (sortParam) => {
  if (!sortParam) return null;
  const sort = {};
  sortParam.split(',').forEach(s => {
    const [field, order] = s.trim().split(':');
    if (field) sort[field] = order === 'desc' ? -1 : 1;
  });
  return sort;
};

// GET /rest/v1/:table/_count - Count records with optional groupBy
app.get('/rest/v1/:table/_count', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);
    const filter = buildFilter(req.query);
    filter._schema = schema;

    const groupByField = req.query._groupBy;

    if (groupByField && !isValidField(groupByField))
      return res.status(400).json({ error: 'Invalid _groupBy field name' });

    if (groupByField) {
      const pipeline = [
        { $match: filter },
        { $group: { _id: `$${groupByField}`, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $project: { _id: 0, value: '$_id', count: 1 } }
      ];
      const data = await db.collection(table).aggregate(pipeline).toArray();
      return res.json({ field: groupByField, groups: data, total: data.reduce((s, g) => s + g.count, 0) });
    }

    const count = await db.collection(table).countDocuments(filter);
    res.json({ count });
  } catch (error) {
    console.error('COUNT error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /rest/v1/:table/_distinct?field=fieldName - Get distinct values
app.get('/rest/v1/:table/_distinct', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);
    const { field } = req.query;

    if (!field) return res.status(400).json({ error: 'Query param "field" is required' });
    if (!isValidField(field)) return res.status(400).json({ error: 'Invalid field name' });

    const filter = buildFilter(req.query);
    filter._schema = schema;

    const values = await db.collection(table).distinct(field, filter);
    res.json({ field, values, count: values.length });
  } catch (error) {
    console.error('DISTINCT error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /rest/v1/:table/_stats?field=price - Numeric stats: min/max/avg/sum/count
app.get('/rest/v1/:table/_stats', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);
    const { field } = req.query;

    if (!field) return res.status(400).json({ error: 'Query param "field" is required' });
    if (!isValidField(field)) return res.status(400).json({ error: 'Invalid field name' });

    const filter = buildFilter(req.query);
    filter._schema = schema;

    const pipeline = [
      { $match: filter },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          sum: { $sum: `$${field}` },
          avg: { $avg: `$${field}` },
          min: { $min: `$${field}` },
          max: { $max: `$${field}` }
        }
      },
      { $project: { _id: 0 } }
    ];

    const result = await db.collection(table).aggregate(pipeline).toArray();
    res.json(result[0] || { count: 0, sum: 0, avg: null, min: null, max: null });
  } catch (error) {
    console.error('STATS error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /rest/v1/:table/:id - Get single record by ID
app.get('/rest/v1/:table/:id', async (req, res) => {
  try {
    const db = getDb();
    const { table, id } = req.params;
    const schema = getSchema(req);
    const projection = buildProjection(req.query._fields);

    const doc = await db.collection(table).findOne(
      { _id: id, _schema: schema },
      projection ? { projection } : {}
    );

    if (!doc) return res.status(404).json({ error: 'Not found' });
    res.json({ ...doc, id: doc._id });
  } catch (error) {
    console.error('GET by ID error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /rest/v1/:table
app.get('/rest/v1/:table', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);

    let limit = parseInt(req.query._limit);
    let offset = parseInt(req.query._offset);
    const sortParam = req.query._sort;
    const groupByField = req.query._groupBy;
    const latestByField = req.query._latestBy || '_created_at';
    const projection = buildProjection(req.query._fields);
    const searchText = req.query._search;
    const searchFields = req.query._searchFields;

    if (groupByField && !isValidField(groupByField))
      return res.status(400).json({ error: 'Invalid _groupBy field name' });
    if (req.query._latestBy && !isValidField(req.query._latestBy))
      return res.status(400).json({ error: 'Invalid _latestBy field name' });

    if (req.query._page && !offset) {
      const page = parseInt(req.query._page);
      const limitVal = limit || 20;
      offset = (page - 1) * limitVal;
      if (!limit) limit = limitVal;
    }

    const filter = buildFilter(req.query);
    filter._schema = schema;

    // _search: match across multiple fields
    if (searchText && searchFields) {
      const fields = searchFields.split(',').filter(f => isValidField(f.trim()));
      if (fields.length > 0) {
        filter.$or = fields.map(f => ({ [f.trim()]: { $regex: searchText, $options: 'i' } }));
      }
    }

    // Handle GROUP BY with latest record selection
    if (groupByField) {
      const pipeline = [
        { $match: filter },
        { $sort: { [latestByField]: -1 } },
        { $group: { _id: `$${groupByField}`, doc: { $first: '$$ROOT' } } },
        { $replaceRoot: { newRoot: '$doc' } }
      ];

      const sort = buildSort(sortParam);
      if (sort) pipeline.push({ $sort: sort });
      if (!isNaN(offset)) pipeline.push({ $skip: offset });
      if (!isNaN(limit)) pipeline.push({ $limit: limit });
      if (projection) pipeline.push({ $project: projection });

      const data = await db.collection(table).aggregate(pipeline).toArray();

      const countPipeline = [
        { $match: filter },
        { $group: { _id: `$${groupByField}` } },
        { $count: 'total' }
      ];
      const countResult = await db.collection(table).aggregate(countPipeline).toArray();
      res.set('X-Total-Count', countResult[0]?.total || 0);

      return res.json(data.map(doc => ({ ...doc, id: doc._id })));
    }

    const total = await db.collection(table).countDocuments(filter);
    res.set('X-Total-Count', total);

    let query = db.collection(table).find(filter, projection ? { projection } : {});

    const sort = buildSort(sortParam);
    if (sort) query = query.sort(sort);
    if (!isNaN(offset)) query = query.skip(offset);
    if (!isNaN(limit)) query = query.limit(limit);

    const data = await query.toArray();
    res.json(data.map(doc => ({ ...doc, id: doc._id })));
  } catch (error) {
    console.error('GET error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /rest/v1/:table
app.post('/rest/v1/:table', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);

    const doc = {
      ...req.body,
      _id: req.body.id || new ObjectId().toString(),
      _schema: schema,
      _created_at: req.body.created_at || new Date().toISOString(),
    };

    // Keep id field for compatibility
    if (req.body.id) {
      doc.id = req.body.id;
    }

    await db.collection(table).insertOne(doc);

    res.status(201).json({ ...doc, id: doc._id });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Record with this ID already exists' });
    }
    console.error('POST error:', error);
    res.status(500).json({ error: error.message });
  }
});

// PATCH /rest/v1/:table
app.patch('/rest/v1/:table', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);
    const filter = buildFilter(req.query);

    if (Object.keys(filter).length === 0) {
      return res.status(400).json({ error: 'No filter provided for update' });
    }

    // Add schema filter
    filter._schema = schema;

    const update = { ...req.body };
    delete update._id;
    delete update.id;
    delete update._created_at;
    delete update._schema;

    update._updated_at = new Date().toISOString();

    const result = await db.collection(table).updateMany(
      filter,
      { $set: update }
    );

    res.json({ updated: result.modifiedCount });
  } catch (error) {
    console.error('PATCH error:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /rest/v1/:table
app.delete('/rest/v1/:table', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);
    const filter = buildFilter(req.query);

    if (Object.keys(filter).length === 0) {
      return res.status(400).json({ error: 'No filter provided for delete' });
    }

    // Add schema filter
    filter._schema = schema;

    const result = await db.collection(table).deleteMany(filter);

    res.json({ deleted: result.deletedCount });
  } catch (error) {
    console.error('DELETE error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /rest/v1/bulk/:table/insert
app.post('/rest/v1/bulk/:table/insert', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);
    const { items } = req.body;

    if (!Array.isArray(items)) {
      return res.status(400).json({ error: 'Field "items" must be array' });
    }

    const docs = items.map(item => ({
      ...item,
      _id: item.id || new ObjectId().toString(),
      _schema: schema,
      _created_at: item.created_at || new Date().toISOString(),
      id: item.id || new ObjectId().toString(),
    }));

    // Use ordered: false to continue on duplicate key errors
    const result = await db.collection(table).insertMany(docs, { ordered: false });

    res.status(201).json({
      inserted: result.insertedCount,
      items: docs
    });
  } catch (error) {
    // Partial success is OK for bulk insert
    if (error.code === 11000 && error.result) {
      return res.status(201).json({
        inserted: error.result.insertedCount,
        items: error.insertedDocs || []
      });
    }
    console.error('Bulk insert error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /rest/v1/bulk/:table/delete
app.post('/rest/v1/bulk/:table/delete', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);
    const { ids } = req.body;

    if (!Array.isArray(ids)) {
      return res.status(400).json({ error: 'Field "ids" must be array' });
    }

    const result = await db.collection(table).deleteMany({
      _id: { $in: ids },
      _schema: schema
    });

    res.json({ deleted: result.deletedCount });
  } catch (error) {
    console.error('Bulk delete error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /rest/v1/bulk/:table/get
app.post('/rest/v1/bulk/:table/get', async (req, res) => {
  try {
    const db = getDb();
    const { table } = req.params;
    const schema = getSchema(req);
    const { ids } = req.body;

    if (!Array.isArray(ids)) {
      return res.status(400).json({ error: 'Field "ids" must be array' });
    }

    const data = await db.collection(table).find({
      _id: { $in: ids },
      _schema: schema
    }).toArray();

    const result = data.map(doc => ({
      ...doc,
      id: doc._id,
    }));

    res.json(result);
  } catch (error) {
    console.error('Bulk get error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /images - Upload image to CDN
app.post('/images', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const file = req.file;

    // Validate image only
    if (!file.mimetype.startsWith('image/')) {
      return res.status(400).json({ error: 'Images only. Use /storage for other files' });
    }

    // Calculate hash
    const hash = crypto.createHash('sha256').update(file.buffer).digest('hex');

    // Get extension from MIME type
    const extMap = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
      'image/bmp': 'bmp'
    };
    const ext = extMap[file.mimetype] || 'jpg';

    // CDN path structure: ab/cd/hash.ext
    const dir1 = hash.substring(0, 2);
    const dir2 = hash.substring(2, 4);
    const cdnBaseDir = process.env.CDN_DIR || path.join(__dirname, '../cdn/images');
    const cdnDir = path.join(cdnBaseDir, dir1, dir2);

    // Create directories
    if (!fs.existsSync(cdnDir)) {
      fs.mkdirSync(cdnDir, { recursive: true });
    }

    const filename = `${hash}.${ext}`;
    const destination = path.join(cdnDir, filename);
    const cdnUrlBase = (process.env.CDN_URL || 'http://localhost:8081/images').replace(/\/+$/, '');
    const cdnUrl = `${cdnUrlBase}/${dir1}/${dir2}/${filename}`;

    // Check duplicate
    if (fs.existsSync(destination)) {
      await processUploadedImage(destination, hash, ext);

      return res.json({
        id: hash,
        filename: file.originalname,
        size: file.size,
        url: cdnUrl,
        deduplicated: true
      });
    }

    // Save file
    fs.writeFileSync(destination, file.buffer);

    // Save metadata
    const metadata = {
      original_name: file.originalname,
      size: file.size,
      mime_type: file.mimetype,
      uploaded_at: new Date().toISOString(),
      hash: hash
    };
    fs.writeFileSync(path.join(cdnDir, `${hash}.json`), JSON.stringify(metadata, null, 2));

    // Process image (sharp node processor and/or PHP queue depending on IMAGE_PROCESSOR_MODE)
    await processUploadedImage(destination, hash, ext);

    res.status(201).json({
      id: hash,
      filename: file.originalname,
      size: file.size,
      url: cdnUrl
    });
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Start server
const PORT = process.env.PORT || 3000;

connectDb().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 XModel AI Studio Backend v2.0 running on port ${PORT}`);
    console.log(`📡 API: http://localhost:${PORT}/rest/v1/`);
    console.log(`🔐 Auth Enabled: ${AUTH_ENABLED} | 🖼️  Image Processor: ${IMAGE_PROCESSOR_MODE}`);
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n⏹️  Shutting down gracefully...');
  const { closeDb } = require('./db');
  await closeDb();
  process.exit(0);
});
