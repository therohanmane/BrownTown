# INBrownTown 2.0 — Phase 0 Repository & Architecture Audit

**Prepared for:** PaviqLabs (project owner)
**Date:** 26 November 2026
**Scope:** Phase 0 only: read-only audit and recommendations. **No files in the repository were changed.**
**Repository audited:** `C:\Project\BrowntownProj\BrownTown` (Git, branch `main`) plus the archive `C:\Project\BrowntownProj\BrownTown.zip`

Legend used throughout:
- **[V] Verified**: seen in the code or a command output during this audit
- **[P] From earlier docs**: stated in the repo's earlier docs (`docs/AUDIT.md`, `README.md`), not re-checked by me
- **[A] Assumption**
- **[R] Recommendation**
- **[C] Needs client confirmation**

---

## 0. Executive summary: the brief describes an older version of the code

The brief describes a vanilla HTML/CSS/JS site (`index.html` + `css/*` + `js/channel.js` …). **That is no longer the code in `main`.**

| | Commit | What it contains |
|---|---|---|
| The site the brief describes | `ec26a67` (20 Aug 2026, therohanmane) | Vanilla site exactly as listed in the brief. The `BrownTown.zip` archive is a copy of this commit. **[V]** |
| What is in `main` now (HEAD) | `999fa42` "updated" (28 Oct 2026, author *Skclouds*) | A 61-file rewrite (+5,610 / −7,341 lines): Vite 8 build, ES-module vanilla JS in `src/`, a Three.js hero, i18n module, a Vercel serverless enquiry function, 18 server tests, `docs/AUDIT.md`, `docs/CLIENT-APPROVALS.md`. The old unused modules were moved to `prototypes/`; `css/`, `js/`, `assets/` and `server.ps1` were removed. **[V]** |

Consequences:

1. Most "initial findings" in the brief are **true of `ec26a67` but already addressed in HEAD** (details in §2). The real gap between today's code and the INBrownTown 2.0 brief is now **architecture and scope**, not bug-fixing:
   - no database, no persistence, no admin dashboard;
   - hosting targets **Vercel**, not Cloudflare Pages + Oracle Cloud;
   - a one-page site instead of the six-section IA;
   - **positioning conflict**: the October rebuild deliberately did **not** advertise formal PR services ("Not advertised, per brief", `docs/CLIENT-APPROVALS.md` §3). The 2.0 brief leads with PR and ten services. **[C]** This must be settled before any copy is written.
2. Phase 1 should start from HEAD, not from the brief's file list. Much of HEAD is worth keeping: the content-integrity work, video verification, safe DOM rendering, form UX and tests.

---

## 1. Git status (inspected before any other work)

| Check | Result |
|---|---|
| Branch | `main`, 39 commits **[V]** |
| `origin` | `https://github.com/therohanmane/BrownTown.git` **[V]** |
| Local vs remote | `refs/heads/main` = `refs/remotes/origin/main` = `999fa42`, i.e. no unpushed commits as of the last fetch **[V]** |
| Uncommitted changes | `git status` lists 9 files in `prototypes/` as modified, but `git diff -w --ignore-cr-at-eol` is **empty**. These are **line-ending (CRLF/LF) differences only**, not content changes. **[V]** (Checked on a read-only copy, because the shell on your PC was still installing. Re-run `git status` on the PC to confirm.) |
| Untracked | `node_modules/`, `dist/`; both are git-ignored. `.env` does **not** exist (good). **[V]** |
| Other | `.claude/launch.json` is committed (editor run config, harmless). `BrownTown.zip` sits *outside* the repo folder. |

**Who owns the remote, and who may push, are owner questions (§13).** I have not pushed, fetched, or changed remotes.

---

## 2. Brief's "initial findings": verified against both versions

