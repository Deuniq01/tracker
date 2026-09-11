# Application Queue Tracker (Pxxl + MongoDB version)

## Deploy on Pxxl

1. Push this repo to GitHub (already done if you're reading this from the repo).
2. In Pxxl, connect your GitHub account and import this repository as a backend/Node.js app.
   Pxxl auto-detects Node.js — build command is `npm install`, start command is `npm start`.
3. In Pxxl's database section, create a **MongoDB** database and attach it to this project.
4. Pxxl will inject a connection string as an environment variable. Check your Pxxl dashboard
   for the exact variable name it uses — `server.js` already checks the common possibilities
   (`MONGODB_URI`, `MONGO_URL`, `DATABASE_URL`) so it should pick it up automatically. If your
   Pxxl dashboard shows a different name, add `MONGODB_URI=<that value>` yourself in the
   project's environment variables.
5. Deploy. Pxxl gives you a live URL — open it from any device to use the same synced tracker.

## Files

- `public/index.html` — the whole frontend (no build step).
- `server.js` — a plain Express server: serves the frontend and exposes
  `GET /api/kv?key=state|history` and `POST /api/kv` with `{ key, value }`, backed by MongoDB.
- `package.json` — dependencies are `express` and `mongodb`; `npm start` runs `server.js`.
- `.env.example` — documents the expected connection-string env var for local testing.

## Notes

- First load seeds your 21 accounts automatically if the database is empty.
- Deleting an account never renumbers the others — numbers are assigned once and stick to that account.
- Adding a new account lets you type any free number; leave it blank to auto-assign the next open one.
- The ⇄ (swap) button on a row lets you temporarily put a different account in that slot — the original
  is saved to that row's "bench" with its current count.
- Restoring a benched account is **permanent**: it brings the original back and deletes whatever
  temporary account was occupying the slot (click Restore twice to confirm). There's no swapping back
  to the temporary account once restored.
