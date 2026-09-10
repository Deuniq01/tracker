import { kv } from '@vercel/kv';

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
