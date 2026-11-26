"""
Generates the BrownTown logo SVGs (lettering converted to outlines, so no font
is needed to display them). Recreated from the owner-approved concept
(26 Nov 2026): navy rounded square with white "BT" and an orange base band;
wordmark "Brown" (navy) + "Town" (orange); tagline "REAL STORIES. REAL REACH.".

Typeface: Montserrat (SIL Open Font License) — outlines only, not shipped as a font.
Usage:
  pip install fonttools brotli
  npm i --no-save @fontsource/montserrat
  python scripts/brand/generate-logo.py node_modules/@fontsource/montserrat/files public/brand
  cp public/brand/logo-mark.svg public/favicon.svg && cp public/brand/logo-mark.svg worker/public/admin/favicon.svg
"""
import sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

NAVY, ORANGE, WHITE = '#101827', '#E0662A', '#FFFFFF'
FONTS, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
_cache = {}
def font(weight):
    if weight not in _cache:
        _cache[weight] = TTFont(os.path.join(FONTS, f'montserrat-latin-{weight}-normal.woff2'))
    return _cache[weight]

def text(weight, s, size, x=0, y=0, tracking=0.0):
    """Path data for `s` with baseline at (x, y). Returns (d, advance_width, (xmin, ymin, xmax, ymax))."""
    f = font(weight); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    k = size / upm
    pen = SVGPathPen(gs); bp = BoundsPen(gs)
    cx = 0.0
    for i, ch in enumerate(s):
        g = cmap[ord(ch)]
        t = (k, 0, 0, -k, x + cx, y)
        gs[g].draw(TransformPen(pen, t)); gs[g].draw(TransformPen(bp, t))
        cx += gs[g].width * k + (tracking * size if i < len(s) - 1 else 0)
    return pen.getCommands(), cx, bp.bounds

def fmt(d):  # round coordinates to keep files small
    import re
    return re.sub(r'-?\d+\.\d+', lambda m: f'{float(m.group()):.1f}'.rstrip('0').rstrip('.'), d)

def mark(x0, y0, s, outline=None):
    """Rounded square of size s at (x0, y0): navy body, orange base band, white BT.
    `outline` draws a thin light edge so the navy square stays visible on navy backgrounds."""
    r = s * 0.17; band = s * 0.2
    clip = f'M{x0+r} {y0}H{x0+s-r}A{r} {r} 0 0 1 {x0+s} {y0+r}V{y0+s-r}A{r} {r} 0 0 1 {x0+s-r} {y0+s}H{x0+r}A{r} {r} 0 0 1 {x0} {y0+s-r}V{y0+r}A{r} {r} 0 0 1 {x0+r} {y0}Z'
    # "BT": cap height ≈ 0.42 s, centred in the navy area above the band
    size = s * 0.58
    d, w, (bx0, by0, bx1, by1) = text(900, 'BT', size, 0, 0, tracking=-0.01)
    tx = x0 + (s - (bx1 - bx0)) / 2 - bx0
    ty = y0 + (s - band) / 2 + (by1 - by0) / 2 - by1 + (by1 - by0) * 0.03
    bt, *_ = text(900, 'BT', size, tx, ty, tracking=-0.01)
    band_path = f'M{x0} {y0+s-band}H{x0+s}V{y0+s-r}A{r} {r} 0 0 1 {x0+s-r} {y0+s}H{x0+r}A{r} {r} 0 0 1 {x0} {y0+s-r}Z'
    edge = f'<path fill="none" stroke="{outline}" stroke-width="{s*0.02:.1f}" d="{fmt(clip)}"/>' if outline else ''
    return (f'<path class="mk-body" fill="{NAVY}" d="{fmt(clip)}"/>'
            f'<path fill="{ORANGE}" d="{fmt(band_path)}"/>'
            f'<path fill="{WHITE}" d="{fmt(bt)}"/>' + edge)

def lockup(tagline=True, brown=NAVY, rule=NAVY, tag=NAVY, title='BrownTown', outline=None, inline=False):
    H = 200.0                       # mark size
    gap = 34.0; rule_w = 4.0
    wx = H + gap + rule_w + gap     # wordmark start
    size = 118.0
    # baseline so the wordmark sits in the upper part when a tagline follows
    base = 118.0 if tagline else 140.0
    d1, w1, b1 = text(800, 'Brown', size, wx, base, tracking=-0.015)
    d2, w2, b2 = text(800, 'Town', size, wx + w1 + size * -0.01, base, tracking=-0.015)
    word_left, word_right = b1[0], b2[2]
    parts = [mark(0, 0, H, outline),
             f'<rect fill="{rule}" x="{H+gap}" y="10" width="{rule_w}" height="{H-20}"/>',
             f'<path fill="{brown}" d="{fmt(d1)}"/>', f'<path fill="{ORANGE}" d="{fmt(d2)}"/>']
    width = word_right + 6
    if tagline:
        t = 'REAL STORIES. REAL REACH.'
        tsize = 30.0
        _, tw, tb = text(600, t, tsize, 0, 0)
        target = word_right - word_left
        tracking = (target - (tb[2] - tb[0])) / ((len(t) - 1) * tsize)
        dt, _, tb2 = text(600, t, tsize, word_left - tb[0], 178.0, tracking=tracking)
        parts.append(f'<path fill="{tag}" d="{fmt(dt)}"/>')
        width = max(width, tb2[2] + 6)
    if inline:  # for the site header/footer: decorative (the link carries the name), colours via CSS
        return (f'<svg class="brand-logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.0f} {H:.0f}" aria-hidden="true" focusable="false">'
                + ''.join(parts) + '</svg>\n')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.0f} {H:.0f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>' + ''.join(parts) + '</svg>\n')

def write(name, svg):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as fh: fh.write(svg)
    print(name, len(svg), 'bytes')

write('logo.svg', lockup(True))
write('logo-reversed.svg', lockup(True, brown=WHITE, rule='#FFFFFF', tag='#D9DDE4', outline='rgba(255,255,255,.35)'))
write('logo-wordmark.svg', lockup(False))
write('logo-wordmark-reversed.svg', lockup(False, brown=WHITE, rule='#FFFFFF', outline='rgba(255,255,255,.35)'))
# Inline version used by src/components/Brand.astro ("Brown" and the rule follow the text colour).
_inline = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'components', 'brand-logo-inline.svg')
with open(_inline, 'w', encoding='utf-8') as fh: fh.write(lockup(False, brown='currentColor', rule='currentColor', inline=True))
print('src/components/brand-logo-inline.svg')
write('logo-mark.svg', f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="BrownTown"><title>BrownTown</title>{mark(0, 0, 512)}</svg>\n')