| Brief's claim | At `ec26a67` (old) | At HEAD `999fa42` (current) |
|---|---|---|
| index.html loads only main/components/showcase CSS + config/data/channel/app JS | **True [V]** (lines 19–21, 133–136) | Now loads one module, `/src/main.js`, plus one inline theme/lang script (CSP-hashed) **[V]** |
| Other modules present but unconnected | **True [V]**: adminCMS, aiAssistant, citizenDesk, liveMap, router, store, ui, admin.css, modules.css | Moved to `prototypes/`; not in the Vite build and not deployed **[V]** |
| Two `handleInquirySubmit` in channel.js | **True [V]**: lines 258 and 1473; the second overrides the first | Removed. One flow: `src/ui/enquiry.js` → `POST /api/enquiry` **[V]** |
| First stores in localStorage, second shows fake success | **True [V]**. The second also echoed user input via `innerHTML` (**self-XSS**) [V] | Success is shown only on HTTP 200; nothing is stored in the browser **[V]** |
| No central inquiry storage | True | **Still true.** The current endpoint emails or webhooks the enquiry but **does not store it anywhere.** **[V]** |
| README references missing logo.svg / favicon.svg | **True [V]** | `public/favicon.svg` exists ("IN" monogram); there is **still no official logo** **[V][C]** |
| JSON-LD uses unverified inbrowntown.com | **True [V]**: url and a non-existent `logo.png` | JSON-LD is generated at build time; url only when `VITE_SITE_URL` is set; no logo **[V]**. Earlier docs say the domain **did not resolve in DNS on 24 Oct 2026** [P]. I could not re-check this here. **[C]** |

---

## 3. Current architecture (HEAD)

```mermaid
flowchart LR
  subgraph Browser
    HTML[index.html / privacy.html<br/>Marathi markup baked in]
    JS[src/main.js<br/>ES modules: i18n, header, stories,<br/>coverage, content, modal, enquiry]
    HERO[hero/scene.js<br/>Three.js, lazy-loaded]
    LS[(localStorage<br/>theme + language only)]
  end
  subgraph Vercel
    STATIC[Static dist/]
    FN[api/enquiry.js<br/>Node serverless]
  end
  YT[youtube-nocookie.com<br/>i.ytimg.com thumbnails]
  RS[Resend email API]
  WH[or HTTPS webhook]
  HTML --> JS --> HERO
  JS --> LS
  JS -- POST /api/enquiry --> FN
  FN -- either --> RS
  FN -- or --> WH
  JS --> YT
  STATIC --> HTML
```

Key facts **[V]**:
- **Stack:** Vite 8.3.5, three 0.186.1, four self-hosted variable fonts (Fontsource), Node ≥ 20.19. No UI framework.
- **Single page** plus `/privacy`. The sections are hero, stories (video catalogue, 30 YouTube IDs), coverage hubs, services ("one platform, two clear roles"), work (empty, `CASE_STUDIES = []`), founder, principles, partner enquiry form, footer.
- **i18n:** `src/i18n/strings.js` has 165 keys in each of mr/hi/en. I found **no missing or empty keys** **[V]**. Language is switched on the client, saved in localStorage, and Marathi is the default.
- **Content data:** `src/data/site.js` and `videos.js` carry `verified` flags; anything unverified is hidden.
- **Security headers / CSP:** defined in `vercel.json` and mirrored in `vite preview`. The inline-script hash in the CSP matches the current script **[V]**.

---

## 4. Functionality inventory

| Feature | Status | Keep? |
|---|---|---|
| Video catalogue with filters, "show more", curated/latest sort | Working [P] | **Keep**. Becomes the Media & Newsroom base |
| Video modal (`<dialog>`, nocookie embed created on demand, focus return) | Working [P] | **Keep**. Already matches the brief's "lazy embeds" |
| Enquiry form: client and server validation, honeypot, time-trap, rate limit, origin check, localised errors | Working, **18/18 tests pass** [V] | **Keep the UX and validation rules**; replace the backend (§8) |
| Language switch mr/hi/en with saved preference | Working | Keep the logic; add per-language URLs (§6) |
| Light/dark theme | Working | Keep (optional) |
| Three.js hero (lazy chunk ~542 KB raw, ~136 KB gzip) | Working, with reduced-motion and no-WebGL fallbacks [V/P] | **[C]** Decide (§7, Q9) |
| Privacy page | Draft, **English only** | Needs mr/hi versions and legal review |
| `scripts/sync-youtube-meta.mjs` (optional YouTube API sync) | Not configured | Keep |
| `prototypes/` (admin CMS, AI assistant, citizen desk, live map) | Not built, not deployed; depends on localStorage "store" and Leaflet | **Remove from the product**, but keep it in Git history. The admin prototype is a localStorage CMS and must **not** be reused for the secure admin |

---

## 5. Code-quality report

