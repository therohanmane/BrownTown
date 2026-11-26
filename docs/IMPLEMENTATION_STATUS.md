# Implementation status: INBrownTown 2.0

Branch: `feature/inbrowntown-2.0` (from `main` @ `999fa42`). Nothing pushed.
Approved brief: `docs/APPROVED_BRIEF.md`. Owner approval (26 Nov 2026): run Phases 1–5 continuously, committing after each; stop before push, Cloudflare resources, paid features, DNS, production.

## Done (26 Nov 2026)
| Area | State |
|---|---|
| Baseline | Git clean, HEAD `999fa42`, original 18 tests pass on the owner PC. **Vite build not re-run** (see blocker) |
| Shared validation | Moved to `worker/src/validation.js`; the legacy `server/enquiry-core.js` re-exports it, so the original 18 tests still pass |
| D1 schema | `worker/migrations/0001_inquiries.sql`: inquiries + outbox columns + rate limits, CHECK constraints, indexes |
| Worker API | `worker/src/*`: public create (saved before 201), admin list/search/filter/detail/patch/archive/delete/CSV/retry, health, cron outbox retry, optional retention purge |
| Admin auth | Cloudflare Access JWT verified server-side on every admin call; email allowlist; CSRF header; fails closed |
| Admin UI | `worker/public/admin/`: overview counts, search, filters, detail, status, notes, archive/delete, retry email, CSV; responsive; strict CSP |
| Tests | 48 Node tests (incl. the critical email-outage scenario) + 11 browser checks, all passing (see `TESTING.md`) |
| Docs | `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `SECURITY.md`, `ENVIRONMENT_VARIABLES.md`, `TESTING.md`, `PROJECT_AUDIT.md` |

## Blocker resolved by the owner
Package downloads (npm) were blocked from both the owner-PC shell and Claude's workspace.
The owner is enabling package installs and continuing in a **new chat**.

## Next steps, in order (for the next session)
1. `npm ci` on a clean checkout and `npm run check`, to record the **baseline Vite build**
   and a Lighthouse baseline of the current site.
2. **Astro migration (Phase 1/2):**
   - Add `astro` (static output). Move `index.html` sections into `src/layouts/Base.astro`
     + components. Reuse `src/styles/main.css`, `src/i18n/strings.js`, `src/data/*.js`
     and the interactive modules (`ui/modal.js`, `ui/stories.js`, `ui/enquiry.js`,
     `ui/header.js`, `ui/theme.js`) as client scripts.
   - Routes: `src/pages/[lang]/index.astro`, `about`, `services`, `work`, `media`, `contact`,
     with `getStaticPaths` over `mr`/`hi`/`en`: one template per page type, localized data.
     The root `/` redirects to `/mr/`. `hreflang`, canonical and sitemap come from `PUBLIC_SITE_URL`.
   - Localize `<title>`, description and OG per page and language; add a test that every
     key used by templates exists in all three languages.
   - Three.js hero: recommendation is to replace it with the founder photo plus responsive
     AVIF/WebP (`astro:assets`), and measure before and after.
   - Point `ui/enquiry.js` at `POST /api/inquiries` (201 = success; show `reference`).
   - Remove the Vercel artefacts: `vercel.json`, `api/enquiry.js`, `server/enquiry-core.js`
     (after moving its tests to the Worker), and the Vercel parts of `vite.config.js`.
     Add `public/_headers` with the CSP for Cloudflare Pages.
3. `wrangler dev` end-to-end with local D1; Playwright tests for the public site (all pages × 3 languages, form success and error states); axe-core.
4. Deployment docs and staging: Pages project + Worker `--env staging`, D1 create +
   migrations, Access application. **No paid features, no DNS changes.**

## Decision needed from the owner: hostnames for the admin and API
Cloudflare Access protects hostnames that Cloudflare serves. The client's domain is at
GoDaddy, and nameservers must not change without approval. Options:

| Option | How | Trade-off |
|---|---|---|
| **A. Staging / now** | Worker on `*.workers.dev`, admin at `…workers.dev/admin/`, Access enabled for the workers.dev route; site on `*.pages.dev`; form posts to the Worker (CORS allowlist) | No DNS changes. Verify in the dashboard whether Access on workers.dev can exclude `/api/inquiries`; if not, the public form goes through a Pages Function → Worker service binding |
| **B. Production (recommended)** | Client approves moving **DNS hosting** (nameservers) to a free Cloudflare zone; the domain **stays registered in the client's GoDaddy account**. Site on `www`, API and admin on the same or an `api.` hostname | Cleanest: same-site cookies and path-scoped Access. Needs the client's approval and a careful copy of the MX/SPF/DKIM/DMARC records |
| C. Production without nameserver change | Site via CNAME to `pages.dev` (subdomain only); API and admin stay on workers.dev | Apex domain can't point at Pages without Cloudflare DNS; admin URL is not on the brand domain |

## Content still awaiting client confirmation
See `docs/CLIENT-APPROVALS.md` (logo, brand name, founder bio, statistics, contact details,
services list including any PR/media-relations offering, case studies, privacy notice,
retention period, notification email recipients and sender domain).
