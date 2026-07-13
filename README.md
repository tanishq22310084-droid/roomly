# Roomly

Room + flatmate matching. Next.js 14 (App Router) frontend, Supabase (Postgres) as the
database, Clerk for auth, Gemini for compatibility scoring, Resend for email, and a
separate Socket.IO server for real-time chat.

**Styling is hand-written CSS.** There is no Tailwind, no PostCSS, no build-time CSS
tooling — one design system lives in `web/app/globals.css`.

## Docs

| | |
|---|---|
| [`docs/API.md`](docs/API.md) | Every endpoint, request/response shapes, roles, side effects |
| [`docs/LLM.md`](docs/LLM.md) | The scoring prompt, example I/O, fallback rules, caching |
| [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md) | Design write-up: scoring, LLM fallback, chat, notifications |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Vercel + Render + Supabase deploy guide |
| [`supabase/schema.sql`](supabase/schema.sql) | Full DB schema — run this first |

---

## Run it

### 1. Install

```bash
npm install            # root (concurrently)
npm run install:all    # web/ + ws-server/
```

### 2. Create the database

Supabase → your project → **SQL Editor** → paste `supabase/schema.sql` → **Run**.

This creates: `users`, `listings`, `tenant_profiles`, `interests`, `messages`,
`compatibility_scores`, `notifications` — with the foreign keys the app's nested
Supabase selects depend on (e.g. `listings.owner_id → users.id`) — plus the public
`listing-photos` storage bucket. RLS is on with no policies, which is correct: the
app only ever reads/writes server-side with the service-role key.

### 3. Environment

```bash
cp web/.env.example web/.env.local
cp ws-server/.env.example ws-server/.env
```

Required (app won't boot without them):

| Var | Where | Get it from |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | web | Clerk → API Keys |
| `CLERK_SECRET_KEY` | web + ws-server | Clerk → API Keys |
| `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` | web / ws-server | Supabase → Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | web + ws-server | Supabase → Settings → API |

Optional (app degrades gracefully, doesn't crash):

| Var | Without it |
|---|---|
| `GEMINI_API_KEY` | Scoring falls back to the deterministic rule-based scorer |
| `RESEND_API_KEY` | Emails are skipped and a warning is logged |
| `CLERK_WEBHOOK_SECRET` | Nothing — the `users` row is auto-created on first request |

**The Supabase and Clerk values must be the same project/app in both `web` and
`ws-server`.** The WebSocket server verifies the same Clerk session token the browser
holds, then looks the user up in the same Postgres.

### 4. Start

```bash
npm run dev
```

Runs both together:
- web → http://localhost:3000
- ws-server → http://localhost:4000

(Or separately: `npm run dev:web` / `npm run dev:ws`.)

---

## How the pieces connect

```
browser ──► Next.js route handlers (/api/*)  ──► Supabase (service-role key)
   │              currentDbUser() maps Clerk userId → users.id
   │
   └──► Socket.IO (:4000) ──► verifies the SAME Clerk token
                          ──► same Supabase, writes to `messages`
```

- **Auth** — Clerk. `middleware.js` protects everything except `/`, `/sign-in`,
  `/sign-up`, and the Clerk webhook.
- **Identity** — `lib/currentDbUser.js` is the single bridge from a Clerk `userId` to a
  Supabase `users` row, auto-creating it on first authenticated request. No webhook
  needed for local dev.
- **Routing after sign-in** — everyone lands on `/dashboard`, which is a pure redirect:
  no role → `/onboarding`; owner → `/owner/dashboard`; admin → `/admin`; tenant →
  `/tenant/profile` (no prefs yet) or `/listings`.
- **Scoring** — `getOrComputeScore()` checks the `compatibility_scores` cache, then calls
  Gemini, then falls back to `ruleBasedScore()`. Saving preferences clears the tenant's
  cached scores so they get recomputed.
- **Chat** — REST (`GET /api/messages/:interestId`) loads history; the socket streams new
  messages. Both re-check that you're a participant on the interest and that it wasn't
  declined.

## Features

| | |
|---|---|
| **Owner** | Post/edit/delete listings with up to 6 photos; review ranked interests; accept/decline; mark filled |
| **Tenant** | Save preferences; browse + filter by location & budget; see AI compatibility scores with reasoning; express interest |
| **Chat** | Real-time via Socket.IO once an interest is accepted; messages persisted to Postgres |
| **Email** | Owner notified on interest (subject flags a strong match > 80); tenant notified on accept/decline; top-3 matches emailed on preference save |
| **Admin** | `/admin` — manage users (role changes, deletion), manage listings, live platform activity feed |

## Making yourself an admin

Sign up first, then in the Supabase SQL Editor:

```sql
update public.users set role = 'admin' where email = 'you@example.com';
```

After that, `/admin` lets you change anyone else's role from the UI — no more SQL.

---

## What changed in this pass

| Fix | Why |
|---|---|
| Tailwind removed entirely; `globals.css` rewritten as a real design system | `tailwind.config.js` **did not exist**, so `bg-ink`, `text-parchment`, `rounded-card`, `font-display` etc. were never generated — the app rendered essentially unstyled |
| `supabase/schema.sql` added | There was no schema; every Supabase query was hitting tables that had to be guessed at |
| `/admin` page added | `Nav` and `/dashboard` both routed admins there and it 404'd |
| `Resend` client made lazy | `new Resend(undefined)` threw at module load — a missing `RESEND_API_KEY` crashed the entire build |
| `.single()` → `.maybeSingle()` on lookups | `.single()` errors on zero rows; these lookups legitimately expect "not found" |
| Env guards in `supabaseAdmin.js` + `ws-server` | Clear message instead of a cryptic "supabaseUrl is required" from deep inside a render |
| Root `package.json` + `concurrently` | `npm run dev` now boots web **and** the chat server together |
| `MarkFilledButton.jsx` deleted | Dead code — superseded by `ListingMenu` |
| **Photos added** | Spec requires them. `/api/upload` → Supabase Storage, `photos text[]` on `listings`, uploader in the form, gallery on the detail page, thumbnail in the browse list |
| **Admin panel completed** | Was users-only. Now: role management (no more SQL to promote an admin), listings management, and an activity feed off the `notifications` table |
| **`docs/` added** | API reference, LLM prompt + example I/O, 800-word system design, deployment guide |
