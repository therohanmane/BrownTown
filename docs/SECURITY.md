# Security

## Threat model in one paragraph
The site collects names, phone numbers and emails from the public. The main risks:
- someone reads or changes those records without authorisation;
- bots flood the form;
- a malicious enquiry attacks the admin who opens it (XSS, CSV formulas);
- a secret leaks through Git or the logs.

## Admin access: Cloudflare Access + server-side verification
There is **no password system in this application**. Admins sign in through Cloudflare
Access (one-time PIN to their email, or Google login), which is free for up to 50 users
(check your plan's current limit in the Zero Trust dashboard).

Two independent layers:
1. **Cloudflare Access** (edge) blocks anyone not matching the Access policy before
   the request reaches the Worker.
2. **The Worker** (`worker/src/access.js`) verifies the `Cf-Access-Jwt-Assertion`
   JWT on every admin request:
   - RS256 signature against `https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`;
   - `aud` = `ACCESS_AUD`;
   - `iss` = the team domain;
   - `exp` and `nbf`;
   - email in `ADMIN_EMAILS`.

   If Access is misconfigured or bypassed, the API still refuses. With no Access
   configuration the admin API returns **503**: it fails closed, never open.

There is deliberately **no development bypass**. Local admin testing uses
`npm run admin:preview`, which signs throwaway tokens in memory and is never deployed.

### Setting up Access (owner, in the Cloudflare dashboard, no code)
1. Zero Trust → Access → Applications → *Add* → *Self-hosted*.
2. Application domain: the hostname that serves the admin and API (see `DEPLOYMENT.md`), with
   paths `/admin/*` and `/api/admin/*`. **Do not** include `/api/inquiries` (it must stay public).
3. Policy: *Allow*, include *Emails* = the approved admin addresses only.
4. Copy the **Application Audience (AUD) tag** → Worker var `ACCESS_AUD`. Team domain → `ACCESS_TEAM_DOMAIN`.
5. Put the same addresses in `ADMIN_EMAILS`.
6. Verify: open `/api/admin/me` in a private window → Access login page. `curl` without a token → 401/403.

## CSRF
Access uses a cookie, so state-changing admin requests must carry
`X-Requested-With: inbrowntown-admin`, plus a matching `Origin` / `Sec-Fetch-Site`.
A cross-site page can't add a custom header without a CORS preflight, and the admin
API never approves preflights.

## Public form protections
- Server-side validation, shared with the original tested rules (`worker/src/validation.js`).
- Honeypot field, a 3-second minimum fill time, 6-hour form expiry, and a link-count limit.
- Rate limit: 5 per IP per 10 minutes, stored in D1, keyed by a salted IP hash.
  **Recommended:** also add a Cloudflare WAF rate-limiting rule on `/api/inquiries`
  (stops floods before they cost Worker or D1 usage).
- `ALLOWED_ORIGINS` allowlist; production refuses all submissions until it is set.
- Body limit of 16 KB; JSON only.

## Output safety
- Admin UI inserts all enquiry text with `textContent`; strict CSP (`worker/public/_headers`):
  no inline scripts, no third-party origins.
- Notification emails HTML-escape every field.
- CSV export prefixes cells starting with `= + - @` to block spreadsheet formula injection.

## Data handling
- Logs contain record IDs and reason codes only: no names, phones, emails or messages.
- Raw IP addresses are never stored.
- No inquiry data in browser storage.
- Retention: see `DATABASE_SCHEMA.md`. **The privacy notice is a draft and has not been
  legally reviewed.**

## Secrets
Set with `npx wrangler secret put <NAME> --env <env>`; never in `wrangler.toml` or Git.
See `ENVIRONMENT_VARIABLES.md`. Interns get **no** production Cloudflare access; they
work against local or preview environments.

## Verified by tests
`tests/worker/admin.test.js` runs these attacks against the real verification code:
- no token, a forged signature, a tampered payload, the wrong audience or issuer;
- expired, not-yet-valid, `alg: none` and unknown-key tokens;
- a valid user who isn't on the allowlist;
- CSRF variants and malformed record IDs.

All are rejected.
