<!-- Approved by the project owner on 26 Nov 2026. Verbatim copy of the implementation brief. -->

# INBrownTown 2.0 — Approved Implementation Prompt
## PaviqLabs | First Client Production Delivery

You are Claude Code working as the senior engineering team for PaviqLabs.

The Phase 0 repository and architecture audit has already been completed. The project owner has reviewed and approved the implementation direction.

Your task is now to implement the approved first production release of INBrownTown 2.0.

This is a real client project. Prioritize business value, reliability, security, maintainability and a polished user experience. Do not over-engineer it.

---

# 1. APPROVED PROJECT AND COMMERCIAL SCOPE

Client: INBrownTown / BrownTown  
Technology partner: PaviqLabs  
Approved introductory project price: ₹20,000  
Release: INBrownTown 2.0 — First Production Release

The objective is to deliver a professional corporate media, journalism, community storytelling and digital advertising website suitable for a small organization.

The client should receive a complete, usable and well-tested first release.

Do not intentionally leave core functionality incomplete to sell it later.

The ₹20,000 price is a commercial constraint, not a reason to compromise security or reliability. Control scope through feature boundaries, reuse, and simple architecture.

## Included in this release

- Premium responsive website redesign.
- Six main page types.
- Marathi, Hindi and English.
- Existing authentic media catalogue.
- Founder profile and approved identity content.
- Services and business inquiry presentation.
- Inquiry form with real backend persistence.
- Basic secure inquiry administration dashboard.
- Inquiry status management.
- Search and filtering.
- CSV export.
- Technical SEO.
- Accessibility and performance improvements.
- Automated tests.
- Production deployment configuration.
- Documentation and handover.

## Explicitly excluded from this release

Do not build these unless separately approved:

- Full editorial CMS.
- AI chatbot.
- Marketing automation.
- Social media management platform.
- E-commerce.
- Advanced campaign analytics.
- Multi-tenant administration.
- Complex role and permission management.
- Advanced CRM.
- Paid advertising management.
- Large-scale content production.
- New mobile application.

Keep the implementation modular so these can be considered in a later paid upgrade.

---

# 2. SOURCE OF TRUTH — REPOSITORY AND BRAND ASSETS

Two source materials exist and have different purposes.

## A. Current Git repository — implementation baseline

The Phase 0 audit verified the current repository at:

- Branch: main
- Audited HEAD: 999fa42
- Existing architecture: Vite 8, ES-module Vanilla JavaScript, custom CSS, Three.js hero, localization and existing enquiry endpoint.

Start implementation from the current repository's main branch and the latest verified working commit.

Do not revert to the old ZIP's complete application architecture.

Before making changes:

1. Inspect Git status.
2. Inspect the current HEAD.
3. Confirm the actual working tree.
4. Preserve uncommitted work.
5. Re-run the existing build and tests.
6. Create a safe implementation branch if the working tree permits it.

Do not force-push, delete branches, change Git remotes or push commits without explicit permission.

## B. BrownTown.zip — brand identity and original asset reference

The supplied BrownTown.zip is the original brand and content reference.

Use it to establish:

- Brand name.
- Tagline.
- Existing visual identity.
- Brand colors.
- Founder identity and photographs.
- Existing content and social links.
- Original media and business positioning.
- Existing authentic imagery.

The ZIP identifies the brand as:

**INBrownTown**

Existing tagline:

**Real Stories. Real Reach.**

Existing visual identity includes:

- The "IN" monogram.
- Navy/orange brand direction.
- Founder Ayesha Sayyad.
- Marathi-first communication.
- Journalism, community storytelling and digital advertising.

The ZIP's README refers to logo.svg and favicon.svg, but those standalone logo files are not present in the actual archive inspected.

Therefore:

- Do not invent a new official logo.
- Do not create a different brand identity.
- Preserve the existing wordmark and "IN" monogram treatment.
- Reuse the available founder images and approved media assets.
- If a genuine logo file is later supplied, integrate it without redesigning the brand.
- Do not claim a missing file exists.

