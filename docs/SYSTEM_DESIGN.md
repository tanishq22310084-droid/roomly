# Roomly — System Design

Next.js 14 (App Router) serves the UI and REST API. Postgres (Supabase) is
the source of truth, Clerk handles identity, a separate Socket.IO process handles
chat, Gemini scores compatibility, Resend sends email.

## Compatibility scoring

The central design decision is that **a score is a stored fact, not a computed
view**. `compatibility_scores` holds one row per `(tenant_id, listing_id)` with a
unique constraint, carrying the score, the explanation, and a `source` flag.
`getOrComputeScore()` reads the cache first and only reaches for the LLM on a
miss. This keeps browsing cheap and, more importantly, keeps it *stable* — a
tenant refreshing the listings page sees the same numbers in the same order,
rather than watching results reshuffle because the model was sampled again.

The cost is staleness. Preferences are handled: `POST /api/tenant-profile`
deletes that tenant's cached rows before returning, so the next browse re-scores
against what they actually want now. Listing edits are deliberately *not*
invalidated — rent and location rarely change after posting, and an owner
tweaking a title shouldn't burn LLM quota across every tenant who has ever seen
the room. If that stopped being acceptable, the fix is one `DELETE … WHERE
listing_id = ?` in the PATCH handler, at the cost of a re-score storm per edit.

Ranking is a sort over cached scores, so `/listings` does no LLM work normally.

## LLM integration and fallback

The prompt (`lib/geminiScore.js`) serialises only the fields scoring depends on —
location, rent, dates, room type, furnishing; preferred location, budget range,
move-in date. Names, emails and free-text notes are withheld: they don't improve
the score, and there's no reason to ship PII to a third party. The model is asked
for bare JSON — no fences, no prose.

The model is then treated as **untrusted input**: the response is unwrapped from
possible markdown fences, `JSON.parse`d inside a try, and structurally validated
(`score` a number in 0–100, `explanation` a string). A missing key, a network or
quota error, malformed JSON, or an out-of-range score all funnel into one `catch`
that returns `ruleBasedScore()` instead of throwing. The scoring path has no
failure mode that reaches the user as an error.

The fallback is deterministic and explainable: 50 points for location (exact /
substring / unrelated match) and 50 for budget, where rent inside the range
scores full marks and rent outside it decays linearly with distance, normalised
by the range width. It explains its own arithmetic in plain language.

Crucially, fallback scores are **labelled, not disguised**. `source` is persisted
and rendered in the UI as *"estimated (AI unavailable)"* — a degraded score is
honest about being degraded. Silently passing a heuristic off as an AI judgement
would be the worse failure.

## Chat

Chat is split by concern: **history over REST, deltas over WebSocket**. On mount,
the client `GET`s `/api/messages/:interestId` for the backlog and the identity of
the current user, then opens a Socket.IO connection for anything new. This means
the transcript renders even if the socket process is down, and reconnects don't
have to replay history.

Authorisation is enforced at both doors, not inherited. The handshake carries the
same Clerk token the browser already holds; `ws-server` verifies it with
`@clerk/backend` and resolves it to a `users.id` against the same Postgres.
`join_room` then re-checks that the caller is the interest's tenant or the
listing's owner and that the interest wasn't declined, and `send_message`
re-checks room membership before writing. A client cannot reach a conversation it
isn't part of by talking to the socket instead of the API.

Messages are persisted first and broadcast second: the insert into `messages`
returns the row, and *that* row is emitted to the room — so every participant
sees the identical, durable object. Clients de-duplicate by `id`, so echoes are
harmless.

Chat runs in its own process because Next.js route handlers are request-scoped
and can't hold long-lived connections. It scales and deploys independently.

## Notification flow

Notifications are a **side effect of a state transition, never a precondition for
it**. When a tenant expresses interest, the interest row is inserted first; only
then does the handler look up the cached score and the owner's email and send via
Resend — with a subject that flags a strong match above 80. On accept/decline,
the status is updated first, then the tenant is emailed.

Every email call is wrapped so a Resend outage, a bad key, or a missing key logs
a warning and returns — it never rolls back or 500s the action the user actually
took. The `Resend` client is built lazily for the same reason: constructing it
eagerly threw at module load whenever the key was absent, taking down the build.

Each event also writes a row to `notifications` with a type and a JSONB payload.
That table backs the admin activity feed, and it's the seam where in-app
notifications or a digest job would attach without touching any handler above.
