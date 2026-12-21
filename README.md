# Application Queue Tracker (Express + MongoDB version)

## Deploy on Vercel

1. Import the repo in Vercel (or connect the existing `tracker` project to this GitHub repo).
   `vercel.json` pins the framework to `express`, and `server.js` exports the Express app, so
   Vercel runs the whole server (static frontend + `/api/*` routes) as one Function.
2. In the Vercel project → **Settings → Environment Variables**, add:
   - `MONGODB_URI` — your MongoDB connection string (Atlas or any MongoDB host)
   - `JWT_SECRET` — any random string (e.g. `openssl rand -hex 32`); signs login sessions
   - `ADMIN_RESET_KEY` — a private random string used by the "Forgot password?" reset flow
   - `MONGODB_DB` — optional, defaults to `tracker`
3. Make sure the project's Framework Preset is **Express** (or "Other") and that no custom
   Output Directory is set — the app serves `public/index.html` itself.
4. Deploy. The frontend is served at `/`, and login/signup call `/api/auth/*` on the same domain.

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
5. Also add a `JWT_SECRET` environment variable — any random string works (e.g. generate one with
   `openssl rand -hex 32`). This signs login sessions; without it, everyone gets logged out whenever
   the server restarts.
6. Also add an `ADMIN_RESET_KEY` environment variable — another random string, kept private to you.
   This is what lets you reset anyone's password from the "Forgot password?" link on the login screen
   (enter their username, a new password, and this key). Without it set, that link won't work.
7. Deploy. Pxxl gives you a live URL — open it from any device to use the same synced tracker.

## Accounts & multi-user

- The app now requires logging in. The **first person to ever sign up** automatically inherits any
  existing tracker data (so your current 21 accounts and history aren't lost).
- Anyone who signs up after that gets a **blank** tracker — their own accounts and history, completely
  separate from yours. Share the URL and have them create their own username/password.
- This is intentionally lightweight (as requested) — no email verification, no password reset flow,
  no rate limiting. Passwords are hashed with bcrypt and sessions use a signed token, which is enough
  to keep two people's data separate without being a hassle to set up.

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
- Each row has an **In / Out** badge — click it to mark whether you're currently logged into that
  email/TRAC account. Purely a manual indicator; it doesn't check anything automatically.
- Forgot your password? Use "Forgot password?" on the login screen — it needs the `ADMIN_RESET_KEY`
  you set in step 6 above, so only you can reset a password (yours or the other person's).