**Good (verified):**
- No `innerHTML`, `eval` or `new Function` in `src/`. All dynamic DOM goes through the `h()` builder in `dom.js` (textContent/setAttribute).
- Modules are small and focused (largest UI module ~7 KB). Data is separate from rendering.
- Server logic is isolated in `server/enquiry-core.js` and unit-testable.

**Issues found:**

| # | Severity | Finding |
|---|---|---|
| Q1 | Medium | **No persistence.** If Resend or the webhook fails, the API returns 502 and the enquiry exists nowhere. That passes the brief's "never fake success" test but fails its "database is source of truth" and "email failure ≠ storage failure" requirements. |
| Q2 | Medium | Rate limiting is per serverless instance, in memory (the code says so itself). It is not a real limit. |
| Q3 | Low | `ALLOWED_ORIGINS` empty ⇒ **every origin allowed**, and requests without an `Origin` header are always allowed. Production must set it. |
| Q4 | Low | `SOCIAL.instagram` / `founderInstagram` are `verified: true` although the comment directly above says they were *not* independently verified. The flag contradicts its own note. **[C]** |
| Q5 | Low | `<select id="sort-select">` is wrapped in a `<label>` with a `<span>` (an implicit label), which is acceptable. I found no other unlabelled controls. |
| Q6 | Low | Fontsource ships Cyrillic, Greek and Vietnamese subsets into `dist/`. Browsers won't download them (unicode-range), so they add deploy weight but don't slow the site. |
| Q7 | Info | `vite.config.js` reads `vercel.json` for preview headers, which ties the build to Vercel. This has to change when the site moves to Cloudflare. |
| Q8 | Info | **Build not re-run by me.** `node_modules` holds Windows-only native binaries (rolldown, lightningcss) and this audit environment has no package network. `dist/` (24 Oct) exists, and the README says the build passes [P]. Re-run `npm ci && npm run check` on your PC as the first Phase 1 step. |

---

## 6. Localization, SEO and accessibility audit

### Localization
- [V] Key parity is complete across mr/hi/en (165/165/165) for UI strings; data objects carry `{mr, hi, en}`.
- [V] **The only static HTML is Marathi.** The language switch rewrites text in the browser. So:
  - search engines and social previews see **Marathi only**;
  - **there are no per-language URLs**, so there is nothing for `hreflang` to point at and the brief's requirement 6 ("localized titles and metadata") is only met in the browser;
  - `<meta name="description">` and the OG tags are in **English** while `<html lang="mr">`, a mismatch.
- [V] The privacy page is English only.
- [C] The English/Hindi glosses and service copy were machine-assisted or written by developers. Treat them as **drafts for client review**, as the brief requires.

### SEO
| Item | State |
|---|---|
| Unique titles / descriptions per page | Only two pages; not localised in HTML |
| Canonical / og:url / sitemap | Emitted **only if** `VITE_SITE_URL` is set (correct while the domain is unconfirmed) |
| hreflang | **Missing**; impossible without localized URLs |
| robots.txt | Generated (`Disallow: /api/`) |
| Organization JSON-LD | Present, minimal and accurate; no Service or Article schema |
| OG image | `og-card.jpg` (from the founder photo) |

### Accessibility (static review; no screen-reader test done)
- [V] Skip link, landmark structure (`header`/`nav`/`main`/`footer`), labelled sections, `:focus-visible` outline, `prefers-reduced-motion` handled in CSS (5 rules) and in the hero loader, the native `<dialog>`, `aria-invalid` + per-field error elements on the form, the one `<img>` has alt (gallery images get alt from data).
- [P] The earlier docs note no screen-reader, Safari or Firefox testing.
- [R] Phase 6: run axe/Playwright plus a manual NVDA pass.

### Performance
- [V] Founder gallery JPEGs are 78–168 KB at 1080×1920, with no WebP/AVIF and no `srcset`. The founder portrait is only 320×320 (soft on HiDPI) **[C: a better original is needed]**.
- [V] The Three.js chunk is ~542 KB raw. It is lazy and doesn't block first paint [P], but it is the largest asset on the site.
- [P] CLS 0.004. **LCP/INP have not been measured.** The earlier docs say so too. **I make no performance claim here.**

---

## 7. Security report

