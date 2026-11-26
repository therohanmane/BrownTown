# Testing

Requires Node ≥ 22.13 (uses the built-in `node:sqlite` and WebCrypto; no test packages).

| Command | What it runs |
|---|---|
| `npm test` | Unit/integration: enquiry validation, localization completeness, Worker/D1 API (incl. admin auth) |
| `npm run build` | Astro production build → `dist/` (+ `_headers`, `robots.txt`; sitemap when `PUBLIC_SITE_URL` is set) |
| `npm run check` | `npm test` + build + build-output tests (`tests/build/`: pages × languages, SEO, CSP, form) |
| `npm run e2e` | After a build: real Cloudflare runtime locally — `wrangler pages dev` + Pages Function + service binding + `wrangler dev` + local D1. Submits the form in Chrome and checks D1, admin isolation, origin check, rate limit |
| `npm run test:browser` | Playwright: admin dashboard (demo data) and public site (all pages × 3 languages, form states, axe-core, responsive) |
| `npm run admin:preview` | Admin dashboard at http://localhost:8788/admin/ with **demo data**, real Worker code, in-memory SQLite |
| `npm run preview` | Serves `dist/` like Cloudflare Pages (headers, redirects, 404); `API_ORIGIN=http://localhost:8787` forwards `/api/*` to `wrangler dev` |

Browser tests need Chrome: either `npx playwright install chromium` or set `CHROME_PATH` to an installed Chrome/Edge.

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
| 2026-11-26 | Claude workspace (Node 22.23.5, Astro 7.4.13, Wrangler 4.168.0) | 1.x baseline `vite build` OK (Three.js chunk 136 kB gzip). 2.0: `npm test` 44/44, `npm run e2e` 7/7 (real workerd + local D1), admin browser 11/11, site browser 19/19 (axe 0 violations, 21 pages), build tests 11/11 |

## Not yet run (environment had no package access) — superseded 26 Nov 2026, see results log
- `npm run build` (Vite / Astro): the Windows `node_modules` can't run in Linux, and npm was blocked
- `wrangler dev` / real D1 / Cloudflare Access end-to-end
- Lighthouse, axe-core, public-site browser tests (come with the Astro migration)
