# Inquiry API — reference

Implementation: `worker/src/index.js` (Cloudflare Worker). All responses are JSON
(`Content-Type: application/json`, `Cache-Control: no-store`) unless noted. Errors
always have the shape `{ "ok": false, "error": "<code>" }`, with no stack traces or SQL.

> **How the website reaches the API:** the site posts to its own origin
> (`/api/inquiries`). A Pages Function (`functions/api/[[path]].js`) forwards only
> `POST /api/inquiries` and `GET /api/health` to this Worker through a service binding.
> Admin routes are served only on the Worker's own hostname, behind Cloudflare Access.

## Public

### `POST /api/inquiries`
Saves a business enquiry. **The record is written to D1 before `201` is returned.**
The email notification is sent afterwards and is retried separately if it fails.

Request headers: `Content-Type: application/json`, `Origin` (must be in `ALLOWED_ORIGINS`).

| Field | Type | Rules |
|---|---|---|
| `name` | string | 2–80 chars, required |
| `business` | string | 2–120 chars, required |
| `phone` | string | required, Indian/international format |
| `email` | string | optional, valid address |
| `city` | string | optional, ≤ 60 |
| `service` | string | one of `digital_campaign`, `creative_design`, `business_spotlight`, `branded_video`, `media_partnership`, `other` |
| `budget` | string | optional: `under_10k`, `10k_25k`, `25k_50k`, `above_50k`, `not_sure` |
| `message` | string | 20–2000 chars, ≤ 3 links |
| `lang` | string | `mr` / `hi` / `en` (default `mr`) |
| `consent` | boolean | must be `true` |
| `website` | string | honeypot: must be empty |
| `startedAt` | number | epoch ms when the form was shown (anti-bot timing) |

| Status | Body | Meaning |
|---|---|---|
| 201 | `{ ok: true, reference: "1A2B3C4D" }` | Saved. `reference` can be shown to the visitor |
| 400 | `{ error: "validation", fields: { phone: "invalid", … } }` | Field codes, localised by the browser |
| 400 | `{ error: "rejected" }` | Spam checks (deliberately vague) |
| 400 | `{ error: "invalid_json" }` | |
| 403 | `{ error: "forbidden" }` | Origin not allowed |
| 413 | `{ error: "too_large" }` | Body > 16 KB |
| 415 | `{ error: "unsupported_media_type" }` | Not JSON |
| 429 | `{ error: "rate_limited" }` | > 5 per IP per 10 minutes |
| 500 | `{ error: "storage_failed" }` | D1 write failed; **never** reported as success |
| 503 | `{ error: "not_configured" }` | Production without `ALLOWED_ORIGINS` (fails closed) |

`OPTIONS /api/inquiries` answers CORS preflight for allowed origins only.

### `GET /api/health`
`200 { ok: true }` when the Worker can query D1. Use it for uptime checks.

## Admin (Cloudflare Access required)

Every route verifies the `Cf-Access-Jwt-Assertion` header (signature, audience,
issuer, expiry and the `ADMIN_EMAILS` allowlist). Missing or invalid → `401`;
valid but not an admin → `403`; Access not configured → `503`.
State-changing requests (`PATCH`, `POST`, `DELETE`) must also send
`X-Requested-With: inbrowntown-admin` and come from the same origin (CSRF protection).

| Method & path | Purpose |
|---|---|
| `GET /api/admin/me` | `{ email }` of the signed-in admin |
| `GET /api/admin/stats` | Counts: `total`, `NEW`, `CONTACTED`, `IN_PROGRESS`, `CLOSED`, `archived`, `emailFailed`; plus `emailConfigured` |
| `GET /api/admin/inquiries` | List (newest first). Query: `status`, `archived` (`active` default / `archived` / `all`), `q` (search name, business, phone, email, city), `from`, `to` (`YYYY-MM-DD`), `limit` (≤ 100, default 25), `cursor` (from `nextCursor`). Returns `{ items, nextCursor }`. List items omit the message and notes |
| `GET /api/admin/inquiries/export.csv` | Same filters, CSV download (UTF-8 with BOM, formula-injection safe, max 5,000 rows) |
| `GET /api/admin/inquiries/:id` | Full record including message, notes and email state |
| `PATCH /api/admin/inquiries/:id` | Body: any of `{ status, notes, archived }`. `notes` ≤ 4,000 chars. Returns the updated record |
| `DELETE /api/admin/inquiries/:id` | Permanent delete. Only archived records (`409 archive_first` otherwise). For data-erasure requests |
| `POST /api/admin/inquiries/:id/retry-email` | Re-queue a `FAILED` notification (`409 not_failed` otherwise) |

## Scheduled (cron, every 15 minutes)
`handleScheduled` retries due email notifications (backoff 1, 5, 15, 60, 180, 720 min;
7 attempts max), prunes old rate-limit rows, and, only if `ARCHIVE_RETENTION_DAYS > 0`,
permanently deletes archived records older than that period.
