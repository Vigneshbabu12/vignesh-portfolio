"""Builds journey/img/signs.webp + signs.json: three small trees, each with a board hanging from a branch,
   and a company logo painted on the board. Run from journey/:  python3 src/build_signs.py
   src/signs.png      the generated painting (transparent background, three trees in a row)
   src/logos/*.png    the logos on white, 1200px wide (rasterised from assets/logos)"""
import numpy as np, json, cv2
from PIL import Image

SCALE = 1.38                     # the painting is small; the boards need room for a readable logo
ORDER = [('zoho', False), ('openweaver', True), ('fidisys', False)]   # (logo, mirror the tree so its board faces the path)

def bleed(img, it=8):            # spread colour under the transparent edge so filtering never pulls in black
    A = np.asarray(img).astype(np.float32); rgb = A[..., :3].copy(); al = (A[..., 3] / 255).copy()
    for _ in range(it):
        w = cv2.blur(al, (5, 5)); bl = np.dstack([cv2.blur(rgb[..., c] * al, (5, 5)) for c in range(3)])
        fill = np.where(w[..., None] > 1e-4, bl / np.maximum(w[..., None], 1e-4), rgb)
        rgb = np.where(al[..., None] > 0.02, rgb, fill); al = np.maximum(al, (w > 1e-4) * 0.021)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), A[..., 3]]).astype(np.uint8), 'RGBA')