| Area | Old site (`ec26a67`) | Current HEAD | Needed for 2.0 |
|---|---|---|---|
| XSS | Self-XSS in success card; titles in inline `onclick` [V] | No HTML injection paths found [V]; strict CSP, no `unsafe-inline` [V] | Keep; apply the same CSP on Cloudflare via `_headers` |
| Inquiry data in browser | localStorage [V] | None [V] | Keep |
| Server validation | None | Yes, typed and length-limited, control characters stripped [V] | Port to the new API |
| Spam | None | Honeypot, 3-second minimum fill time, 6-hour form expiry, link-count rule [V] | Keep, and add Cloudflare Turnstile **[R]** (free) |
| Rate limit | None | Best-effort in memory, per instance [V] | Real limit on a persistent server + Cloudflare rule |
| CORS / origin | n/a | Open when `ALLOWED_ORIGINS` is empty [V] | Explicit allowlist |
| Secrets | none | `.env` git-ignored, `.env.example` has no values [V] | Same, plus server-side secrets on OCI |
| Admin / auth | localStorage "CMS" prototype (insecure by design) | **None exists** | Build from scratch (§9) |
| SQL injection | n/a | n/a (no DB) | ORM / parameterised queries |
| Error leakage | n/a | Generic error codes, no stack traces [V] | Keep |
| Local dev server | `server.ps1` had weak path-traversal protection [P] | Removed | — |

**Not a vulnerability, but a legal requirement [C]:** the form collects name, phone and email from Indian residents, so it falls under India's Digital Personal Data Protection Act. The privacy notice needs owner/legal review, a named contact, a retention period and a deletion process. The admin "delete" feature (§9) supports this.

---

## 8. Frontend architecture decision

The real question is no longer "vanilla vs React". The site is already a well-structured Vite + vanilla build. The question is **how to serve 6 page types × 3 languages = ~18 pre-rendered, localised HTML pages** with hreflang, while keeping the existing modules.

| Criterion | **A. Keep Vite + vanilla, add a custom pre-render script** | **B. React + Vite (SPA)** | **C. Astro as the page layer, keeping vanilla modules/CSS** |
|---|---|---|---|
| SEO | Good *if* the script renders every string into HTML; dynamic lists (videos) stay client-rendered unless the script renders them too | **Weakest**: client-rendered by default; needs SSR/SSG add-ons | **Best**: every page and language emitted as complete static HTML at build |
| Multilingual routing `/mr/ /en/ /hi/` | Hand-written generator (~150–300 lines of custom tooling to maintain) | react-router + i18n library + prerender plugin | Built-in i18n routing, `hreflang` and sitemap integrations |
| Build complexity | Low tooling, but **custom** code | Medium–high | Low–medium, all standard |
| Static hosting on Cloudflare Pages | Yes | Yes | Yes (static output, no adapter needed) |
| Performance | Excellent (no framework runtime) | Adds ~45 KB+ runtime and hydration | Excellent: zero JS by default; existing modules load as plain scripts |
| Reuse of current code | ~100% | Low: all rendering rewritten as JSX | High: CSS, `strings.js`, `data/*.js` and interactive modules (modal, enquiry, filters, hero) reused; HTML moves into `.astro` templates |
| Maintainability / handover | OK for the author; the custom generator is bespoke | Familiar to many devs | Templates + components, widely documented |
| Future content management | Data files | Data files / headless CMS | Content collections (Markdown/JSON) or a headless CMS later |
| Cost | ₹0 | ₹0 | ₹0 |

**Recommendation [R]: Option C, Astro as a static page generator, with no UI framework inside it.**

Why this is a migration that solves measurable problems, not one for fashion:
1. **Measurable SEO gap:** today search engines see one Marathi page. They need 18 localised pages with their own titles, descriptions and hreflang. Astro emits these natively; Option A means writing and maintaining our own generator.
2. **Reuse:** CSS, translations, data files and every interactive module carry over. It is closer to a restructure than a rewrite. React would require rewriting all of it.
3. **Zero added runtime JavaScript**, so performance is unchanged or better.

**If you prefer the most conservative path, Option A is viable.** It keeps the current tooling and adds a build-time generator. I'd pick it if you want no new framework at all, accepting that the generator becomes custom code PaviqLabs owns.

**Not recommended:** Option B (React). It solves no problem this site has and makes SEO harder.

---