The current Git repository already contains useful branding and a favicon/monogram implementation. Preserve and improve it.

Do not replace genuine client identity with generic stock branding.

---

# 3. BRAND AND CONTENT RULES

The organization has a dual identity:

1. Journalism, grassroots reporting, interviews and community stories.
2. Digital advertising, promotional content and local business visibility.

The website must communicate both identities professionally.

Use the references as design inspiration:

- https://bolbhidu.com/
- https://www.parleproducts.com/
- https://www.colgate.com/en-in
- https://marathi.abplive.com/

Do not clone their layouts, logos, copy or proprietary visual elements.

Use:

- Corporate clarity inspired by Parle and Colgate.
- Editorial and regional storytelling inspired by BolBhidu and ABP.
- BrownTown's existing navy/orange identity.
- Marathi-first typography and content hierarchy.
- A professional corporate presentation for services and contact pages.
- A richer editorial presentation for the newsroom.

## Content integrity

The client has not yet confirmed every service, statistic, biography and portfolio item.

Do not fabricate:

- Client names.
- Testimonials.
- Media partnerships.
- Campaign results.
- Audience statistics.
- Founder qualifications.
- Service guarantees.
- Business achievements.
- Portfolio case studies.

Use verified content from the current repository and ZIP.

Unverified content must remain hidden, be clearly marked for owner review, or use a truthful empty state.

The official brand name, domain, founder biography, contact information, social links and formal PR service claims must remain configurable and subject to client approval.

Do not publish unconfirmed claims as facts.

---

# 4. APPROVED FRONTEND ARCHITECTURE

The project owner approves evaluating and implementing Astro as the static frontend framework.

However, this approval is not permission to discard the existing code.

## Migration requirements

1. Preserve useful existing modules.
2. Preserve the verified video catalogue.
3. Preserve existing localization dictionaries.
4. Preserve safe DOM rendering.
5. Preserve enquiry validation and user experience.
6. Preserve useful CSS and design tokens.
7. Preserve content-integrity checks.
8. Preserve existing accessibility improvements.
9. Remove unnecessary Vercel-specific build assumptions.
10. Avoid introducing a large frontend framework without a real need.

Use Astro with minimal or no client-side framework dependencies.

Do not add React merely because it is popular.

Use Astro components and shared layouts where appropriate.

Use client-side JavaScript only for actual interactions.

## Performance

The existing Three.js hero is decorative and is a significant bundle cost.

Evaluate whether it should be:

- Replaced by an authentic founder/media photograph.
- Loaded only on desktop.
- Loaded lazily after the main content.
- Retained only if it demonstrates a measurable design benefit.

Prefer a fast, premium website over an unnecessarily heavy cinematic effect.

Respect prefers-reduced-motion.

---

# 5. WEBSITE STRUCTURE

Implement the following six page types:

1. Home
2. About
3. Services
4. Our Work
5. Media & Newsroom
6. Contact

Each page must support:

- Marathi.
- Hindi.
- English.

Use localized routes, preferably:

/mr/
/hi/
/en/

The architecture should support all six page types in all three languages.

Do not duplicate complete page implementations for every language. Use reusable Astro layouts and localized content data.

## Homepage

Include:

- Strong brand hero.
- Clear introduction.
- Journalism and advertising positioning.
- Services overview.
- Founder introduction.
- Featured media.
- Authentic videos.
- Business inquiry CTA.
- Professional footer.

## About

Include verified:

- Organization introduction.
- Mission and vision where approved.
- Founder profile.
- Community and media identity.
- Organization values.

## Services

Present confirmed services with:

- Clear description.
- Business value.
- Relevant visual content.
- Inquiry CTA.

Do not advertise unconfirmed formal PR or media-relations services as established offerings.

Keep service content configurable for client review.

## Our Work

Use genuine approved projects only.

If approved case studies are unavailable, show a professional honest state such as:

