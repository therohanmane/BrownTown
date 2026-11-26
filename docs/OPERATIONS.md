# Operations, maintenance and recovery

For the developer and intern looking after INBrownTown during the six-month
supervised period. Deployment from scratch: `DEPLOYMENT.md`. Admin users: `ADMIN_GUIDE.md`.

## 1. Who can do what

| Role | Repository | Cloudflare | Production data |
|---|---|---|---|
| Owner (PaviqLabs) | Admin | Account Super Administrator | Yes (via admin) |
| Developer | Write; merges to `main` after review | Member with Workers/Pages/D1 *edit* | Only when needed for a fix |
| Intern | Branches + pull requests; **no direct push to `main`** | **No production credentials.** Read-only dashboard access (Analytics/Logs) at most | **No** — reproduce with `npm run admin:preview` (demo data) or staging |
| Client admin | — | Access policy email only | Yes, through the admin dashboard |

Never share API tokens in chat or commit them. `wrangler login` is per person.

## 2. Change workflow (every change, however small)

1. **Issue** — describe the problem/request; link screenshots.
2. **Reproduce** locally (`npm run dev`, `npm run admin:preview`) or on staging.
3. **Branch** from `main`: `fix/<short-name>` or `content/<short-name>`.
4. **Fix**, then run `npm run check` (unit + build + build tests). For UI changes also `npm run test:browser`; for API changes `npm run e2e`.
5. **Pull request** → developer review (intern never self-merges).
6. **Staging**: the PR's Pages preview + staging Worker; run the relevant checks from `DEPLOYMENT.md` §2.6.
7. **Owner approval** for production.
8. **Deploy** (merge to `main` → Pages builds; Worker: `npx wrangler deploy --env production` by the developer).
9. **Verify** after deployment (§3) and note it in the issue.

## 3. Health checks

| What | How | Healthy |
|---|---|---|
| Site | Open `/mr/`, `/en/media/`, `/hi/contact/` | Pages load, no console errors |
| API + DB | `curl https://<site>/api/health` | `{"ok":true}` |
| Form | Submit a test enquiry marked "TEST — please ignore" | Success + reference; visible in admin; then archive + delete it |
| Admin protection | Open the admin URL in a private window | Access login page, never data |
| Email | Admin overview → email status of recent enquiries | `SENT` (or `PENDING` if email is not configured) |
| Cron | Worker → Logs: `[cron] outbox …` every 15 min | Present, no errors |

Suggested rhythm: weekly health check (intern, with checklist), monthly backup export + dependency review (developer).

## 4. Monitoring and alerts (free)
- Worker → **Observability/Logs** is enabled (`[observability]` in `worker/wrangler.toml`). Logs never contain enquiry contents, only IDs and error codes.
- Cloudflare dashboard → **Notifications**: add email alerts for Workers usage / error-rate notifications that your plan offers. Check the available list in the dashboard; do not enable anything paid.
- Monthly: Workers & Pages → Usage; D1 → Metrics (rows read/written, storage). Compare with `DEPLOYMENT.md` §1.

## 5. Troubleshooting

| Symptom | Likely cause | What to check / do |
|---|---|---|
| Form says "service not available" | Worker origin allowlist empty or wrong (503 `not_configured`), or service binding missing | Worker vars `ALLOWED_ORIGINS` must contain the exact site origin (scheme + host, no slash). Pages → Settings → Bindings → `API` |
| Form says "could not save" | D1 error (500) — e.g. daily free limit reached | Worker logs `[inquiry] database write failed`; D1 metrics. Limits reset 00:00 UTC |
| Form says "too many attempts" | Rate limit: >5 submissions / 10 min from one IP | Expected; wait. Do not raise the limit without reason |
| Form rejected immediately | Submitted < 3 s after load or honeypot filled (bot checks) | Reload and try again normally |
| Admin shows "unavailable" | Access vars missing → Worker fails closed (503) | `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS` |
| Admin shows "forbidden" | Logged-in email not in `ADMIN_EMAILS` | Add it to **both** the Access policy and `ADMIN_EMAILS`, redeploy |
| Emails not arriving | Resend not configured/domain not verified, or provider outage | Admin → email status; `FAILED` → *Retry email*. Enquiries are never lost |
| Page shows English/Marathi mix | A translation key is missing | `npm test` names the key. Add it to `src/i18n/strings-v2.js` for all three languages |
| Browser console: "Refused to execute inline script" | CSP hash outdated (someone edited built HTML or `_headers` by hand) | Rebuild; never edit `dist/` by hand |
| Build fails on Pages | Node version / lockfile | Pages var `NODE_VERSION=22`; run `npm ci && npm run build` locally |

## 6. Backup and restore (D1)

**Automatic:** D1 Time Travel keeps 7 days of point-in-time history on the Free plan.

**Manual export (monthly, and before every migration):**
```bash
cd worker
npx wrangler d1 export inbrowntown-prod --env production --remote --output ../backups/inbrowntown-prod-$(date +%F).sql
```
`backups/` is **not** in Git (contains personal data). Store exports encrypted in the owner's private storage; keep 6 months, then delete (align with the client's retention decision).

**Restore to a point in time (last 7 days):**
```bash
npx wrangler d1 time-travel info inbrowntown-prod --env production            # current bookmark
npx wrangler d1 time-travel restore inbrowntown-prod --env production --timestamp 2026-12-01T10:00:00Z
```
**Restore from an export:** create a fresh database, import, then point the Worker at it:
```bash
npx wrangler d1 create inbrowntown-restore
npx wrangler d1 execute inbrowntown-restore --remote --file ../backups/inbrowntown-prod-YYYY-MM-DD.sql
# update database_id in [[env.production.d1_databases]], deploy, verify, then retire the old DB
```
Practise a restore on **staging** once before launch and once per quarter.

## 7. Rollback

| Layer | Steps | Time |
|---|---|---|
| Website | Pages → Deployments → choose the last good deployment → *Rollback to this deployment* | ~1 min |
| Worker | `npx wrangler deployments list --env production` → `npx wrangler rollback --env production [<version-id>]` | ~1 min |
| Database schema | Migrations are additive; for a bad migration restore with Time Travel (§6) to just before it | minutes |
| DNS | Re-enter the saved GoDaddy values (client approval) | up to TTL |

## 8. Routine content tasks (no design changes)

| Task | File | Then |
|---|---|---|
| Add a YouTube video | `src/data/videos.js` (id, category, exact title; `gloss` only if reviewed) | `npm run check` |
| Refresh durations / dates / view counts | `YOUTUBE_API_KEY` in `.env` → `node scripts/sync-youtube-meta.mjs` | Commit `src/data/video-meta.json` |
| Publish a verified statistic | `src/data/site.js` → `STATS[].verified = '<date checked>'` | Must be checked on the live channel |
| Publish a case study | `src/data/site.js` → `CASE_STUDIES` with `client.permission: true`; image in `src/assets/media/` | Written client permission on file |
| Change interface text | `src/i18n/strings-v2.js` (all three languages) → `npm run content:review` | Send `docs/CONTENT_REVIEW.md` to the client |
| Show public email/phone | `src/data/site.js` → `CONTACT` (set `verified: true`) | Client confirmation |

## 9. Dependency updates (monthly, developer)
```bash
npm outdated
npm audit --omit=dev
```
Update one package at a time in a branch, run `npm run check && npm run test:browser && npm run e2e`, review the changelog for Astro/Wrangler major versions. Keep exact versions (no `^`) for `astro` and `wrangler`.