## 9. Backend, database and admin proposal

### Backend technology
| Option | Pros | Cons |
|---|---|---|
| **Python FastAPI** (preferred in brief) | Typed validation (Pydantic), automatic OpenAPI docs, mature auth/session libraries, good for the owner's learning goals | The existing tested validation is JavaScript, so the rules and tests must be **ported** |
| Node (Fastify) | Can reuse `enquiry-core.js` and its 18 tests directly | Splits from the owner's stated preference; fewer batteries included for admin auth |
| Cloudflare Workers + D1 only | No VM to run | Contradicts the confirmed OCI backend decision; D1 is still a younger product for the system of record |

**[R] FastAPI**, with the current Node test suite used as the **specification**: every one of the 18 behaviours is re-implemented as a pytest test.

### Database
| Option | Fit |
|---|---|
| **PostgreSQL 16 on the OCI VM** | Standard, small footprint, `pg_dump` backups, easy to move to any host later |
| SQLite on the VM | Simplest; fine for this volume; fewer moving parts. A good alternative if the owner wants the minimum to learn and run |
| Oracle Autonomous DB (Always Free) | 20 GB free, managed. But Oracle's docs say Always Free ADB **does not support manual or long-term backups to Object Storage**, which conflicts with the brief's independent-backup requirement. It also needs Oracle-specific drivers and a wallet. I also recall that inactive free databases get stopped, but **I have not verified that.** |

**[R] PostgreSQL on the VM** (via SQLAlchemy + Alembic migrations), with nightly encrypted `pg_dump` to **two places outside the VM**: OCI Object Storage (Always Free) and a second provider (e.g. Cloudflare R2 free tier or a client-owned drive). That meets "backup independent of the VM".

### API (as in the brief, with small additions)
`POST /api/inquiries` · `GET/PATCH/DELETE /api/admin/inquiries[/{id}]` · `POST /api/admin/login|logout` · `GET /api/admin/inquiries/export.csv` · `GET /api/health`

**Email decoupling ("outbox" pattern):** the inquiry is written to the database in one transaction together with an `email_outbox` row. The API returns 201 at that point. A background worker sends the email (Resend; the existing integration code shows the shape) and retries with backoff. An email outage therefore never loses an inquiry and never fails the visitor's submission.

### Admin dashboard
- Static admin pages (on Pages, e.g. `/admin`, `noindex`) calling the API. **All authorisation is enforced on the server.**
- Passwords hashed with Argon2id. Server-side sessions in the database. Cookies are `HttpOnly; Secure; SameSite=Strict` on the shared parent domain, plus a CSRF token on every state-changing request.
- Login rate limit and lockout backoff. No self-registration, no default credentials. The **first admin is created with a one-time CLI command on the server** (`python -m app.cli create-admin`), which prompts for the password and never logs it.
- Features: counts by status, search and filter, detail view, status changes (NEW → CONTACTED → IN_PROGRESS → CLOSED), internal notes, archive (soft delete) plus hard delete for data-erasure requests, CSV export with formula-injection escaping (cells starting with `= + - @` are prefixed).

---

## 10. Recommended future architecture & hosting

```mermaid
flowchart LR
  V[Visitor] -->|HTTPS| CF[Cloudflare edge<br/>DNS, TLS, WAF/rate-limit rules,<br/>Turnstile]
  CF --> PAGES[Cloudflare Pages<br/>Astro static site /mr /en /hi<br/>+ /admin static UI]
  CF -->|api.domain| TUN[Cloudflare Tunnel<br/>outbound-only from VM]
  subgraph OCI["Oracle Cloud: Ampere A1 VM (Ubuntu 24.04, Always Free)"]
    TUN --> API[FastAPI + Uvicorn<br/>systemd, auto-restart]
    API --> PG[(PostgreSQL 16)]
    API --> OUT[Outbox worker]
  end
  OUT -->|HTTPS| RESEND[Resend email]
  PG -->|nightly encrypted pg_dump| OBJ[(OCI Object Storage)]
  PG -->|nightly copy| OFF[(Second provider,<br/>outside Oracle)]
  GH[GitHub Actions] -->|tests → build → staging → prod| PAGES
  GH -->|tests → deploy over SSH/Bastion| API
```

