# Application Queue Tracker (Vercel KV version)

## Deploy

1. Push this folder to a GitHub repo (or use `vercel` CLI directly from this folder).
2. In the Vercel dashboard, import the project.
3. In your Vercel project → **Storage** tab → **Browse Storage** → under **Marketplace Database Providers**,
   choose **Upstash** (this replaced the old standalone "KV" product — same underlying tech) → create a
   Redis database → connect it to this project. This auto-injects `KV_REST_API_URL` / `KV_REST_API_TOKEN`
   (or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`, depending on integration version — the code
   checks for both) — no manual config needed.
4. Deploy (or redeploy so the new env vars are picked up).

That's it — `/api/kv.js` reads and writes through `@upstash/redis`, and `public/index.html` is the app itself,
synced across any device that opens your deployed URL.

## Files

- `public/index.html` — the whole frontend (no build step).
- `api/kv.js` — one serverless function: `GET /api/kv?key=state|history`, `POST /api/kv` with `{ key, value }`.
- `package.json` — the only dependency is `@vercel/kv`.
- `vercel.json` — routes static files and the API explicitly (safe default, not strictly required).

## Notes

- First load seeds your 21 accounts automatically if the KV store is empty.
- Deleting an account never renumbers the others — numbers are assigned once and stick to that account.
- Adding a new account lets you type any free number; leave it blank to auto-assign the next open one.
- The ⇄ (swap) button on a row lets you temporarily put a different account in that slot — the original
  is saved to that row's "bench" with its current count, and you can restore it anytime from there.