src = Image.open('src/signs.png').convert('RGBA')
a = (np.asarray(src)[..., 3] > 40).astype(np.uint8)
col = a.sum(0); xs = np.where(col > 0)[0]
cuts = [xs[0]] + [int((xs[i] + xs[i + 1]) / 2) for i in range(len(xs) - 1) if xs[i + 1] - xs[i] > 30] + [xs[-1] + 1]
assert len(cuts) == 4, cuts
sprites = []
for i, (logo, mirror) in enumerate(ORDER):
    seg = src.crop((cuts[i], 0, cuts[i + 1], src.height)); seg = seg.crop(seg.getbbox())
    if mirror: seg = seg.transpose(Image.FLIP_LEFT_RIGHT)
    seg = seg.resize((round(seg.width * SCALE), round(seg.height * SCALE)), Image.LANCZOS)
    P = np.asarray(seg).astype(np.float32)
    # the board face: the largest pale cream patch
    cream = ((P[..., 0] > 205) & (P[..., 1] > 190) & (P[..., 2] > 150) & (P[..., 0] - P[..., 2] < 80) & (P[..., 3] > 200)).astype(np.uint8)
    cream = cv2.morphologyEx(cream, cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats(cream, 8); big = 1 + int(np.argmax(stats[1:, 4]))
    bx, by, bw, bh = [int(v) for v in stats[big][:4]]
    L = Image.open(f'src/logos/{logo}.png').convert('RGB')
    L = L.crop(Image.eval(L.convert('L'), lambda v: 255 - v).getbbox())
    k = min(bw * .78 / L.width, bh * .6 / L.height)
    L = L.resize((max(1, round(L.width * k)), max(1, round(L.height * k))), Image.LANCZOS)
    lx, ly = bx + (bw - L.width) // 2, by + (bh - L.height) // 2
    ink = np.asarray(L).astype(np.float32) / 255
    ink = 1 - (1 - ink) * .93                                      # a little of the plank shows through, like paint on wood
    P[ly:ly + L.height, lx:lx + L.width, :3] *= ink                # multiply: white leaves the board untouched
    sprites.append((logo, Image.fromarray(np.clip(P, 0, 255).astype(np.uint8), 'RGBA'), (bx, by, bw, bh)))
    print(logo, 'sprite', seg.size, 'board', (bx, by, bw, bh), 'logo', L.size)

W = H = 2048; x = 4; atlas = Image.new('RGBA', (W, H), (0, 0, 0, 0)); meta = {}
for name, s, b in sprites:
    assert x + s.width + 4 <= W and s.height + 8 <= H, (name, x, s.size)
    atlas.paste(s, (x, 4))
    meta[name] = {'u0': x / W, 'v0': 4 / H, 'u1': (x + s.width) / W, 'v1': (4 + s.height) / H, 'ar': s.width / s.height,
                  'board': [b[0] / s.width, b[1] / s.height, (b[0] + b[2]) / s.width, (b[1] + b[3]) / s.height]}
    x += s.width + 4
# gate numbers, carved into each gateway's lintel: a recessed dark letter with a lit lower edge
from PIL import ImageFont, ImageDraw
import os
def carved(text, w=448, h=128, cap=84, squeeze=.8, S=3):
    """Tall inscription capitals (Optima Bold, narrowed), cut deep: a dark recess with a lit lower edge."""
    FONT = '/System/Library/Fonts/Optima.ttc' if os.path.exists('/System/Library/Fonts/Optima.ttc') else '/System/Library/Fonts/Supplemental/Optima.ttc'
    f = ImageFont.truetype(FONT, 100, index=1); bb = f.getbbox('E'); size = round(100 * cap * S / (bb[3] - bb[1])); f = ImageFont.truetype(FONT, size, index=1)
    track = size * .06; widths = [f.getlength(c) for c in text]; tw = sum(widths) + track * (len(text) - 1)
    cw_ = round(w * S / squeeze)                                    # draw wide, then narrow it: taller-looking letters
    m = Image.new('L', (cw_, h * S), 0); d = ImageDraw.Draw(m); bb = f.getbbox('E'); x = (cw_ - tw) / 2; y = (h * S - (bb[3] - bb[1])) / 2 - bb[1]
    for c, cw in zip(text, widths): d.text((x, y), c, font=f, fill=255); x += cw + track
    M = np.asarray(m.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
    Ms = np.roll(np.roll(M, 3, 0), 3, 1)                            # the same letter, 3px down and right
    rng = np.random.RandomState(len(text) + ord(text[-1])); n = cv2.resize(rng.rand(5, 20).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
    worn = .86 + .14 * np.clip(n, 0, 1)                             # weathered a little unevenly, like the stone around it
    dark = np.clip(.9 * M + .1 * np.clip(M - Ms, 0, 1), 0, 1) * worn
    lit = np.clip(Ms - M, 0, 1) * .62 * worn
    a = np.clip(dark + lit, 0, 1); rgb = (np.array([20, 27, 27])[None, None] * dark[..., None] + np.array([255, 244, 214])[None, None] * lit[..., None]) / np.maximum(a[..., None], 1e-4)
    out = np.dstack([rgb, a * 255]); out = cv2.GaussianBlur(out, (0, 0), .45)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
gx, gy = 4, max(s.height for _, s, _ in sprites) + 12
for i in range(5):
    g = carved(f'GATE 0{i + 1}')
    if gx + g.width + 4 > W: gx = 4; gy += g.height + 4
    atlas.paste(g, (gx, gy))
    meta[f'gate{i + 1}'] = {'u0': gx / W, 'v0': gy / H, 'u1': (gx + g.width) / W, 'v1': (gy + g.height) / H, 'ar': g.width / g.height}
    gx += g.width + 4
bleed(atlas).save('img/signs.webp', quality=92, alpha_quality=95, method=6, exact=True)
json.dump(meta, open('img/signs.json', 'w'), indent=1)
print('built signs', list(meta))

# ── for the case-study pages: the stone gateway on its own, and each carved label as a small image ──
am = json.load(open('img/atlas.json'))['portal']; A = Image.open('img/atlas.webp').convert('RGBA')
A.crop((round(am['u0'] * A.width), round(am['v0'] * A.height), round(am['u1'] * A.width), round(am['v1'] * A.height))).save('img/portal.webp', quality=90, alpha_quality=95, method=6, exact=True)
for i in range(1, 6): carved('GATE %02d' % i).save('img/gate-%02d.webp' % i, quality=92, alpha_quality=95, method=6, exact=True)
print('built portal.webp and gate-01…05.webp')