"Selected projects and campaign case studies will be published here."

Provide a business inquiry CTA.

Do not invent results.

## Media & Newsroom

Preserve the existing verified video catalogue.

Implement:

- Video categories.
- Search/filtering where appropriate.
- Popular/latest sorting.
- Responsive gallery.
- Accessible modal player.
- Lazy YouTube embeds.
- YouTube privacy-enhanced mode where supported.

Do not load every video player on initial page load.

## Contact

Provide:

- Business inquiry form.
- Service selection.
- Name.
- Phone.
- Email.
- Message.
- Consent/privacy notice.
- Localized validation.
- Clear success and error states.

The form must save the inquiry to a database before showing success.

---

# 6. APPROVED PRODUCTION HOSTING

The project owner has approved the following architecture.

## Frontend

Cloudflare Pages.

Use Git-based deployment and a reproducible Astro build.

## Backend

Cloudflare Workers.

Use Workers for:

- Inquiry API.
- Validation.
- Business logic.
- Admin API.
- Email integration.
- Scheduled retry tasks where needed.

## Database

Cloudflare D1.

Use D1 as the source of truth for inquiry records.

Implement schema migrations and indexes.

Do not use browser localStorage as a database.

## Admin access

Cloudflare Access is the preferred initial administrator access layer.

The API must verify the Access identity server-side.

Do not rely on frontend route hiding.

Do not create a custom password system unless a documented technical requirement makes it necessary.

The initial release supports one authorized administrator or a small explicitly approved group.

## Oracle Cloud

Oracle Cloud is reserved for the PaviqLabs development and learning environment.

Do not deploy BrownTown's production backend to Oracle Cloud for this release.

Do not provision Oracle resources for BrownTown.

Do not introduce a production dependency on a reclaimable Always Free VM.

---

# 7. CLOUDFLARE COST AND LIMITATION RULES

The production design should target the Cloudflare Free plans where suitable.

Before deployment, verify the actual current account limits in the Cloudflare dashboard and official documentation.

Do not assume a free allowance is unlimited.

Design within the applicable limits for:

- Worker requests.
- Worker CPU time.
- D1 storage.
- D1 row reads and writes.
- Pages builds.
- Static asset file size.
- Scheduled tasks.
- Access users.

Use indexes and efficient queries.

Do not perform full-table scans for routine dashboard filtering.

Add monitoring or alerts where supported.

If a feature requires a paid plan:

1. Explain why.
2. Estimate the recurring cost.
3. Identify a free alternative if practical.
4. Stop before enabling paid billing.
5. Ask the project owner for approval.

Do not silently upgrade Cloudflare plans or enable paid add-ons.

A free hosting target is not a guarantee of zero cost under every usage condition.

---

# 8. DOMAIN AND DNS — CLIENT-OWNED GODADDY ACCOUNT

BrownTown's domain is currently held in the client's own GoDaddy account.

This is an important ownership requirement.

Do not transfer the domain to PaviqLabs.

Do not change nameservers.

Do not modify DNS records.

Do not remove existing email-related DNS records.

Do not request or store the client's GoDaddy password.

The client must retain ownership and control.

## Domain implementation

The exact production domain must be confirmed by the client.

Until confirmed:

- Use a configurable placeholder.
- Do not invent the domain.
- Do not hardcode an unverified domain in canonical URLs.
- Do not publish incorrect JSON-LD.
- Do not configure production email sending against an unverified domain.

When the client approves:

1. Provide the required Cloudflare DNS records.
2. Explain each record.
3. Preserve existing MX, SPF, DKIM and DMARC records.
4. Confirm the client's approval.
5. Make changes only through the authorized account process.
6. Verify HTTPS and redirects.
7. Verify localized canonical URLs.
8. Verify email sending domain configuration.

The domain owner must approve the final DNS cutover.

---

# 9. INQUIRY BACKEND

The current repository has an enquiry endpoint but does not persist enquiries in a database.

This must be corrected.

