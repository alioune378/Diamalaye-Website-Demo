"""Rebuild the Diamalaye wordmark as clean vector outlines (Dec 2026 refinement).

Shield artwork is unchanged. The traced, rough-edged wordmark is replaced by
real type outlines: "Diamalaye" in Noto Serif CJK Black (Latin glyphs from
Source Serif, SIL OFL) and "HOME REMODELING" in Montserrat SemiBold (SIL OFL).
Writes horizontal + stacked SVGs (green rules) and *-gold-rules variants.
Run: python3 scripts/make_logo.py  (from the repo root)
"""
import re
from pathlib import Path
from fontTools.ttLib import TTFont, TTCollection
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parent.parent
BRAND = ROOT / 'public/brand'
SERIF = TTCollection('/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc').fonts[0]
SANS = TTFont('/usr/share/fonts/truetype/google-fonts/ofl/montserrat/Montserrat[wght].ttf')
try:
    from fontTools.varLib.instancer import instantiateVariableFont
    SANS = instantiateVariableFont(SANS, {'wght': 600})
except Exception:
    pass

def text_path(font, text, x, baseline, size, tracking=0.0):
    """Outline `text`, left edge at x, baseline at y, `size` = em size in px. Returns (d, width)."""
    upm = font['head'].unitsPerEm; s = size / upm
    cmap = font.getBestCmap(); gs = font.getGlyphSet(); hmtx = font['hmtx']
    pen = SVGPathPen(gs); cx = 0.0
    kern = {}
    for i, ch in enumerate(text):
        g = cmap[ord(ch)]
        tp = TransformPen(pen, (s, 0, 0, -s, x + cx * s, baseline))
        gs[g].draw(tp)
        cx += hmtx[g][0] + tracking * upm
    width = (cx - tracking * upm) * s
    return pen.getCommands(), width

def ink_box(font, text, size):
    from fontTools.pens.boundsPen import BoundsPen
    upm = font['head'].unitsPerEm; s = size / upm
    cmap = font.getBestCmap(); gs = font.getGlyphSet(); hmtx = font['hmtx']
    cx = 0; xmin = ymin = 1e9; xmax = ymax = -1e9
    for ch in text:
        g = cmap[ord(ch)]; bp = BoundsPen(gs); gs[g].draw(bp)
        if bp.bounds:
            a, b, c, d = bp.bounds
            xmin = min(xmin, (cx + a) * s); xmax = max(xmax, (cx + c) * s)
            ymin = min(ymin, b * s); ymax = max(ymax, d * s)
        cx += hmtx[g][0]
    return xmin, ymin, xmax, ymax   # y up from baseline

# Target box in the wordmark's local coordinates (same as the traced original).
L, R, TOP = 32, 693, 352
size = 100.0
x0, y0, x1, y1 = ink_box(SERIF, 'Diamalaye', size)
size *= (R - L) / (x1 - x0)
x0, y0, x1, y1 = ink_box(SERIF, 'Diamalaye', size)
baseline = TOP + y1
word_d, _ = text_path(SERIF, 'Diamalaye', L - x0, baseline, size)
print(f'wordmark: size {size:.1f}px, baseline {baseline:.1f}, descender to {baseline - y0:.1f}')

# Tagline: caps height 26px, centred under the wordmark, rules either side.
CENTER = (L + R) / 2
tsize = 100.0
_, _, _, cap = ink_box(SANS, 'H', tsize)
tsize *= 26 / cap
# solve tracking so the tagline spans ~70% of the wordmark width
TARGET = 0.70 * (R - L)
_, w0 = text_path(SANS, 'HOME REMODELING', 0, 0, tsize, 0)
track = (TARGET - w0) / (len('HOME REMODELING') - 1) / tsize
_, tw = text_path(SANS, 'HOME REMODELING', 0, 0, tsize, track)
tx = CENTER - tw / 2
tag_base = 520
tag_d, _ = text_path(SANS, 'HOME REMODELING', tx, tag_base, tsize, track)
GAP, RULE_Y, RULE_H = 26, 505.5, 3
rules = f'M{L - 14},{RULE_Y}h{tx - GAP - (L - 14):.1f}v{RULE_H}h-{tx - GAP - (L - 14):.1f}Z' \
        f'M{tx + tw + GAP:.1f},{RULE_Y}H{R - 1}v{RULE_H}H{tx + tw + GAP:.1f}Z'


import math
def _rdp(pts, eps):
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1; n = math.hypot(dx, dy) or 1e-9
    dmax, idx = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / n
        if d > dmax: dmax, idx = d, i
    if dmax > eps:
        return _rdp(pts[:idx + 1], eps)[:-1] + _rdp(pts[idx:], eps)
    return [pts[0], pts[-1]]

