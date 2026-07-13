# API Reference

All routes live under `/api` in the Next.js app. Every route except the Clerk
webhook requires a Clerk session (enforced by `middleware.js`); the session
cookie is sent automatically by the browser.

Identity resolution is uniform: `currentDbUser()` maps the Clerk `userId` to a
row in `users`, creating it on first authenticated request. Authorisation is
then checked against `users.role`.

Errors are returned as **plain text** with the appropriate status, so the
frontend can do `setError(await res.text())`.

| Status | Meaning |
|---|---|
| `400` | Validation failure (missing field, bad enum value) |
| `401` | Not signed in |
| `403` | Signed in, but wrong role or not the owner of the resource |
| `404` | Resource doesn't exist |
| `500` | Database or upstream failure |

---

## Auth & roles

### `POST /api/set-role`
Sets the caller's role during onboarding. Can only ever set `tenant` or `owner` —
`admin` is deliberately not assignable here (only an existing admin can grant it).

```jsonc
// request
{ "role": "tenant" }        // "tenant" | "owner"
// 200
{ "ok": true }
```

### `POST /api/webhooks/clerk`
Public. Svix-signed. Handles `user.created`, `user.updated`, `user.deleted` and
upserts/deletes the matching `users` row. Optional — the app auto-creates users
on first request, so local dev works without it.

---

## Listings

### `POST /api/listings` — *owner*
```jsonc
// request
{
  "title": "Sunny room near the park",
  "location": "Koramangala, Bangalore",
  "rent": 18000,
  "available_from": "2026-08-01",
  "room_type": "private",              // "private" | "shared"
  "furnishing_status": "furnished",    // "furnished" | "semi-furnished" | "unfurnished"
  "photos": ["https://xxx.supabase.co/storage/v1/object/public/listing-photos/…"]
}
// 200 → the created listing row
```

### `GET /api/listings/:id` — *owner (own) or admin*
Returns a single listing. Used to prefill the edit form.

### `PATCH /api/listings/:id` — *owner (own) or admin*
Same body as `POST`. Returns the updated row.

### `DELETE /api/listings/:id` — *owner (own) or admin*
Cascades to `interests`, `compatibility_scores`, and `messages`.

### `POST /api/listings/:id/fill` — *owner (own)*
Sets `is_filled = true`. Filled listings disappear from `/listings`.

### `POST /api/upload` — *owner*
`multipart/form-data` with one or more `files` fields. Validates type
(JPEG/PNG/WebP) and size (≤ 5 MB, ≤ 6 files), uploads to the `listing-photos`
Supabase Storage bucket, returns public URLs. The service-role key never leaves
the server.

```jsonc
// 200
{ "urls": ["https://xxx.supabase.co/storage/v1/object/public/listing-photos/…"] }
```

---

## Tenant profile

### `GET /api/tenant-profile` — *tenant*
Returns the caller's profile, or `null` if they haven't set one.

### `POST /api/tenant-profile` — *tenant*
Upserts the profile. **Side effects:** clears the tenant's cached
`compatibility_scores` (preferences changed → old scores are stale), then
computes the top 3 matches against open listings and emails them.

```jsonc
// request
{
  "preferred_location": "Koramangala, Bangalore",
  "budget_min": 15000,
  "budget_max": 22000,
  "move_in_date": "2026-08-15",
  "notes": "Prefer a quiet building"     // optional
}
// 200 → the saved profile row
```

### `DELETE /api/tenant-profile` — *tenant*
Deletes the profile and the tenant's cached scores.

---

## Compatibility scoring

### `POST /api/score` — *tenant*
Returns the cached score for `(caller, listing_id)`, computing it via the LLM
(with rule-based fallback) on first lookup. **Never recomputed** once stored.

```jsonc
// request
{ "listing_id": "8f3c…" }
// 200
{
  "tenant_id": "…", "listing_id": "…",
  "score": 88,
  "explanation": "The listing is in the tenant's preferred area and the ₹18,000 rent sits comfortably inside their ₹15,000–22,000 range.",
  "source": "llm"                        // "llm" | "fallback"
}
```

Pages (`/listings`, `/listings/:id`) call `getOrComputeScore()` directly
server-side rather than round-tripping through this route; it exists for
programmatic use and is the same code path.

---

## Interests

### `POST /api/interests` — *tenant*
Expresses interest. **Side effects:** emails the owner (subject flags a *strong
match* when the score is > 80) and writes a `notifications` row (`high_match` if
score > 80, else `new_interest`).

```jsonc
// request
{ "listing_id": "8f3c…" }
// 200 → the created interest row (status: "pending")
```
A `unique (tenant_id, listing_id)` constraint means a second request for the
same listing returns `500` with the constraint message.

### `PATCH /api/interests/:id` — *owner of the listing*
```jsonc
// request
{ "status": "accepted" }     // "accepted" | "declined"
// 200
{ "ok": true }
```
**Side effects:** emails the tenant, writes an `interest_accepted` /
`interest_declined` notification. Accepting is what unlocks chat.

---

## Chat

### `GET /api/messages/:interestId` — *participants only*
Loads chat history. Rejects with `403` if the caller isn't the tenant or the
listing owner, or if the interest was declined.

```jsonc
// 200
{
  "messages": [{ "id": "…", "sender_id": "…", "body": "Hi!", "created_at": "…" }],
  "listingTitle": "Sunny room near the park",
  "currentUserId": "…"
}
```

New messages arrive over the WebSocket, not here — see below.

### WebSocket — `ws-server` on `:4000`
Socket.IO. The client passes its Clerk session token in the handshake
(`auth: { token }`); the server verifies it with `@clerk/backend` and resolves
the `users.id`.

| Event | Direction | Payload | Ack |
|---|---|---|---|
| `join_room` | client → server | `{ interestId }` | `{ ok: true }` / `{ ok: false, error }` |
| `send_message` | client → server | `{ interestId, body }` | `{ ok: true, message }` |
| `new_message` | server → client | the persisted message row | — |

Both `join_room` and `send_message` re-check participation server-side, so the
socket is not a way around the REST authorisation.

---

## Admin

### `GET /admin` (page)
Users, listings, and a live activity feed built from `notifications`.

### `PATCH /api/admin/users/:id` — *admin*
Change a user's role. Blocks the last remaining admin from demoting themselves.
```jsonc
{ "role": "admin" }          // "tenant" | "owner" | "admin"
```

### `DELETE /api/admin/users/:id` — *admin*
Deletes a user and everything they own (cascades). Can't delete yourself.

### `DELETE /api/admin/listings/:id` — *admin*
Deletes any listing.