Implement a reliable inquiry workflow.

## Data model

Each inquiry should contain:

- Unique ID.
- Name.
- Phone.
- Email.
- Requested service.
- Message.
- Preferred language.
- Created timestamp.
- Status.
- Internal notes.
- Email notification state.

Use statuses:

- NEW
- CONTACTED
- IN_PROGRESS
- CLOSED

## API

Implement the required functionality:

- Create inquiry.
- List inquiries for authorized administrators.
- Retrieve inquiry details.
- Update inquiry status.
- Update internal notes.
- Archive or delete according to the agreed retention policy.
- Export inquiries to CSV.

Use suitable REST endpoints and document them.

## Persistence and email

The database record must be created before returning successful form submission.

Email delivery must be separate from database persistence.

Use a lightweight transactional outbox or equivalent retry-safe mechanism.

If the email provider fails:

- The inquiry must remain stored.
- The API must not lose the inquiry.
- The email can be retried.
- The administrator must still be able to see the inquiry.

Use Resend only after verifying the current free plan and the client's approved sender/recipient configuration.

Do not hardcode email credentials.

---

# 10. SECURE ADMIN DASHBOARD

Implement a focused inquiry-management dashboard.

Required features:

- Restricted login/access.
- Dashboard overview.
- Inquiry counts.
- Search.
- Filters.
- Inquiry detail.
- Status updates.
- Internal notes.
- CSV export.
- Archive/delete.
- Responsive layout.

Security requirements:

- Server-side identity verification.
- Access control on every admin API.
- No hardcoded passwords.
- No public self-registration.
- No credentials in source code.
- No authentication tokens in localStorage.
- Rate limiting where appropriate.
- CSRF protection if cookie-based state-changing requests are used.
- Secure headers.
- Input validation.
- No sensitive information in logs.
- No unauthorized direct record access.
- No admin API access without authentication.

Use the simplest secure implementation that fits the approved scope.

Do not build a full CMS.

---

# 11. SECURITY, PRIVACY AND DATA HANDLING

The site collects personal information.

Treat inquiry data responsibly.

Implement:

- Server-side validation.
- Spam protection.
- Honeypot or equivalent anti-spam mechanism.
- Request throttling.
- Origin validation.
- Safe error handling.
- Minimal data collection.
- Appropriate data retention.
- Secure database access.
- No unnecessary tracking.

The privacy policy is currently a draft and requires client/legal review.

Do not present it as legally approved.

Document the data collected, purpose, retention and contact process.

Do not expose inquiry records publicly.

---

# 12. SEO, ACCESSIBILITY AND PERFORMANCE

Implement:

- Localized titles.
- Localized descriptions.
- Canonical URLs.
- hreflang.
- Open Graph metadata.
- Social preview images.
- Sitemap.
- robots.txt.
- Organization structured data.
- Appropriate service/article schema only for verified content.
- Correct domain configuration.
- Responsive images.
- AVIF/WebP where suitable.
- Lazy loading.
- Font optimization.
- Semantic HTML.
- Keyboard navigation.
- Visible focus states.
- Accessible form errors.
- Proper alt text.
- Reduced-motion support.

Test the actual build.

Do not claim a Lighthouse score without running Lighthouse.

Record the measured baseline and final results.

---

# 13. TESTING REQUIREMENTS

The current repository already has useful enquiry tests.

Preserve and extend them.

Run:

- Existing unit tests.
- Inquiry validation tests.
- D1 integration tests.
- Email failure tests.
- Admin authentication tests.
- Admin authorization tests.
- API validation tests.
- Localization tests.
- Build tests.
- Browser tests.
- Accessibility checks.
- Responsive checks.

Test the following critical scenario:

"Email provider unavailable → inquiry is still stored and visible in the admin dashboard."

Test unauthorized admin access.

Test direct API access without Cloudflare Access identity.

Test language routes.

Test missing translation keys.

Test the production build.

Do not state that tests passed unless they were actually executed.

