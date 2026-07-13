# LLM Compatibility Scoring

Model: **`gemini-2.5-flash`** via `@google/generative-ai`.
Code: `web/lib/geminiScore.js` (prompt + parse), `web/lib/ruleBasedScore.js`
(fallback), `web/lib/scoreListing.js` (cache).

---

## The prompt

Built in `buildPrompt(listing, tenantProfile)`. Only the fields that matter for
scoring are serialised — the rest of each row is deliberately withheld to keep
the prompt tight and to avoid leaking PII (emails, names, notes) into the model.

```
Given this room listing: {"location":"Koramangala, Bangalore","rent":18000,
"available_from":"2026-08-01","room_type":"private","furnishing_status":"furnished"}

And this tenant profile: {"preferred_location":"Koramangala, Bangalore",
"budget_min":15000,"budget_max":22000,"move_in_date":"2026-08-15"}

Compute a compatibility score from 0 to 100 based on budget and location match.
Respond with ONLY valid JSON in this exact shape, no markdown fences, no extra text:
{ "score": number, "explanation": string }
```

## Example I/O

### Strong match

**Listing:** Koramangala, Bangalore · ₹18,000 · from 2026-08-01 · private · furnished
**Tenant:** Koramangala, Bangalore · ₹15,000–22,000 · move-in 2026-08-15

```json
{
  "score": 92,
  "explanation": "The room is in exactly the tenant's preferred neighbourhood, and the ₹18,000 rent sits comfortably in the middle of their ₹15,000–22,000 budget. The room is also available before their move-in date."
}
```

### Weak match

**Listing:** Whitefield, Bangalore · ₹32,000 · from 2026-09-10 · shared · unfurnished
**Tenant:** Indiranagar, Bangalore · ₹12,000–18,000 · move-in 2026-08-01

```json
{
  "score": 18,
  "explanation": "Whitefield is a different part of the city from the tenant's preferred Indiranagar, and at ₹32,000 the rent is nearly double their ₹18,000 ceiling."
}
```

### Partial match

**Listing:** HSR Layout, Bangalore · ₹23,000 · from 2026-08-05 · private · semi-furnished
**Tenant:** Koramangala, Bangalore · ₹15,000–22,000 · move-in 2026-08-15

```json
{
  "score": 61,
  "explanation": "HSR Layout is adjacent to the tenant's preferred Koramangala, so the location is a near miss rather than a mismatch. The ₹23,000 rent is only slightly over their ₹22,000 ceiling."
}
```

---

## Robustness

`getCompatibilityScore()` treats the model as untrusted and falls through to the
rule-based scorer on **any** of:

| Failure | Handling |
|---|---|
| `GEMINI_API_KEY` not set | Fallback (logged once per call) |
| Network / quota / 5xx from Gemini | Caught, fallback |
| Response wrapped in ```` ```json ```` fences | Fences stripped before parsing |
| Response isn't valid JSON | `JSON.parse` throws → fallback |
| `score` isn't a number, or is outside 0–100 | Rejected → fallback |
| `explanation` isn't a string | Rejected → fallback |

Every returned score carries a `source` field (`"llm"` or `"fallback"`), which is
persisted and surfaced in the UI as *"estimated (AI unavailable)"* under the
meter — so a fallback score is never silently passed off as an AI judgement.

## Rule-based fallback

Deterministic, explainable, no network. 50 points for location, 50 for budget.

**Location (0–50):**

| Condition | Points |
|---|---|
| Exact string match (case-insensitive) | 50 |
| One contains the other (`"Koramangala"` vs `"Koramangala, Bangalore"`) | 35 |
| Both present but unrelated | 10 |
| Either missing | 0 |

**Budget (0–50):** 50 if `budget_min ≤ rent ≤ budget_max`. Otherwise the score
decays linearly with how far outside the range the rent falls, scaled by the
width of the range:

```
distance = rent < min ? min - rent : rent - max
penalty  = min(1, distance / (max - min))
points   = round(50 × (1 - penalty))
```

The explanation string spells out both components, e.g.
*"Rule-based fallback (LLM unavailable): location match contributed 50/50 points,
budget overlap contributed 34/50 points."*

## Caching

Scores are stored per `(tenant_id, listing_id)` in `compatibility_scores` with a
`unique` constraint, and **never recomputed**. `getOrComputeScore()` reads the
cache first and only calls the LLM on a miss.

The one thing that invalidates a score is the tenant changing what it was
computed against: `POST /api/tenant-profile` deletes all of that tenant's cached
rows before returning, so the next browse re-scores against the new preferences.
Listing edits do **not** invalidate — a known, deliberate trade-off (see
`docs/SYSTEM_DESIGN.md`).

Scoring on `/listings` is bounded by fan-out over the visible page; the
top-matches email path caps at 20 listings (`MAX_LISTINGS_TO_SCORE`).