def _ring(pts, eps):
    # split a closed ring at its farthest point so RDP has two open chains
    far = max(range(len(pts)), key=lambda i: (pts[i][0]-pts[0][0])**2 + (pts[i][1]-pts[0][1])**2)
    a = _rdp(pts[:far + 1], eps); b = _rdp(pts[far:] + [pts[0]], eps)
    return a[:-1] + b[:-1]

def _curve(pts, corner_deg=125):
    """Closed polyline -> cubic Bezier path (Catmull-Rom), keeping sharp corners sharp."""
    n = len(pts)
    def ang(i):
        (ax, ay), (bx, by), (cx, cy) = pts[i-1], pts[i], pts[(i+1) % n]
        v1 = (ax-bx, ay-by); v2 = (cx-bx, cy-by)
        d = math.hypot(*v1) * math.hypot(*v2) or 1e-9
        return math.degrees(math.acos(max(-1, min(1, (v1[0]*v2[0] + v1[1]*v2[1]) / d))))
    corner = [ang(i) < corner_deg for i in range(n)]
    out = [f'M{pts[0][0]:.1f},{pts[0][1]:.1f}']
    for i in range(n):
        p0, p1, p2, p3 = pts[i-1], pts[i], pts[(i+1) % n], pts[(i+2) % n]
        t1 = (0, 0) if corner[i] else ((p2[0]-p0[0]) / 6, (p2[1]-p0[1]) / 6)
        t2 = (0, 0) if corner[(i+1) % n] else ((p3[0]-p1[0]) / 6, (p3[1]-p1[1]) / 6)
        out.append(f'C{p1[0]+t1[0]:.1f},{p1[1]+t1[1]:.1f} {p2[0]-t2[0]:.1f},{p2[1]-t2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}')
    return ''.join(out) + 'Z'

def smooth_d(d, eps=1.1):
    rings = []
    for sub in re.findall(r'M[^M]+', d):
        nums = list(map(float, re.findall(r'-?\d+\.?\d*', sub)))
        pts = list(zip(nums[0::2], nums[1::2]))
        if len(pts) > 1 and pts[0] == pts[-1]: pts = pts[:-1]
        if len(pts) < 4: rings.append(sub); continue
        r = _ring(pts, eps)
        rings.append('M' + 'L'.join(f'{x:.1f},{y:.1f}' for x, y in r) + 'Z')
    return ''.join(rings)

def smooth_shield(svg):
    paths = list(re.finditer(r'(<path fill="(?:#F9F7EE|#0E4B2F|#7FA98A|#BFE6D1)"[^>]*? d=")([^"]+)(")', svg))[:4]
    for m in reversed(paths):
        svg = svg[:m.start(2)] + smooth_d(m.group(2)) + svg[m.end(2):]
    return svg

def build(src_name, out_name, rule_fill):
    svg = smooth_shield((BRAND / src_name).read_text())
    paths = list(re.finditer(r'<path fill="(#0E4B2F|#477D50)"[^>]*/>', svg))
    word_old, tag_old = paths[-2], paths[-1]
    new_word = f'<path fill="#0E4B2F" d="{word_d}"/>'
    if rule_fill == '#477D50':
        new_tag = f'<path fill="#477D50" d="{tag_d}{rules}"/>'
    else:
        new_tag = f'<path fill="#477D50" d="{tag_d}"/><path fill="{rule_fill}" d="{rules}"/>'
    out = svg[:word_old.start()] + new_word + svg[word_old.end():tag_old.start()] + new_tag + svg[tag_old.end():]
    (BRAND / out_name).write_text(out)
    print('wrote', out_name)

ORIG = BRAND / 'original'
ORIG.mkdir(exist_ok=True)
for n in ['diamalaye-horizontal.svg', 'diamalaye-stacked.svg']:
    if not (ORIG / n).exists():
        (ORIG / n).write_text((BRAND / n).read_text())
for n in ['horizontal', 'stacked']:
    src = f'original/diamalaye-{n}.svg'
    build(src, f'diamalaye-{n}.svg', '#477D50')
    build(src, f'diamalaye-{n}-gold-rules.svg', '#C9A227')

# Shield-only mark (favicon, schema logo): same smoothing, original kept in brand/original/.
if not (ORIG / 'diamalaye-shield.svg').exists():
    (ORIG / 'diamalaye-shield.svg').write_text((BRAND / 'diamalaye-shield.svg').read_text())
(BRAND / 'diamalaye-shield.svg').write_text(smooth_shield((ORIG / 'diamalaye-shield.svg').read_text()))
import subprocess
for n, w in [('diamalaye-horizontal', 2400), ('diamalaye-horizontal-gold-rules', 2400), ('diamalaye-stacked', 1600),
             ('diamalaye-stacked-gold-rules', 1600), ('diamalaye-shield', 1024)]:
    subprocess.run(['rsvg-convert', '-w', str(w), '-o', str(BRAND / f'{n}.png'), str(BRAND / f'{n}.svg')], check=True)
print('wrote shield + PNGs')
