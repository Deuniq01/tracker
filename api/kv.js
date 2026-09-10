import { Redis } from '@upstash/redis';

// The Vercel Marketplace Upstash integration injects either of these
// env var pairs depending on integration version — support both.
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

const kv = new Redis({ url, token });

const ALLOWED_KEYS = { state: 'tracker:state', history: 'tracker:history' };

export default async function handler(req, res) {
  const { method } = req;

  if (method === 'GET') {
    const requested = req.query.key === 'history' ? 'history' : 'state';
    const value = await kv.get(ALLOWED_KEYS[requested]);
    return res.status(200).json({ value: value ?? null });
  }

  if (method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) { body = {}; }
    }
    const { key, value } = body || {};
    if (!key || !ALLOWED_KEYS[key]) {
      return res.status(400).json({ error: 'key must be "state" or "history"' });
    }
    await kv.set(ALLOWED_KEYS[key], value);
    return res.status(200).json({ ok: true });
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ error: `Method ${method} not allowed` });
}
