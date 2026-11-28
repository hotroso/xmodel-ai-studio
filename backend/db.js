const { MongoClient, ObjectId } = require('mongodb');

let db;
let client;

async function connectDb() {
  try {
    client = new MongoClient(process.env.MONGODB_URI, {
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    
    await client.connect();
    db = client.db(process.env.MONGODB_DB || 'modelai');
    
    console.log('✅ Connected to MongoDB');
    
    // Create indexes
    await createIndexes();
    
    return db;
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    process.exit(1);
  }
}

async function createIndexes() {
  try {
    // Queue indexes
    await db.collection('queue').createIndex({ status: 1, created_at: 1 });
    await db.collection('queue').createIndex({ worker_id: 1, startedAt: 1 });
    await db.collection('queue').createIndex({ sceneId: 1 });
    await db.collection('queue').createIndex({ profileId: 1 });
    
    // Generated images indexes
    await db.collection('generated_images').createIndex({ scene_id: 1, profile_id: 1 });
    await db.collection('generated_images').createIndex({ shot_bundle_id: 1 });
    await db.collection('generated_images').createIndex({ outfit_id: 1 });
    await db.collection('generated_images').createIndex({ created_at: -1 });
    
    console.log('✅ Indexes created');
  } catch (error) {
    console.warn('⚠️ Index creation warning:', error.message);
  }
}

function getDb() {
  if (!db) {
    throw new Error('Database not connected. Call connectDb() first.');
  }
  return db;
}

async function closeDb() {
  if (client) {
    await client.close();
    console.log('MongoDB connection closed');
  }
}

module.exports = { connectDb, getDb, closeDb, ObjectId };