Design points **[R]**:
- **Cloudflare Tunnel** means the VM needs **no public inbound HTTP ports**. OCI security lists allow only SSH (ideally via OCI Bastion, which is free) and everything else is closed. Less attack surface, and no TLS certificates to manage on the VM.
- The API lives on `api.<domain>`, the same registrable domain as the site, so session cookies work with `SameSite=Strict` and CORS is a single explicit origin.
- The current `api/enquiry.js` is **Vercel Node code and will not run on Cloudflare Pages Functions** (a different runtime). It retires once the OCI API is live.
- Monitoring: an external uptime check on `/api/health` (free tier), `journald` logs with rotation, and an alert if the nightly backup doesn't arrive.

### Oracle Cloud constraints (checked 26 Nov 2026)
- **The Always Free A1 allowance was halved.** Oracle cut it from 4 OCPU / 24 GB to **2 OCPU / 12 GB**, and the monthly allowance to 1,500 OCPU-hours, effective 15 June 2026 (InfoQ, "Oracle Quietly Halves Free Tier Ampere A1 Compute Limits"). Many guides online still say 4/24. **[R]** Plan for 1 OCPU / 6 GB, which is ample for this API plus PostgreSQL.
- **Idle reclamation risk:** Oracle may reclaim Always Free instances whose 95th-percentile CPU, network and (for A1) memory use all stay under 20% over 7 days (Oracle "Always Free Resources" doc). **A quiet inquiry API will look idle.** I have not verified the commonly reported fix, upgrading to a Pay-As-You-Go account (which keeps the free allowance). Confirm it with Oracle, and treat the VM as replaceable: rebuild from scripts and restore from off-VM backups. **[C]**
- No uptime SLA on Always Free. Accept that for a contact backend, but it is the reason the email outbox and the off-VM backups matter.

---

## 11. Cost estimate (monthly, initial release)

| Item | Expected cost | Notes |
|---|---|---|
| Cloudflare Pages + DNS + Tunnel + Turnstile | ₹0 | Free plan: 500 builds/month; static requests unlimited |
| OCI A1 VM, 50 GB boot volume, Object Storage | ₹0 | Within Always Free. **A PAYG upgrade needs a client card.** Set budget alerts at ₹1 so any accidental paid resource is caught |
| PostgreSQL | ₹0 | Runs on the VM |
| Resend email | ₹0 likely | Free-tier volume is far above expected enquiry volume. **[A]** Check current limits when choosing the plan |
| Off-Oracle backup storage | ₹0 | A few MB per month |
| Domain name | ~₹800–1,500 / year **[A]** | Depends on registrar/TLD; client-owned |
| **Total** | **≈ ₹0 / month + domain** | Main cost risk: OCI reclamation or limit changes. Mitigated by scripted rebuilds and off-VM backups, not by paying |

Nothing will be provisioned without your approval.

---

## 12. Design direction (for Phase 1 approval)

- **Keep the recognisable elements** already in HEAD: the navy/orange palette, the "IN" monogram, Devanagari-first typography (Noto Serif/Sans Devanagari + Source Serif 4 + Inter), the founder photography and the real video thumbnails.
- **Structure from the references** (as patterns, not copies): Parle and Colgate for corporate IA and service discovery (a clear top nav: About · Services · Our Work · Media & Newsroom · Contact, with service landing blocks and CTAs); ABP and BolBhidu for the newsroom (category tabs, a featured story plus a grid, interview series, a Marathi-first editorial voice).
- **Two visual registers on one system:** a calmer "corporate" layout for About/Services/Contact and a denser "editorial" layout for the Newsroom, sharing tokens (type scale, spacing, cards, buttons).
- **Motion:** only purposeful transitions (section reveals, hover states), all disabled under `prefers-reduced-motion`. **[C]** The Three.js hero is the single heaviest asset and is decorative. I suggest replacing it with real photography or video stills, or limiting it to desktop.
- **No invented content:** the Our Work page ships with a "case studies coming soon / enquire" state until the client supplies approved work. Unverified statistics stay hidden.

---

## 13. Phased implementation plan

