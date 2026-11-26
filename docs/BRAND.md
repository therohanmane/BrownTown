# BrownTown brand assets

**Name:** BrownTown (one word, capital B and T). Set by the project owner on 26 Nov 2026.
Social handles keep their existing spelling: YouTube `@INBrownTown`, Instagram `@inbrowntown`.
**Tagline:** Real Stories. Real Reach.

## Logo
Owner-approved design (26 Nov 2026), recreated as clean vectors from the concept images:
the **BT mark** (white "BT" on a navy rounded square with an orange base band) beside the
wordmark **Brown**(navy)**Town**(orange), separated by a thin vertical rule.

| File | Use |
|---|---|
| `public/brand/logo.svg` / `logo.png` | Full logo with tagline, on white/light backgrounds (documents, press, partners) |
| `public/brand/logo-reversed.svg` | Same on navy/dark backgrounds |
| `public/brand/logo-wordmark.svg`, `logo-wordmark-reversed.svg` | Without tagline, for small spaces |
| `public/brand/logo-mark.svg`, `logo-mark-512.png` | **Avatar**: YouTube, Instagram, WhatsApp, favicon |
| `public/favicon.svg`, `public/apple-touch-icon.png` | Browser tab / phone home-screen icon |
| `public/media/og-card.jpg` | Link preview image (WhatsApp, Facebook, X, LinkedIn) |
| `src/components/brand-logo-inline.svg` | Site header/footer (follows light/dark theme) |

Public URLs once live: `https://<domain>/brand/logo.svg`, `/brand/logo-mark-512.png`, etc.

## Colours
| Name | Hex | Use |
|---|---|---|
| Navy | `#101827` | Mark, "Brown", text on light |
| Orange | `#E0662A` | Base band, "Town", buttons. For orange **text** on light backgrounds the site uses `#A9461A` (contrast) |
| White | `#FFFFFF` | "BT", text on navy |

## Rules
- Keep clear space around the logo of at least the height of the orange band.
- Don't stretch, recolour, add effects, or set "BrownTown" in another typeface.
- Minimum size: full logo 120 px wide; mark 16 px (favicon).
- On dark backgrounds use the reversed files.

## Editing
Lettering is converted to outlines (Montserrat, SIL Open Font License), so no font is needed.
To change the logo, edit and run `scripts/brand/generate-logo.py` (instructions at the top of
the file); it rewrites every SVG listed above. PNGs and the share image are rendered from the SVGs.
