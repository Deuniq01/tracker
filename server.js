const express = require('express');
const path = require('path');
const { MongoClient } = require('mongodb');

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
const COLLECTION = 'tracker_kv';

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

app.get('/api/kv', async (req, res) => {
  try {
    const db = await getDb();
    const key = req.query.key === 'history' ? 'history' : 'state';
    const doc = await db.collection(COLLECTION).findOne({ _id: key });
    res.json({ value: doc ? doc.data : null });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error', detail: err.message });
  }
});

app.post('/api/kv', async (req, res) => {
  try {
    const { key, value } = req.body || {};
    if (!['state', 'history'].includes(key)) {
      return res.status(400).json({ error: 'key must be "state" or "history"' });
    }
    const db = await getDb();
    await db.collection(COLLECTION).updateOne(
      { _id: key },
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
app.listen(PORT, () => console.log(`Application Queue tracker listening on port ${PORT}`));
