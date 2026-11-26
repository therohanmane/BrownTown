# Performance and quality measurements

All numbers below were **measured**, not estimated. Lighthouse 12, headless Chrome,
default throttling (mobile = simulated slow 4G + 4× CPU; desktop preset), on 26 Nov 2026
in the Claude workspace. Each value is a single run; Lighthouse varies by a few points
between runs. YouTube thumbnails were blocked in the 2.0 runs (the workspace has no access
to `i.ytimg.com`); they are lazy-loaded below the fold and do not affect LCP.

**Re-measure on staging** (real Cloudflare network, Brotli) and add a row below.

## Method
- 1.x baseline: `npx vite build && npx vite preview` at commit `50e1235` (gzip on).
- 2.0: `npm run build && npm run preview` (gzip on, same headers as Cloudflare Pages).
- `npx lighthouse <url> [--preset=desktop] --blocked-url-patterns='*i.ytimg.com*'`.

## Results

| Page | Perf | A11y | Best pr. | SEO | FCP | LCP | TBT | CLS | Transfer |
|---|---|---|---|---|---|---|---|---|---|
| 1.x home (mobile) | 82 | 100 | 96 | 100 | 3.6 s | 3.6 s | 0 ms | 0 | 517 KiB |
| 1.x home (desktop) | 99 | 100 | 96 | 100 | 0.7 s | 0.7 s | 0 ms | 0.003 | 517 KiB |
| 2.0 `/mr/` mobile | 83 | 100 | 100 | 100 | 3.2 s | 3.7 s | 0 ms | 0.001 | 431 KiB |
| 2.0 `/mr/` desktop | 99 | 100 | 100 | 100 | 0.7 s | 0.8 s | 0 ms | 0.003 | 426 KiB |
| 2.0 `/mr/media/` mobile | 82 | 100 | 100 | 100 | 3.1 s | 3.9 s | 0 ms | 0 | 397 KiB |
| 2.0 `/mr/media/` desktop | 99 | 100 | 100 | 100 | 0.7 s | 1.0 s | 0 ms | 0.001 | 397 KiB |
| 2.0 `/mr/contact/` mobile | 89 | 100 | 100 | 100 | 3.0 s | 3.0 s | 0 ms | 0.009 | 367 KiB |
| 2.0 `/mr/contact/` desktop | 100 | 100 | 100 | 100 | 0.6 s | 0.6 s | 0 ms | 0.003 | 367 KiB |
| 2.0 `/en/` mobile | 91 | 100 | 100 | 100 | 2.6 s | 3.0 s | 0 ms | 0.002 | 306 KiB |
| 2.0 `/en/` desktop | 100 | 100 | 100 | 100 | 0.5 s | 0.6 s | 0 ms | 0.001 | 301 KiB |

## What changed and why

| Change | Effect |
|---|---|
| Three.js hero (542 kB raw / 136 kB gzip, loaded after first paint on capable devices) replaced by an authentic photo as AVIF/WebP (≈37 kB) | No WebGL work; the 1.x lab runs above did not include the 3D chunk, so real-world desktop savings are larger than the table shows |
| Content rendered at build time instead of by JS | Browser JS ≈ 10 kB total (1.x: 87 kB main bundle + 3D chunk); content visible and indexable without JS |
| Font subsets limited to Latin + Devanagari (`src/styles/fonts.css`) | Removed an 84 kB Inter latin-ext download triggered only by the ₹ sign |
| Hero photo no longer `fetchpriority=high` | On mobile it sits below the text, so it no longer competes with fonts |

## Remaining opportunities (not done; trade-offs)
- The Marathi pages download two Devanagari variable fonts (≈119 kB + 125 kB). Dropping the serif Devanagari face for headings would save ≈125 kB, at the cost of the editorial headline style — a design decision for the client.
- The single CSS file (≈41 kB raw, ≈9 kB gzip) is render-blocking; splitting per page is possible but small gain.

## Other checks (automated, `npm run test:browser`)
- axe-core WCAG 2.1 A/AA: 0 violations on all 21 pages (light) and key pages (dark).
- No horizontal overflow at 320 px on any page; keyboard skip link; modal focus handling; reduced motion honoured.
- One accessibility fix found by these tests: the newsroom chip counters used 75 % opacity (contrast 3.7–4.4:1) — fixed.
