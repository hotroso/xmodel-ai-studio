const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');

const AUTH_ENABLED = process.env.AUTH_ENABLED !== 'false';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';

let JWT_SECRET = process.env.JWT_SECRET || '';
if (!JWT_SECRET) {
  JWT_SECRET = crypto.randomBytes(32).toString('hex');
  if (AUTH_ENABLED) {
    console.warn('⚠️  JWT_SECRET is not set. Using an ephemeral secret (tokens will invalidate on restart).');
  }
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getValidApiKeys() {
  const keys = [];
  if (process.env.INTERNAL_API_KEY) keys.push(process.env.INTERNAL_API_KEY.trim());
  if (process.env.API_KEYS) {
    process.env.API_KEYS.split(',').forEach((k) => {
      const trimmed = k.trim();
      if (trimmed) keys.push(trimmed);
    });
  }
  return [...new Set(keys)];
}

function verifyAdminPassword(password) {
  const configuredHash = process.env.ADMIN_PASSWORD_HASH;
  if (configuredHash) {
    if (configuredHash.startsWith('sha256:')) {
      const expected = configuredHash.slice('sha256:'.length);
      const actual = crypto.createHash('sha256').update(String(password)).digest('hex');
      return safeEqual(actual, expected);
    }
    if (configuredHash.startsWith('scrypt:')) {
      const parts = configuredHash.split(':');
      if (parts.length === 3) {
        const salt = parts[1];
        const expected = parts[2];
        const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
        return safeEqual(derived, expected);
      }
    }
    return false;
  }

  const configuredPassword = process.env.ADMIN_PASSWORD || 'admin123';
  return safeEqual(password, configuredPassword);
}

function authenticate(req, res, next) {
  if (!AUTH_ENABLED) {
    req.user = { username: 'local', role: 'admin', authType: 'disabled' };
    return next();
  }

  // 1. Bearer JWT authentication (browser / studio UI)
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = { username: decoded.sub, role: decoded.role || 'admin', authType: 'jwt' };
      return next();
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  }

  // 2. Service API key authentication (ai-worker / automation)
  const apiKey = req.headers.apikey || req.query.apikey;
  if (apiKey) {
    const validKeys = getValidApiKeys();
    const matched = validKeys.some((k) => safeEqual(apiKey, k));
    if (matched) {
      req.user = { username: 'service', role: 'service', authType: 'apikey' };
      return next();
    }
  }

  return res.status(401).json({ error: 'Unauthorized' });
}

function registerAuthRoutes(app) {
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: parseInt(process.env.LOGIN_RATE_LIMIT || '20', 10),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many login attempts, please try again later' },
  });

  app.get('/auth/config', (req, res) => {
    res.json({
      authEnabled: AUTH_ENABLED,
      version: '2.0.0',
    });
  });

  app.post('/auth/login', loginLimiter, (req, res) => {
    if (!AUTH_ENABLED) {
      const token = jwt.sign({ sub: 'local', role: 'admin' }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
      return res.json({ token, user: { username: 'local', role: 'admin' }, authEnabled: false });
    }

    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const userMatch = safeEqual(String(username).trim(), ADMIN_USERNAME);
    const passMatch = verifyAdminPassword(String(password));

    if (!userMatch || !passMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = jwt.sign({ sub: ADMIN_USERNAME, role: 'admin' }, JWT_SECRET, {
      expiresIn: JWT_EXPIRES_IN,
    });

    return res.json({
      token,
      user: { username: ADMIN_USERNAME, role: 'admin' },
      expiresIn: JWT_EXPIRES_IN,
    });
  });

  app.get('/auth/me', authenticate, (req, res) => {
    res.json({ user: req.user, authEnabled: AUTH_ENABLED });
  });
}

module.exports = {
  AUTH_ENABLED,
  authenticate,
  registerAuthRoutes,
};
