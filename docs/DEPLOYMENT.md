# Deployment runbook

> **Owner approval required before any step in sections 2–4.** Creating Cloudflare
> resources, enabling paid features, changing DNS and deploying to production all
> need explicit approval from the project owner (and, for DNS, the client).
> Nothing in this repository deploys automatically.

## 0. What gets deployed

| Component | Cloudflare product | Config | Name (staging / production) |
|---|---|---|---|
| Website | Pages (Git-connected) | `wrangler.toml` (root), `public/_redirects`, generated `_headers` | project `inbrowntown` (preview / production branch) |
| API + admin | Worker | `worker/wrangler.toml` | `inbrowntown-api-staging` / `inbrowntown-api` |
| Database | D1 | `worker/migrations/` | `inbrowntown-staging` / `inbrowntown-prod` |
| Admin login | Zero Trust → Access | dashboard | one policy per Worker |
| Notification email | Resend (optional) | Worker secret + vars | — |

## 1. Free-plan limits and cost (checked 26 Nov 2026 — re-check in the dashboard before launch)

| Product | Free allowance (official docs) | This site's use |
|---|---|---|
| Workers | 100,000 requests/day (reset 00:00 UTC), 10 ms CPU per request, 5 cron triggers per account | Only form posts, health checks and admin calls. Static pages do not run code |
| Pages Functions | Count against the Workers request quota | Only `/api/inquiries` and `/api/health` |
| Pages | 500 builds/month, 1 concurrent build, 20,000 files, 25 MiB per file, `_headers` max 100 rules / 2,000 chars per header | ~120 files; CSP ~450 chars (a build test enforces the limit) |
| D1 | 10 databases, 500 MB per database, 5 GB per account, 5 M rows read/day, 100,000 rows written/day, Time Travel 7 days | Two databases (staging, prod). Indexed queries |
| Zero Trust / Access | Free plan up to 50 users | 1–3 admins |
| Resend | Check the current free plan before enabling | Notification emails only |

Sources: developers.cloudflare.com → Workers limits, Pages limits, D1 limits, D1 pricing; cloudflare.com → Zero Trust plans.

**When a free limit is hit, Cloudflare does not silently bill on the Free plan:** requests fail instead (for example, D1 returns "daily limit exceeded" until 00:00 UTC). Upgrading to Workers Paid (about USD 5/month at the time of writing; confirm in the dashboard) removes these limits. **Do not upgrade without the owner's approval.** Set up the usage notifications described in `OPERATIONS.md`.

## 2. Staging (Phase 6 — after owner approval)

Prerequisites: a Cloudflare account owned or delegated by PaviqLabs/the client (Free plan), Node ≥ 22.13, the repository pushed to the Git host Pages will build from (**pushing needs approval**).

```bash
npm ci
npx wrangler login                                   # browser login; nothing is stored in the repo
```

### 2.1 Database
```bash
cd worker
npx wrangler d1 create inbrowntown-staging           # copy the database_id it prints
#   → paste it into [[env.staging.d1_databases]] database_id in worker/wrangler.toml, commit
npx wrangler d1 migrations apply inbrowntown-staging --env staging --remote
```
Verify: `npx wrangler d1 execute inbrowntown-staging --env staging --remote --command "SELECT name FROM sqlite_master WHERE type='table'"` lists `inquiries`, `rate_limits`.

### 2.2 Worker
```bash
npx wrangler secret put RATE_LIMIT_SALT --env staging    # paste a long random string (e.g. `openssl rand -hex 32`)
npx wrangler deploy --env staging
```
Note the URL `https://inbrowntown-api-staging.<subdomain>.workers.dev`.

### 2.3 Cloudflare Access on the Worker (admin login)
1. Workers & Pages → `inbrowntown-api-staging` → Settings → Domains & Routes → `workers.dev` → **Enable Cloudflare Access** (or Access tab → *Protect this Worker behind Access* → **All traffic**).
2. Policy: *Allow* → *Emails* → only the approved admin address(es).
3. Zero Trust → Access → Applications → open the created application → copy the **Application Audience (AUD) tag**. Team domain: Zero Trust → Settings → Custom pages / team name (`<team>.cloudflareaccess.com`).
4. Fill in `worker/wrangler.toml` `[env.staging.vars]`: `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS` (same addresses as the policy), `ADMIN_URL` (the workers.dev URL + `/admin/`). Commit and `npx wrangler deploy --env staging`.

Because the website reaches the Worker through a **service binding**, the public form keeps working while the Worker's own URL requires login. That is verified in step 2.6.

### 2.4 Pages project
1. Workers & Pages → Create → Pages → **Connect to Git** → select the repository.
2. Production branch: `main`. Preview branches: `feature/*` (or all non-production branches).
3. Build command `npm run build`, output directory `dist`, root `/`. Environment variable `NODE_VERSION=22`.
4. Variables: leave `PUBLIC_SITE_URL` **empty** for previews (no canonical to an unconfirmed domain).
5. The root `wrangler.toml` binds `API` → `inbrowntown-api-staging` for preview deployments. After the first build check Settings → Bindings shows it (if the dashboard config takes precedence in your account, add the service binding there: `API` → `inbrowntown-api-staging`).
6. Note the preview URL, e.g. `https://feature-inbrowntown-2-0.inbrowntown.pages.dev`.