| Phase | Deliverables | Exit check |
|---|---|---|
| **1. Design system & frontend foundation** | Feature branch off `999fa42`; Astro scaffold with existing CSS/modules; `/mr /en /hi` routing; header/footer/nav; design tokens doc | `npm run check` green; all 3 languages route; Lighthouse baseline recorded |
| **2. Public site** | Home, About, Services (copy **[C]**), Our Work (empty state), Media & Newsroom (existing 30 videos), Contact; localised meta, hreflang, sitemap, Service/Article schema | Playwright: every page × 3 languages; no missing keys; axe clean |
| **3. Backend & DB** | FastAPI, PostgreSQL schema + migrations, ported validation (18 behaviours as pytest), outbox email, structured logs | pytest + integration tests incl. "email down → inquiry still stored" |
| **4. Secure admin** | Auth, sessions, CSRF, rate limits, CLI provisioning, dashboard, filters, notes, archive/delete, CSV | Security tests: unauthenticated/CSRF/brute-force/IDOR cases fail closed |
| **5. SEO, security, performance** | Cloudflare `_headers` CSP, WAF/rate rules, image pipeline (AVIF/WebP + srcset), font subsetting | Measured Lighthouse/WebPageTest numbers recorded, not claimed |
| **6. Testing & deployment prep** | GitHub Actions (test → build → staging → prod with manual approval), OCI bootstrap scripts, backup + **tested restore** runbook, all `docs/*.md` from the brief | Restore drill done on a fresh VM |
| **7. Launch** | DNS cut-over, **only with your approval and client-owned accounts** | Post-launch checklist |

Each infrastructure step will come with the Concept / Purpose / Implementation / Verification / Troubleshooting / Cost / Rollback notes the brief asks for.

---

## 14. Outstanding technical risks

1. **Positioning conflict (PR services)** could invalidate Phase 2 copy if it isn't resolved first.
2. **OCI reclamation and changing free-tier limits.** Mitigation: rebuild from scripts and off-VM backups.
3. **Domain unconfirmed.** Canonical/hreflang/sitemap/email sending (Resend needs a verified sending domain) are all blocked on it.
4. **Repository ownership:** the remote is a personal account (`therohanmane`), and the last commit came from a different author (`Skclouds`) with message "updated". The client hand-over needs a client- or PaviqLabs-owned repo.
5. **Translation quality:** Hindi/English copy needs a native-speaker review before launch.
6. **Build not re-verified in this audit** (environment limitation, §5 Q8).

---

## 15. Questions requiring owner approval

1. **Baseline:** confirm Phase 1 starts from current `main` (`999fa42`), not the older vanilla version the brief describes.
2. **Positioning [C]:** does INBrownTown actually offer formal PR and media-relations services? The October rebuild removed them as unconfirmed. Which of the brief's 10 services are real offerings?
3. **Frontend:** approve **Option C (Astro, no UI framework)**, or choose Option A (stay on plain Vite + custom generator)?
4. **Hosting move:** confirm leaving Vercel for Cloudflare Pages. Who owns or will create the Cloudflare and OCI accounts (ideally client-owned, with PaviqLabs as a member)?
5. **OCI account type:** may we request a PAYG upgrade (card on file, budget alerts at ₹1) to reduce reclamation risk? Region preference (Mumbai/Hyderabad)?
6. **Database:** approve PostgreSQL on the VM (or SQLite for minimum operations)?
7. **Git:** who owns `origin`? May I create a working branch (e.g. `phase-1/foundation`)? I won't push without your go-ahead.
8. **Domain:** what is the production domain, and who controls its DNS?
9. **Three.js hero:** keep, limit to desktop, or replace with photography?
10. **Email:** approve Resend (or name your provider); who receives inquiry notifications?
11. **Open client items** from `docs/CLIENT-APPROVALS.md` remain open: official logo, brand name ("INBrownTown" vs "Brown Town"), founder bio wording (ABP Majha / TV9 Marathi), a higher-resolution founder portrait, permission for field photos, statistics, contact details, Facebook/X accounts, case studies, and legal review of the privacy notice.

---

### Sources consulted
- Repository files and Git history (`ec26a67`, `999fa42`), read-only.
- Oracle, *Always Free Resources* (docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm): idle-reclamation criteria, 200 GB block storage.
- Oracle, *Always Free Autonomous AI Database*: 20 GB storage; no manual backups to Object Storage.
- InfoQ, *Oracle Quietly Halves Free Tier Ampere A1 Compute Limits* (July 2026).
- Cloudflare Docs, *Pages limits* and *Pages Functions pricing*.