If the environment cannot run a test, document the exact limitation and command the developer must run.

---

# 14. IMPLEMENTATION PHASES

Proceed in these phases.

## Phase 1 — Safe foundation

- Verify Git status.
- Verify current HEAD.
- Run existing build and tests.
- Create a safe feature branch.
- Preserve useful modules.
- Set up Astro.
- Establish reusable layouts.
- Configure Cloudflare-compatible build output.
- Remove Vercel-only assumptions.

## Phase 2 — Public website

- Build the six page types.
- Implement localized routes.
- Preserve the existing media catalogue.
- Improve design and responsiveness.
- Implement SEO metadata.
- Keep content claims verified.

## Phase 3 — Backend and database

- Create D1 schema.
- Add migrations.
- Implement Workers API.
- Add inquiry persistence.
- Add email outbox and retry.
- Add validation and rate limiting.

## Phase 4 — Admin dashboard

- Configure Cloudflare Access.
- Implement identity verification.
- Build inquiry management.
- Add search, filters and status updates.
- Add CSV export.
- Test security.

## Phase 5 — Quality and deployment preparation

- Run full test suite.
- Run browser and accessibility checks.
- Run production build.
- Verify security headers.
- Verify environment configuration.
- Prepare deployment documentation.
- Prepare backup and restore instructions.

## Phase 6 — Staging and launch

Deploy to a Cloudflare staging/preview environment first.

Do not modify GoDaddy DNS or launch on the client's production domain without explicit approval.

Provide a launch checklist and handover.

---

# 15. SIX-MONTH MAINTENANCE READINESS

The project owner plans supervised monitoring and gradual maintenance after launch.

Prepare the codebase for this.

Provide:

- Clear README.
- Architecture documentation.
- Environment variable documentation.
- Deployment runbook.
- Backup and restore procedure.
- Common troubleshooting guide.
- Health-check procedure.
- Test commands.
- Rollback instructions.
- Admin usage guide.

The project will be monitored by a developer and an intern.

Do not give the intern unrestricted production credentials.

Document a safe workflow:

1. Create issue.
2. Reproduce.
3. Fix in branch.
4. Run tests.
5. Developer review.
6. Deploy to staging.
7. Owner approval for production.
8. Verify after deployment.

The intern should be able to understand and maintain the application without relying on Claude Code for every routine task.

---

# 16. CLAUDE CODE WORKING STYLE

The project owner is learning production engineering while delivering the client project.

For each significant technical operation, explain:

- Concept.
- Purpose.
- Implementation.
- Expected result.
- Verification.
- Troubleshooting.
- Cost impact.
- Rollback.

Use small, reviewable changes.

Do not dump hundreds of lines of unexplained code.

Do not run destructive commands.

Do not overwrite user files without inspection.

Do not push code or modify production DNS without permission.

Do not enable paid services without approval.

Keep documentation current.

---

# 17. FINAL DELIVERY ACCEPTANCE CRITERIA

The release is considered ready only when:

1. The approved brand identity is preserved.
2. The website is professional and responsive.
3. All six page types work.
4. Marathi, Hindi and English routes work.
5. Existing verified media is preserved.
6. Inquiry submissions persist in D1.
7. Email failure does not lose inquiries.
8. Admin access is secure.
9. Unauthorized API requests are rejected.
10. Search, filters and CSV export work.
11. SEO metadata is localized.
12. The production build succeeds.
13. Critical tests pass.
14. Backup and recovery instructions exist.
15. Deployment documentation is complete.
16. The client-owned domain remains under the client's GoDaddy account.
17. Production DNS is changed only with approval.
18. No unapproved paid cloud resources are enabled.
19. Known limitations are documented.
20. PaviqLabs can hand over and maintain the application.

Begin implementation from the audited current Git repository.

Use BrownTown.zip as the brand and original content reference.

Do not restart the audit from scratch unless new evidence requires it.

Deliver the approved ₹20,000 first release with production quality, sensible scope and clear documentation.