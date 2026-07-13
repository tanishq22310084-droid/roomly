# Deployment

Two processes, two hosts: the Next.js app goes to **Vercel**, the WebSocket
server to **Render**. Vercel's serverless functions can't hold long-lived socket
connections, which is exactly why `ws-server` is a separate project.

Deploy the WebSocket server **first** — you need its public URL to configure the
web app.

---

## 1. Supabase (database + storage)

1. Create a project at [app.supabase.com](https://app.supabase.com).
2. **SQL Editor** → paste all of `supabase/schema.sql` → **Run**.
   This creates every table, index and foreign key, plus the public
   `listing-photos` storage bucket.
3. **Settings → API** — copy the **Project URL** and the **`service_role`** key
   (the secret one, *not* `anon`).

## 2. Clerk (auth)

1. Create an application at [dashboard.clerk.com](https://dashboard.clerk.com).
2. **Configure → API Keys** → copy the publishable and secret keys.
3. Once the app is live, add your Vercel domain under **Configure → Domains**.

## 3. ws-server → Render

[render.com](https://render.com) → **New → Web Service** → connect the repo.

| Setting | Value |
|---|---|
| Root Directory | `ws-server` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |

Environment variables:

```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role key>
CLERK_SECRET_KEY=sk_live_...
FRONTEND_URL=https://<your-app>.vercel.app
```

`FRONTEND_URL` sets the Socket.IO CORS origin — if it's wrong, the browser
connects and is immediately rejected. `PORT` is injected by Render; don't set it.

Deploy, then note the URL (e.g. `https://roomly-ws.onrender.com`). Opening it in
a browser should print *"Roomly WebSocket server is running"* — that's the HTTP
health handler.

> **Free tier caveat:** Render spins services down after ~15 minutes idle. The
> first chat connection after a sleep takes ~30s to wake. Fine for a demo; use a
> paid instance or a keep-alive ping for anything real.

## 4. web → Vercel

[vercel.com](https://vercel.com) → **Add New → Project** → import the repo.

| Setting | Value |
|---|---|
| Root Directory | `web` |
| Framework Preset | Next.js (auto-detected) |

Environment variables:

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up

NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role key>

GEMINI_API_KEY=<optional — falls back to rule-based scoring>
RESEND_API_KEY=<optional — emails are skipped without it>
NOTIFICATION_FROM_EMAIL=onboarding@resend.dev

NEXT_PUBLIC_APP_URL=https://<your-app>.vercel.app
NEXT_PUBLIC_WS_URL=https://roomly-ws.onrender.com
```

Deploy. Then go back to Render and make sure `FRONTEND_URL` matches the Vercel
domain you actually got.

## 5. Post-deploy

**Make yourself an admin** — sign up first, then in Supabase SQL Editor:

```sql
update public.users set role = 'admin' where email = 'you@example.com';
```

After that, `/admin` lets you change anyone else's role from the UI.

**Clerk webhook (optional).** The app auto-creates the `users` row on first
authenticated request, so this isn't required. To keep Clerk and Postgres in sync
on profile edits and deletions anyway: Clerk → **Configure → Webhooks** → add
`https://<your-app>.vercel.app/api/webhooks/clerk`, subscribe to `user.created`,
`user.updated`, `user.deleted`, and set the signing secret as
`CLERK_WEBHOOK_SECRET` on Vercel.

**Resend domain.** `onboarding@resend.dev` only delivers to the address that owns
the Resend account. To email real users, verify a domain at
[resend.com/domains](https://resend.com/domains) and set `NOTIFICATION_FROM_EMAIL`
to an address on it.

---

## Checklist

| | |
|---|---|
| `schema.sql` run in Supabase | tables + `listing-photos` bucket exist |
| Render service is up | its URL prints the "running" message |
| `NEXT_PUBLIC_WS_URL` on Vercel | points at the Render URL, `https://` |
| `FRONTEND_URL` on Render | points at the Vercel URL |
| Same Supabase + Clerk creds | in **both** services |
| Sign up → onboarding → post a listing | works end to end |
| Express interest → accept → chat | messages appear live on both sides |

## Common failures

| Symptom | Cause |
|---|---|
| `Publishable key not valid` | Clerk env var missing or still a placeholder on Vercel |
| `Supabase is not configured` | `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` unset |
| `relation "users" does not exist` | `schema.sql` never run |
| Chat stuck on "connecting…" | `NEXT_PUBLIC_WS_URL` wrong, or Render service asleep/down |
| Chat connects then drops | `FRONTEND_URL` on Render doesn't match the Vercel domain (CORS) |
| Photo upload 500s | `listing-photos` bucket missing — re-run the storage block in `schema.sql` |
| Every score says "estimated" | `GEMINI_API_KEY` missing or out of quota — working as designed |
