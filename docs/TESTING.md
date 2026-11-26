# Testing

Requires Node ≥ 22.13 (uses the built-in `node:sqlite` and WebCrypto; no test packages).

| Command | What it runs |
|---|---|
| `npm test` | All unit and integration tests: the original 18 enquiry tests + 30 Worker/D1 tests |
| `npm run test:api` | Worker tests only |
| `npm run admin:preview` | Admin dashboard at http://localhost:8788/admin/ with **demo data**, real Worker code, in-memory SQLite |
| `npm run test:browser` | Playwright browser test of the admin (starts its own preview). Needs `playwright` + a Chrome; set `CHROME_PATH` if needed |

## How D1 is tested without Cloudflare
`tests/worker/helpers.js` wraps Node's SQLite in the D1 API (`prepare/bind/first/all/run`)
and applies the real migration files. The Worker code under test is the code that is
deployed; only the database driver differs. Before release, also run against the
real runtime:

```bash
cd worker
npx wrangler d1 migrations apply inbrowntown-dev --local
npx wrangler dev          # then submit the form against http://localhost:8787
```

## Critical scenarios covered
- **Email provider unavailable → enquiry still stored and visible in the admin dashboard** (`public.test.js`)
- D1 write failure → 500, never a false success
- Outbox retry with backoff → sent; idempotency key prevents duplicate emails; gives up after 7 attempts
- Admin API without an Access identity → 401 on every route; forged, expired and wrong-audience tokens rejected; non-allowlisted user → 403
- CSRF variants rejected; malformed IDs → 404
- Search, filters, pagination, CSV (formula injection, quoting, BOM)
- Dashboard queries use indexes (`EXPLAIN QUERY PLAN`)

## Results log
| Date | Where | Result |
|---|---|---|
| 2026-11-26 | Claude workspace (Node 22.23.5) | `npm test` 48/48 pass; browser 11/11 pass (Chrome, desktop 1280 px + phone 375 px) |
| 2026-11-26 | Owner PC Linux shell (Node 22.23.4) | `npm test`: see the commit message of the backend commit |

## Not yet run (environment had no package access)
- `npm run build` (Vite / Astro): the Windows `node_modules` can't run in Linux, and npm was blocked
- `wrangler dev` / real D1 / Cloudflare Access end-to-end
- Lighthouse, axe-core, public-site browser tests (come with the Astro migration)
