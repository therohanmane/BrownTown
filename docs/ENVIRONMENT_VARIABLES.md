# Environment variables

## Worker (`worker/wrangler.toml` vars, or secrets)

| Name | Secret? | Required | Purpose |
|---|---|---|---|
| `ENVIRONMENT` | no | yes | `development` / `staging` / `production`. Production enforces `ALLOWED_ORIGINS` |
| `ALLOWED_ORIGINS` | no | **production** | Comma-separated site origins allowed to submit the form, e.g. `https://www.example.com` |
| `RATE_LIMIT_SALT` | **yes** | yes | Random string used to hash client IPs |
| `ACCESS_TEAM_DOMAIN` | no | admin | e.g. `paviqlabs.cloudflareaccess.com` |
| `ACCESS_AUD` | no | admin | Access application AUD tag |
| `ADMIN_EMAILS` | no | admin | Comma-separated admin emails (must match the Access policy) |
| `ADMIN_URL` | no | optional | Admin base URL, used for the "Open in dashboard" link in emails |
| `RESEND_API_KEY` | **yes** | email | Resend API key. Without it enquiries are still saved; no email is sent |
| `ENQUIRY_TO_EMAIL` | no | email | Recipient(s), comma-separated |
| `ENQUIRY_FROM_EMAIL` | no | email | Sender, **on a domain verified in Resend** (needs the client's domain DNS) |
| `ARCHIVE_RETENTION_DAYS` | no | optional | `0` (default) = never auto-delete archived records |
| `DB` | binding | yes | D1 database binding (configured in `wrangler.toml`, not a variable) |

Local development: copy `worker/.dev.vars.example` → `worker/.dev.vars` (git-ignored).

## Site build (to be finalised with the Astro migration)
| Name | Purpose |
|---|---|
| `VITE_SITE_URL` (→ `PUBLIC_SITE_URL` in Astro) | Production origin for canonical, hreflang and sitemap. Empty until the domain is confirmed |
| `PUBLIC_API_URL` (planned) | Where the form posts, if the API is on a different host |

The old Vercel variables in `.env.example` (`ENQUIRY_WEBHOOK_URL`, `ENQUIRY_WEBHOOK_SECRET`)
belong to the legacy `/api/enquiry` handler and will be removed with it.
