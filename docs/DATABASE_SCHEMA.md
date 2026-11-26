# Database schema (Cloudflare D1)

Source of truth: `worker/migrations/*.sql`. Never edit an applied migration; add a new
numbered file (`0002_….sql`) instead.

```bash
npx wrangler d1 migrations list  inbrowntown-staging --env staging --remote
npx wrangler d1 migrations apply inbrowntown-staging --env staging --remote
```

## `inquiries`
| Column | Notes |
|---|---|
| `id` | UUID v4, primary key. The first 8 characters (upper-case) are shown to the visitor as their reference |
| `created_at`, `updated_at` | ISO-8601 UTC strings (sort correctly as text) |
| `name`, `business`, `city`, `phone`, `email`, `service`, `budget`, `message`, `lang` | From the form, validated server-side |
| `consent_at` | When the privacy consent was given |
| `status` | `NEW` → `CONTACTED` → `IN_PROGRESS` → `CLOSED` (CHECK constraint) |
| `notes` | Internal only, ≤ 4,000 chars |
| `archived_at` | `NULL` = active. Archive is the normal "delete"; permanent delete is only allowed after archiving |
| `email_status` | `PENDING` / `SENT` / `FAILED` / `SKIPPED`: the email **outbox** |
| `email_attempts`, `email_next_attempt_at`, `email_last_error` | Retry bookkeeping. `email_last_error` holds a short code (e.g. `provider_503`), never personal data |

### Why the outbox lives on the same row
Saving the enquiry and queuing its notification is one `INSERT`, so there is no state
in which an enquiry exists without its notification task (or the reverse). The email is
sent afterwards; failure only changes the `email_*` columns.

### Indexes
| Index | Serves |
|---|---|
| `idx_inquiries_list (archived_at, status, created_at DESC)` | Dashboard list with status filter |
| `idx_inquiries_created (created_at DESC)` | Unfiltered list, date ranges |
| `idx_inquiries_outbox (email_status, email_next_attempt_at)`, partial | Cron retry query |

`tests/worker/outbox-schema.test.js` asserts with `EXPLAIN QUERY PLAN` that these queries
use an index rather than a full table scan.

**Known trade-off:** free-text search uses `LIKE '%…%'`, which can't use an index. It runs
after the indexed conditions and behind `LIMIT`, which is fine for the expected volume
(hundreds to a few thousand enquiries). If volume grows past ~50,000 rows, add an FTS5 table.

## `rate_limits`
`(key, window_start) → count`. `key` is a salted SHA-256 of the client IP; **raw IPs are
never stored**. Rows older than two windows are pruned by the cron job.

## Retention
- Archived records stay until an admin deletes them, unless `ARCHIVE_RETENTION_DAYS` is set.
- **The retention period must be agreed with the client** and stated in the privacy notice.

## Backup and restore (summary; full runbook in `BACKUP_AND_RECOVERY.md`, to be written in the deployment phase)
- D1 **Time Travel** can restore the database to any minute in the retention window
  (`npx wrangler d1 time-travel restore …`). Check the current window for your plan in the Cloudflare docs.
- Independent copy: `npx wrangler d1 export inbrowntown-prod --env production --remote --output backup.sql`
  on a schedule, stored outside Cloudflare (encrypted).