### 2.5 Allow the preview origin
`worker/wrangler.toml` `[env.staging.vars] ALLOWED_ORIGINS = "https://<preview-host>.pages.dev"` (comma-separate several). Deploy the Worker again.

### 2.6 Staging acceptance checks
| # | Check | Expected |
|---|---|---|
| 1 | Open the preview URL `/` | Redirects to `/mr/`; all six pages work in mr/hi/en |
| 2 | `curl -sI <preview>/mr/` | `content-security-policy`, `x-frame-options: DENY`, etc. present |
| 3 | `curl <preview>/api/health` | `{"ok":true}` |
| 4 | Submit the contact form | Success + reference number |
| 5 | Open `<worker-url>/admin/` in a private window | Cloudflare Access login, **not** the dashboard |
| 6 | Log in as an approved admin | The enquiry from step 4 is listed; status/notes/archive/CSV work |
| 7 | Log in as a non-approved email | Access denies |
| 8 | `curl <worker-url>/api/admin/inquiries` | Access login / 401/403 — never data |
| 9 | `curl <preview>/api/admin/inquiries` | 404 |
| 10 | Lighthouse (mobile) on `/mr/` and `/mr/media/` | Record scores in `PERFORMANCE.md` |

### 2.7 Email (optional, after Resend is approved)
Resend → verify the client's sending domain (needs DNS records on the client's domain → **client approval**). Then:
```bash
npx wrangler secret put RESEND_API_KEY --env staging
# vars: ENQUIRY_TO_EMAIL, ENQUIRY_FROM_EMAIL (on the verified domain)
npx wrangler deploy --env staging
```
Submit a test enquiry; the admin shows email status `SENT`. If the provider fails, the status shows `FAILED`/`PENDING` and the cron retries; use *Retry email* in the admin.

## 3. Production

Same steps with `--env production`, database `inbrowntown-prod`, Worker `inbrowntown-api`, and the Pages **production** deployment (branch `main`).

### 3.1 Domain and DNS — client-owned GoDaddy domain
**Do not transfer the domain. Do not change nameservers or DNS without the client's written approval. Never ask for or store the client's GoDaddy password.**

Options (decision pending — `IMPLEMENTATION_STATUS.md`):

| Option | DNS change at GoDaddy | Result |
|---|---|---|
| A. Stay on `*.pages.dev` / `*.workers.dev` | None | Works today; not on the brand domain |
| C. `www` on Pages via CNAME (recommended start) | Add **one** record: `CNAME www → inbrowntown.pages.dev` (after adding `www.<domain>` as a custom domain in the Pages project, which shows the exact target). Apex (`<domain>`) → GoDaddy *forwarding* to `https://www.<domain>` | Site on the brand domain; admin stays on workers.dev behind Access. Email records untouched |
| B. Move DNS hosting to Cloudflare (free zone) | Change nameservers at GoDaddy to Cloudflare's | Cleanest (apex + `www` + optional `api.`), but every existing record — **MX, SPF (TXT), DKIM (TXT/CNAME), DMARC (TXT)**, verification TXT records — must be copied first and compared line by line. The domain stays registered in the client's GoDaddy account |

For any option: export/screenshot the current GoDaddy DNS zone **before** changing anything and keep it in the handover folder.

### 3.2 Production checklist
- [ ] Client approved: domain, DNS option, admin emails, privacy notice text, retention period, content (`CLIENT-APPROVALS.md`, `CONTENT_REVIEW.md`)
- [ ] `PUBLIC_SITE_URL=https://www.<domain>` set for the **Production** Pages environment only; rebuild
- [ ] `ALLOWED_ORIGINS` (production Worker) = `https://www.<domain>` (+ apex if served)
- [ ] D1 production database created, migrations applied, `database_id` committed
- [ ] `RATE_LIMIT_SALT` secret set (different from staging)
- [ ] Access protects the production Worker (All traffic), policy = approved emails; vars filled
- [ ] Email: domain verified in Resend, secret + vars set (or explicitly deferred)
- [ ] Staging acceptance checks 1–10 repeated on production
- [ ] `https://www.<domain>/sitemap.xml` lists 21 URLs; canonical/hreflang point to the domain
- [ ] Usage notifications configured (`OPERATIONS.md`)
- [ ] First D1 backup exported (`OPERATIONS.md`)
- [ ] Rollback tested once on staging

## 4. Rollback (summary — details in `OPERATIONS.md`)
- **Website:** Pages → Deployments → previous deployment → *Rollback*.
- **Worker:** `npx wrangler rollback --env production` (or Deployments → previous version).
- **Database:** D1 Time Travel (7 days on Free): `npx wrangler d1 time-travel restore inbrowntown-prod --env production --timestamp <ISO time>`.
- **DNS:** restore the saved GoDaddy record values.
