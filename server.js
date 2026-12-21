const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Pxxl injects a connection string env var when you provision a database —
// check your Pxxl dashboard/docs for the exact name and set it accordingly.
// This checks the common possibilities so it works without edits either way.
const MONGODB_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URL ||
  process.env.DATABASE_URL;

const DB_NAME = process.env.MONGODB_DB || 'tracker';
const KV_COLLECTION = 'tracker_kv';
const USERS_COLLECTION = 'tracker_users';

// Used to sign login tokens. Set JWT_SECRET in your env vars for this to
// survive server restarts — otherwise a random one is generated at boot,
// which logs everyone out whenever the server restarts.
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) {
  console.warn('JWT_SECRET is not set — using a random secret for this run. Set JWT_SECRET in your env vars so logins persist across restarts.');
}

let dbPromise = null;
function getDb() {
  if (!MONGODB_URI) {
    throw new Error('No MongoDB connection string found in environment variables.');
  }
  if (!dbPromise) {
    const client = new MongoClient(MONGODB_URI);
    dbPromise = client.connect().then(c => c.db(DB_NAME));
  }
  return dbPromise;
}

function normalizeUsername(u) {
  return String(u || '').trim().toLowerCase();
}

function signToken(username) {
  return jwt.sign({ username }, JWT_SECRET, { expiresIn: '90d' });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not logged in' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.username = payload.username;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Session expired, please log in again' });
  }
}

// ---------- Auth ----------

app.post('/api/auth/signup', async (req, res) => {
  try {
    const username = normalizeUsername(req.body && req.body.username);
    const password = String((req.body && req.body.password) || '');
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    const db = await getDb();
    const users = db.collection(USERS_COLLECTION);

    const existing = await users.findOne({ _id: username });
    if (existing) {
      return res.status(409).json({ error: 'That username is already taken' });
    }

    const isFirstUser = (await users.countDocuments({})) === 0;
    const passwordHash = await bcrypt.hash(password, 10);
    await users.insertOne({ _id: username, passwordHash, createdAt: new Date() });

    // The very first person to ever sign up inherits any pre-existing
    // (pre-multi-user) tracker data instead of starting from scratch.
    if (isFirstUser) {
      const kv = db.collection(KV_COLLECTION);
      const legacyState = await kv.findOne({ _id: 'state' });
      const legacyHistory = await kv.findOne({ _id: 'history' });
      if (legacyState) {
        await kv.updateOne({ _id: `${username}:state` }, { $set: { data: legacyState.data } }, { upsert: true });
        await kv.deleteOne({ _id: 'state' });
      }
      if (legacyHistory) {
        await kv.updateOne({ _id: `${username}:history` }, { $set: { data: legacyHistory.data } }, { upsert: true });
        await kv.deleteOne({ _id: 'history' });
      }
    }

    res.json({ token: signToken(username), username });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Signup failed', detail: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const username = normalizeUsername(req.body && req.body.username);
    const password = String((req.body && req.body.password) || '');
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }
    const db = await getDb();
    const user = await db.collection(USERS_COLLECTION).findOne({ _id: username });
    if (!user) return res.status(401).json({ error: 'Incorrect username or password' });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Incorrect username or password' });

    res.json({ token: signToken(username), username });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Login failed', detail: err.message });
  }
});

app.post('/api/auth/admin-reset', async (req, res) => {
  try {
    const ADMIN_RESET_KEY = process.env.ADMIN_RESET_KEY;
    if (!ADMIN_RESET_KEY) {
      return res.status(500).json({ error: 'Admin reset is not configured (ADMIN_RESET_KEY is not set on the server)' });
    }
    const { username: rawUsername, newPassword, adminKey } = req.body || {};
    if (!adminKey || adminKey !== ADMIN_RESET_KEY) {
      return res.status(401).json({ error: 'Incorrect admin key' });
    }
    const username = normalizeUsername(rawUsername);
    const password = String(newPassword || '');
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and new password are required' });
    }
    const db = await getDb();
    const users = db.collection(USERS_COLLECTION);
    const user = await users.findOne({ _id: username });
    if (!user) return res.status(404).json({ error: 'No account with that username' });

    const passwordHash = await bcrypt.hash(password, 10);
    await users.updateOne({ _id: username }, { $set: { passwordHash } });
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Reset failed', detail: err.message });
  }
});

// ---------- Per-user tracker data ----------

app.get('/api/kv', requireAuth, async (req, res) => {
  try {
    const db = await getDb();
    const kind = req.query.key === 'history' ? 'history' : 'state';
    const key = `${req.username}:${kind}`;
    const doc = await db.collection(KV_COLLECTION).findOne({ _id: key });
    res.json({ value: doc ? doc.data : null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error', detail: err.message });
  }
});

app.post('/api/kv', requireAuth, async (req, res) => {
  try {
    const { key, value } = req.body || {};
    if (!['state', 'history'].includes(key)) {
      return res.status(400).json({ error: 'key must be "state" or "history"' });
    }
    const db = await getDb();
    const scopedKey = `${req.username}:${key}`;
    await db.collection(KV_COLLECTION).updateOne(
      { _id: scopedKey },
      { $set: { data: value } },
      { upsert: true }
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error', detail: err.message });
  }
});

const PORT = process.env.PORT || 3000;

// Export the Express app so Vercel can run it as a single Function (it
// imports this file and calls the exported handler directly). Only bind a
// port when started directly with `node server.js` (local / Pxxl / any
// long-running host) — Vercel stubs out app.listen() itself.
module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => console.log(`Application Queue tracker listening on port ${PORT}`));
}
