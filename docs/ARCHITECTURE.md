# Architecture — INBrownTown 2.0

```
 Visitor ──HTTPS──▶ Cloudflare Pages  (static site, dist/)
                     │  /mr/ /hi/ /en/ …  HTML, CSS, ~10 kB JS, images, fonts
                     │  _headers (CSP etc.), _redirects
                     │
                     └─ /api/inquiries, /api/health ──▶ Pages Function (functions/api/[[path]].js)
                                                         │ service binding "API" (internal, not via the internet)
                                                         ▼
 Admin ──HTTPS──▶ Cloudflare Access ──▶ Worker "inbrowntown-api"  (worker/)
   (login)          (SSO / one-time PIN)   │  /admin/  dashboard (static)
                                           │  /api/admin/*  (re-verifies the Access JWT on every call)
                                           │  /api/inquiries (public create; origin check, rate limit, validation)
                                           │  cron */15: email outbox retry, rate-limit cleanup
                                           ├──▶ D1 database (inquiries, rate_limits)
                                           └──▶ Resend (notification email; optional, retried)
```

## Pieces

| Piece | Where | What it does |
|---|---|---|
| Website | `src/` (Astro 7, static output) | Six page types × three languages, built once per language from shared components and localized data |
| Content | `src/data/*.js`, `src/i18n/*.js` | Site facts with verification flags, video catalogue, translations. Marathi is the source language |
| Browser JS | `src/scripts/` | Only interactions: menu, theme, video modal, newsroom filters/search, enquiry form |
| Build output rules | `integrations/pages-output.mjs` | Writes `_headers` (CSP with inline-script hashes), `robots.txt`, `sitemap.xml` |
| Public API proxy | `functions/api/[[path]].js` | Forwards only `POST /api/inquiries` and `GET /api/health` to the Worker |
| API + admin | `worker/` | Validation, D1 persistence, outbox email, Access-verified admin API, admin UI |
| Database | `worker/migrations/` | D1 (SQLite) schema with constraints and indexes — see `DATABASE_SCHEMA.md` |

## Key decisions

1. **Static first.** Pages are HTML at build time (fast, indexable, works without JS). The 1.x Three.js hero (136 kB gzip) was replaced by an authentic photo. See `PERFORMANCE.md`.
2. **One template per page type.** `src/pages/[lang]/about.astro` renders `/mr/about/`, `/hi/about/`, `/en/about/`. Adding a language = add it to `src/i18n/routes.js` and the dictionaries; tests fail until every key exists.
3. **Same-origin API through a service binding.** The site never calls the Worker's hostname, so CSP stays `connect-src 'self'`, there is no CORS, and the Worker's hostname can be put entirely behind Cloudflare Access. The admin API is not reachable through the public site at all.
4. **Save first, notify second.** An enquiry is written to D1 before the visitor sees success. Email is a separate, retried outbox; a provider outage never loses an enquiry.
5. **Defence in depth for admin.** Cloudflare Access at the edge **and** JWT verification + email allowlist in the Worker; fails closed (503) if Access isn't configured.
6. **No unverified claims.** Stats, contacts, social links and case studies render only when flagged verified/permitted in `src/data/site.js`.

## Free-plan fit (verify current limits before launch — see `DEPLOYMENT.md`)

- Static page views do not run any Worker code. Only form submissions, health checks and admin use count against the Workers free quota.
- Each admin list/filter uses an index (tested with `EXPLAIN QUERY PLAN`), so D1 row reads stay low.
- One cron trigger (every 15 min) out of the account's free allowance.

## Extending later (paid upgrades, not in this release)

The modular split keeps these separate: a CMS for stories (would replace `src/data/videos.js`), analytics, more admin roles (Access groups), CRM export (CSV already exists). See `APPROVED_BRIEF.md` §1 for exclusions.
