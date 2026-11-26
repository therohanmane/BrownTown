# Implementation status: INBrownTown 2.0

Branch: `feature/inbrowntown-2.0` (from `main` @ `999fa42`). **Nothing pushed. No Cloudflare resources created.**
Approved brief: `docs/APPROVED_BRIEF.md`. Owner approval (26 Nov 2026): Phases 1–5 run continuously with a
local commit after each; stop before push, Cloudflare resources, paid features, DNS, production (Phase 6).

## Phases

| Phase | State | Commit |
|---|---|---|
| 0 Audit | Done | `docs/PROJECT_AUDIT.md` |
| 3/4 (first part) Worker API, D1 schema, outbox, Access-verified admin | Done | `ff1a1aa` |
| 1 Astro foundation, Cloudflare Pages output, Vercel removed | Done | `d06644b` |
| 2 Six page types × mr/hi/en, newsroom, SEO, localization + build tests | Done | `ba1a374` |
| 3/4 (remaining) Form → Worker, Pages Function proxy, real-runtime E2E | Done | `78137fb` |
| 5 Browser/a11y tests, Lighthouse, docs, deployment preparation | Done | see `git log` (Phase 5) |
| **6 Staging and launch** | **Waiting for owner approval** | — |

## Verified results (26 Nov 2026, Claude workspace; details in `TESTING.md`, `PERFORMANCE.md`)
- `npm test` 44/44 · build tests 11/11 · `npm run e2e` 7/7 (workerd + local D1) · admin browser 11/11 · site browser 19/19
- axe-core WCAG 2.1 AA: 0 violations on all 21 pages; no horizontal overflow at 320 px
- Lighthouse mobile `/mr/` 83 (1.x baseline 82), desktop 99–100; a11y/best practices/SEO 100 on every page measured
- Browser JS ≈ 10 kB (1.x: 87 kB + 542 kB Three.js chunk)

## Not verifiable without Cloudflare / client input
- Real Cloudflare Access login and JWT verification against a real team (Node tests use locally signed tokens; staging checks in `DEPLOYMENT.md` §2.6)
- Live email through Resend (no key; sender domain needs client DNS)
- Lighthouse on the real Cloudflare network
- The Windows PC's `node_modules` predates 2.0: run `npm ci` there before building

## Decisions needed from the owner (Phase 6)
1. **Approval to start staging**: Cloudflare account to use, creation of D1 `inbrowntown-staging`, Worker `inbrowntown-api-staging`, Pages project `inbrowntown`, Access policy (Free plan only).
2. **Approval to push** `feature/inbrowntown-2.0` to GitHub (Pages builds from Git).
3. **Admin email address(es)** for the Access policy.
4. **Hostname plan** (recommendation): staging on `*.pages.dev` + Worker on `*.workers.dev` with Access on the whole Worker — no DNS change. Production: Option C (one `CNAME www` record at GoDaddy, admin stays on workers.dev) unless the client prefers moving DNS hosting to Cloudflare (Option B). Options explained in `DEPLOYMENT.md` §3.1.
   The earlier open question ("can Access on workers.dev exclude `/api/inquiries`?") no longer applies: the public form reaches the Worker through a service binding, so the whole Worker can sit behind Access.

## Brand (26 Nov 2026)
Name changed to **BrownTown** across the site, admin and emails; owner-approved BT logo added (header, footer, favicon, avatar, share image). See `BRAND.md`.

## Content still awaiting the client
- `docs/CLIENT-APPROVALS.md` — client confirmation of the new name/logo, founder bio line, statistics, contacts, services, case studies, retention period, email sender/recipients.
- `docs/CONTENT_REVIEW.md` — 49 new interface texts (Marathi source; Hindi/English drafts) and the privacy notice (draft in all three languages, needs legal review).

## Known limitations (documented, acceptable for this release)
- Newsroom "newest"/"most viewed" sorts and durations appear only after `scripts/sync-youtube-meta.mjs` runs with a YouTube API key.
- Admin UI is in English (staff tool); public site is trilingual.
- Featured stories also appear in the full catalogue (intentional: the catalogue is complete).
- Rate limiting is per hashed IP in D1 (5 per 10 min); no Cloudflare WAF rules (paid features avoided).
