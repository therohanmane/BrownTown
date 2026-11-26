# BrownTown — website (2.0)

Official website of **BrownTown** — *Real Stories. Real Reach.* — a Maharashtra community
media network led by journalist Ayesha Sayyad: ground interviews and community stories in
Marathi, Hindi and English, plus clearly labelled promotion for local businesses.
Built and maintained by PaviqLabs.

- **Website:** Astro 7 static site on Cloudflare Pages, six page types × three languages (`/mr/`, `/hi/`, `/en/`).
- **Enquiries:** Cloudflare Worker + D1 database; email notification through an outbox with retries.
- **Admin:** enquiry dashboard on the Worker, protected by Cloudflare Access and re-verified in code.

## Quick start
Requires Node ≥ 22.13.
```bash
npm ci
npm run dev            # site at http://localhost:4321/mr/  (form needs the API → see below)
npm run check          # unit + localization tests, production build, build-output tests
```

| Command | Purpose |
|---|---|
| `npm run dev` | Astro dev server |
| `npm run build` | Production build → `dist/` (+ `_headers`, `robots.txt`, sitemap when `PUBLIC_SITE_URL` is set) |
| `npm run preview` | Serve `dist/` like Cloudflare Pages; `API_ORIGIN=http://localhost:8787` to forward `/api/*` |
| `npm test` | Validation, localization completeness, Worker/D1 API, admin auth/authorization |
| `npm run check` | `npm test` + build + `tests/build/` |
| `npm run e2e` | Real Cloudflare runtime locally: Pages + Function + service binding + Worker + local D1 |
| `npm run test:browser` | Playwright + axe-core: admin dashboard and every public page in 3 languages |
| `npm run admin:preview` | Admin dashboard with demo data at http://localhost:8788/admin/ |
| `npm run content:review` | Regenerate `docs/CONTENT_REVIEW.md` for the client |

Browser tests need Chrome: `npx playwright install chromium`, or set `CHROME_PATH`.

### Run the whole stack locally
```bash
npm run build
cd worker && npx wrangler d1 migrations apply inbrowntown-dev --local
npx wrangler dev --port 8787 --var ALLOWED_ORIGINS:http://localhost:8788     # terminal 1
cd .. && npx wrangler pages dev dist --port 8788 --inspector-port 9231       # terminal 2
# → http://localhost:8788/mr/contact/   (or simply: npm run e2e)
```

## Project layout
```
src/pages/[lang]/        one template per page type (index, about, services, work, media, contact, privacy)
src/pages/index.astro    / → saved language or /mr/;   src/pages/404.astro
src/layouts/Base.astro   <head> SEO (title, description, canonical, hreflang, OG, JSON-LD), header, footer
src/components/          Header, Footer, StoryCard, Catalogue, Coverage, ServiceTracks, Founder, EnquiryForm, …
src/scripts/             browser JS: site (menu/theme), modal, catalogue, enquiry
src/i18n/                strings.js (1.x), strings-v2.js (2.0: Marathi source, hi/en drafts), routes.js
src/data/                site.js (facts with verification flags), videos.js, video-meta.json, privacy.js
src/assets/media/        photos (optimised to AVIF/WebP at build)
src/styles/              main.css (design system), fonts.css (self-hosted subsets)
integrations/            build hook: _headers (CSP hashes), robots.txt, sitemap.xml
functions/api/           Pages Function → Worker service binding (public routes only)
worker/                  Cloudflare Worker: src/, migrations/ (D1), public/admin/ (dashboard)
tests/                   unit + Worker tests, tests/build/ (dist checks), tests/browser/ (Playwright)
scripts/                 preview server, local E2E, admin preview, YouTube metadata sync, content review
docs/                    see below
```

## Content rules built into the code
- Facts that are not confirmed (statistics, public email/phone, extra social accounts, case studies) are **hidden** until marked verified in `src/data/site.js`. Do not delete the guards.
- Video titles are shown exactly as published on YouTube; translations appear only as a secondary line.
- Paid work is always labelled **Paid partnership**; formal PR/media-relations services are not advertised.
- New Hindi and English copy is a **draft for client review** (`docs/CONTENT_REVIEW.md`). The privacy notice is a draft pending legal review.

## Documentation
| Document | For |
|---|---|
| `docs/IMPLEMENTATION_STATUS.md` | Where the project stands; decisions pending |
| `docs/ARCHITECTURE.md` | How the pieces fit and why |
| `docs/DEPLOYMENT.md` | Staging and production runbook, free-plan limits, DNS options, launch checklist |
| `docs/OPERATIONS.md` | Health checks, troubleshooting, backup/restore, rollback, change workflow, roles |
| `docs/ADMIN_GUIDE.md` | Client staff using the enquiry dashboard |
| `docs/API_DOCUMENTATION.md`, `docs/DATABASE_SCHEMA.md` | API and D1 reference |
| `docs/SECURITY.md`, `docs/ENVIRONMENT_VARIABLES.md` | Security model, configuration |
| `docs/TESTING.md`, `docs/PERFORMANCE.md` | Test commands and recorded results |
| `docs/BRAND.md` | Logo files, colours, usage rules |
| `docs/CLIENT-APPROVALS.md`, `docs/CONTENT_REVIEW.md` | Items the client must confirm before launch |
| `docs/APPROVED_BRIEF.md`, `docs/PROJECT_AUDIT.md` | Approved scope and the Phase 0 audit |

## Rules for this repository
No secrets in Git. No push to `main`, Cloudflare resource creation, paid features, DNS changes or
production deploys without the owner's approval. The client's domain stays in the client's
GoDaddy account. See `docs/OPERATIONS.md` §2 for the change workflow.
