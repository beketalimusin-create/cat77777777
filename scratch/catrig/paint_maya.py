"""Maya the producer cat, painted in code (claude-drawing PastelVignette) as separate transparent layers for a
game-style 2D rig. Each layer is painted twice with identical strokes: once in colour, once with every paint
forced to black. The black pass gives the exact coverage (alpha) including every stray hair; the colour pass is
un-premultiplied against the bare paper.
python paint_maya.py OUTDIR [layer ...]
"""
import os, sys, json, time
sys.path.insert(0, r'C:\Users\Админ\.claude\skills\claude-drawing\lib')
import numpy as np
from PIL import Image
from core import blur, smoothstep, noise2d, fbm1d
import pastelvignette as pv
from pastelvignette import PastelVignette

W, H = 1200, 900
MID = 525.0                      # cat's centre line

# ---------------------------------------------------------------- palette (dark -> light), night studio
CREAM = ['#22191b', '#574240', '#9a7f6d', '#d6bb99', '#f7e5c8']
ORANGE = ['#2a140e', '#66301a', '#b05d27', '#e08b45', '#ffc17f']
BLACK = ['#07070b', '#131118', '#272128', '#433735', '#665244']
WHITE = ['#2a2526', '#5f5654', '#aa9f96', '#e6dccd', '#fffaf0']
WOOD = ['#1b0f08', '#3e2414', '#6e4526', '#a06c40', '#d29a62']
METAL = ['#1a1206', '#4a3613', '#8c6a2b', '#d8b56a', '#fff0b8']
IRIS = ['#1f2a0c', '#4f6a1c', '#98aa34', '#e2cf55', '#fff3a6']
TEAL = '#3fe0cc'
LAMP = '#ffb468'
L_KEY = (-0.62, -0.55, 0.56)     # warm desk lamp, upper left
L_RIM = (0.95, -0.15, 0.25)      # monitor, right


def wavy(pts, amp, wl=8, seed=0, n=260):
    P = np.asarray(pts, np.float32)
    Q = np.vstack([P, P[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]
    s = np.linspace(0, d[-1], n, endpoint=False)
    R = np.stack([np.interp(s, d, Q[:, 0]), np.interp(s, d, Q[:, 1])], 1)
    Tg = np.roll(R, -1, 0) - np.roll(R, 1, 0); Tg /= np.linalg.norm(Tg, axis=1, keepdims=True) + 1e-6
    Nn = np.stack([Tg[:, 1], -Tg[:, 0]], 1)
    return R + Nn * (amp * fbm1d(n, n / wl, 3, seed))[:, None]


def mir(pts):
    return [(2 * MID - x, y) for x, y in pts]


def rim(p, mask, sigma=40):
    """a thin band along the edge that faces the monitor (right) / the lamp (left)"""
    r = p.shading(mask, L_RIM, sigma=sigma, wrap=0.0)
    l = p.shading(mask, (-0.95, -0.3, 0.2), sigma=sigma, wrap=0.0)
    band = smoothstep(0.97, 0.55, blur(mask, max(4.0, sigma * 0.22))) * mask
    return smoothstep(0.45, 0.85, r) * band, smoothstep(0.4, 0.85, l) * band * 0.8 + smoothstep(0.6, 0.95, l) * mask * 0.25


def light_up(p, mask, sigma=40, teal=0.5, warm=0.22):
    r, l = rim(p, mask, sigma)
    p.glaze(r, TEAL, teal * 0.72, 'screen')
    p.glaze(l, LAMP, warm, 'screen')


# ---------------------------------------------------------------- shapes (shared by all layers)
class Shapes:
    def __init__(self, p):
        self.p = p
        P = p.poly
        # widest at the cheekbones, then a soft taper to the chin: no separate cheek lobes
        self.head = P(wavy([(525, 150), (602, 158), (658, 198), (684, 256), (690, 318), (680, 366), (652, 406),
                            (604, 434), (525, 446), (446, 434), (398, 406), (370, 366), (360, 318), (366, 256),
                            (392, 198), (448, 158)], 4, 14, seed=1))
        self.headall = self.head
        yy = np.arange(H, dtype=np.float32)[:, None]
        xx = np.arange(W, dtype=np.float32)[None, :]
        # the cheek ruff: a band along the lower sides where the fur grows outward and down
        self.ruff = self.head * smoothstep(300, 350, yy) * smoothstep(60, 130, np.abs(xx - MID))
        earL = [(392, 262), (372, 186), (378, 122), (404, 82), (446, 112), (484, 150), (500, 182)]
        earLi = [(407, 232), (396, 180), (402, 138), (418, 112), (446, 140), (472, 168), (482, 188)]
        self.earL, self.earR = P(earL, smooth=True), P(mir(earL), smooth=True)
        self.earLi, self.earRi = P(earLi, smooth=True), P(mir(earLi), smooth=True)
        # calico patches on the head: orange crown on the left, black on the right
        self.hpL = p.ragged(P([(372, 290), (380, 210), (430, 160), (500, 152), (512, 200), (500, 250), (470, 268),
                               (430, 300), (390, 320)], smooth=True), 10, 30, seed=3) * self.headall
        self.hpR = p.ragged(P([(548, 152), (612, 160), (664, 205), (684, 282), (664, 318), (620, 300), (590, 262),
                               (560, 220)], smooth=True), 10, 30, seed=4) * self.headall
        self.hpL, self.hpR = blur(self.hpL, 5), blur(self.hpR, 5)
        self.muzzle = np.maximum.reduce([p.ellipse(492, 380, 50, 36), p.ellipse(558, 380, 50, 36),
                                         p.ellipse(525, 412, 46, 30)])
        # pale fur from the muzzle runs down into the lower cheeks and the chin
        self.lowface = blur(np.maximum(self.muzzle, self.head * smoothstep(370, 430, yy)
                                       * smoothstep(150, 70, np.abs(xx - MID))), 10)
        eyeL = [(418, 300), (434, 272), (464, 258), (496, 266), (512, 290), (498, 318), (466, 330), (434, 322)]
        self.eyeL_pts, self.eyeR_pts = eyeL, mir(eyeL)
        self.eyes = np.maximum(P(eyeL, smooth=True), P(mir(eyeL), smooth=True))
        self.body = P(wavy([(448, 404), (602, 404), (652, 446), (692, 526), (714, 624), (722, 720), (328, 720),
                            (336, 624), (358, 526), (398, 446)], 6, 12, seed=5))
        self.bib = P(wavy([(468, 404), (582, 404), (606, 470), (580, 560), (525, 610), (470, 560), (444, 470)], 5, 10,
                          seed=6))
        self.bpL = p.ragged(p.ellipse(372, 590, 72, 130, 8), 14, 40, seed=7) * self.body * (1 - self.bib)
        self.bpR = p.ragged(p.ellipse(668, 540, 64, 118, -6), 14, 40, seed=8) * self.body * (1 - self.bib)
        self.bpL, self.bpR = blur(self.bpL, 7), blur(self.bpR, 7)
        self.tail_path = [(682, 650), (748, 618), (790, 548), (784, 474), (752, 436)]
        self.tail = np.maximum(p.tube(self.tail_path, [62, 58, 52, 46, 40]), p.ellipse(752, 434, 22, 22))
        yy = np.arange(H, dtype=np.float32)[:, None]
        fade = smoothstep(470, 545, yy)                    # the arm grows out of the chest fur, no hard top
        self.armL = p.tube([(428, 470), (440, 585), (466, 680)], [92, 72, 60]) * fade
        self.armR = p.tube(mir([(428, 470), (440, 585), (466, 680)]), [92, 72, 60]) * fade
        self.pawL = p.ellipse(468, 690, 46, 27)
        self.pawR = p.ellipse(582, 690, 46, 27)


# ---------------------------------------------------------------- fur painting helpers
def fur_region(p, region, field, ramp, lit, seed, length=(16, 34), fine=(14, 28), dense=1.0):
    p.strokes(region, field, (ramp, np.clip(lit, 0, 1)), length, (5, 10), dense, pressure=0.72, alpha=0.55,
              streak=0.5, taper=(0.7, 0.05), seed=seed)
    p.fur(region * smoothstep(0.5, 0.15, lit), field, (ramp[1], ramp[0]), fine, (1.4, 2.1), 0.6, alpha=0.5,
          seed=seed + 1)
    p.fur(region, field, (ramp[2], ramp[3]), fine, (1.2, 1.9), 0.65, alpha=0.5, seed=seed + 2)
    p.fur(region * smoothstep(0.55, 0.88, lit), field, (ramp[3], ramp[4]), (fine[0] - 2, fine[1] - 4), (1.0, 1.6),
          0.5, alpha=0.55, seed=seed + 3)


# ---------------------------------------------------------------- layers
def L_tail(p, S):
    t = S.tail
    tf = p.contour(t, 10, fallback=-70)
    lit = p.model(t, CREAM, light=L_KEY, sigma=18, lo=0.05, hi=0.8, grain=0.25, edge=0.6)
    rings = np.zeros_like(t)
    for k, yy in enumerate((600, 520, 455)):
        rings = np.maximum(rings, p.ragged(p.ellipse(770 if k else 735, yy, 46, 22, 30), 6, 14, seed=20 + k))
    rings *= t
    p.model(rings, ORANGE, lit=lit, lo=0.05, hi=0.85, grain=0.25, edge=0.6)
    fur_region(p, t * (1 - rings), tf, CREAM, lit, 30)
    fur_region(p, rings, tf, ORANGE, lit, 40)
    p.fluff(t, (10, 20), n=520, width=(1.0, 1.6), out=0.6, field=tf, alpha=0.5, seed=45)
    light_up(p, t, 16, teal=0.55)


def L_body(p, S):
    b = S.body
    bf = p.blend(p.flow(90, 10, 140, seed=50), p.field(lambda x, y: 90 + np.clip((x - MID) / 200, -1, 1) * 25),
                 0.6)
    lit = p.model(b, CREAM, light=L_KEY, sigma=60, lo=0.04, hi=0.8, grain=0.25, edge=0.6)
    p.model(S.bpL, ORANGE, lit=lit, lo=0.05, hi=0.8, grain=0.25, edge=0.6)
    p.model(S.bpR, BLACK, lit=lit, lo=0.1, hi=0.9, grain=0.25, edge=0.6)
    p.model(S.bib, WHITE, lit=np.clip(lit + 0.15, 0, 1), lo=0.15, hi=0.92, grain=0.2, edge=0.6)
    base = b * (1 - S.bpL) * (1 - S.bpR) * (1 - S.bib)
    fur_region(p, base, bf, CREAM, lit, 60)
    fur_region(p, np.clip(blur(S.bpL, 8) * 1.3, 0, 1) * b, bf, ORANGE, lit, 70)
    fur_region(p, np.clip(blur(S.bpR, 8) * 1.3, 0, 1) * b, bf, BLACK, lit, 80)
    rf = p.field(lambda x, y: 90 + np.clip((x - MID) / 60, -1, 1) * 40)
    fur_region(p, S.bib, rf, WHITE, np.clip(lit + 0.15, 0, 1), 90, length=(18, 38), fine=(16, 30))
    # the head sits on the chest: a soft occlusion under the chin
    p.glaze(blur(p.ellipse(525, 430, 150, 46), 16) * b, '#2a2433', 0.55, 'multiply')
    p.fluff(b, (8, 18), n=800, width=(1.0, 1.7), out=0.55, field=bf, alpha=0.5, seed=95)
    light_up(p, b, 50, teal=0.55)


def L_ear(side):
    def f(p, S):
        e, ei = (S.earL, S.earLi) if side == 'L' else (S.earR, S.earRi)
        ramp = ORANGE if side == 'L' else BLACK
        lit = p.model(e, ramp, light=L_KEY, sigma=16, lo=0.08, hi=0.85, grain=0.25, edge=0.6)
        p.model(blur(ei, 2), ['#3a1a1e', '#7a3c40', '#c27a74', '#eaa79a', '#ffd2c4'], light=L_KEY, sigma=10,
                lo=0.15, hi=0.85, grain=0.2, edge=0.5)
        ef = p.flow(-90, 15, 40, seed=101)
        p.fur(e * (1 - ei), ef, (ramp[2], ramp[3]), (10, 18), (1.2, 1.8), 0.9, alpha=0.6, seed=102)
        cx = 440 if side == 'L' else 610
        p.strands(ei, lambda x, y: -90 + (x - cx) * 0.5, ('#e8dccb', '#fff6e6'), n=60, length=(14, 30),
                  width=(0.9, 1.3), clip=False, alpha=0.75, seed=103)
        p.fluff(e, (8, 14), n=220, width=(1.0, 1.4), out=0.7, field=ef, alpha=0.5, seed=104)
        light_up(p, e, 12, teal=0.6 if side == 'R' else 0.25, warm=0.3 if side == 'L' else 0.12)
    return f


def L_head(p, S):
    h = S.headall
    rad = p.radial(525, 372, turb=10, scale=60, seed=110)
    lit = p.model(h, CREAM, light=L_KEY, sigma=60, lo=0.3, hi=0.9, grain=0.25, edge=0.6)
    p.model(S.hpL, ORANGE, lit=lit, lo=0.06, hi=0.9, grain=0.25, edge=0.6)
    p.model(S.hpR, BLACK, lit=lit, lo=0.1, hi=0.95, grain=0.25, edge=0.6)
    p.model(S.lowface, WHITE, light=L_KEY, sigma=30, lo=0.42, hi=1.0, grain=0.2, edge=0.5)
    p.model(blur(S.muzzle, 4), WHITE, light=L_KEY, sigma=24, lo=0.5, hi=1.0, grain=0.2, edge=0.5)
    base = h * (1 - S.hpL) * (1 - S.hpR) * (1 - S.lowface)
    fur_region(p, base, rad, CREAM, lit, 120)
    fur_region(p, np.clip(blur(S.hpL, 6) * 1.3, 0, 1) * h * (1 - S.muzzle), rad, ORANGE, lit, 130)
    fur_region(p, np.clip(blur(S.hpR, 6) * 1.3, 0, 1) * h * (1 - S.muzzle), rad, BLACK, lit, 140)
    # tabby stripes on the orange crown, darker tufts
    for (sx, sy, a) in [(470, 182, 100), (492, 176, 92), (448, 196, 116), (412, 262, 160), (408, 286, 168)]:
        p.fur(p.ellipse(sx, sy, 7, 24, a), a, ORANGE[1], (16, 26), (1.7, 2.3), 1.6, tuft=(4, 8), alpha=0.65,
              seed=int(sx + sy))
    p.fur(S.lowface, rad, (WHITE[2], WHITE[3], WHITE[4]), (8, 18), (1.0, 1.5), 0.85, alpha=0.6, seed=150)
    # cheek ruff: soft tufts that grow outward and a little down, light on the lamp side, cool on the screen side
    ruff_f = p.field(lambda x, y: np.where(x < MID, 180 - 28, 28) + 0 * y)
    p.fur(S.ruff * (1 - S.lowface * 0.7), ruff_f, (CREAM[2], CREAM[3], CREAM[4]), (18, 32), (1.2, 1.9), 0.7,
          tuft=(6, 12), alpha=0.55, seed=155)
    # sockets darken a little around the eyes; a soft shadow under the brows
    p.glaze(blur(S.eyes, 10) * h, '#3a2d33', 0.45, 'multiply')
    # nose, mouth, whisker pads
    nose = p.poly([(503, 340), (547, 340), (538, 356), (525, 366), (512, 356)], smooth=True)
    p.model(blur(nose, 1.5), ['#3d1b1f', '#7d3b3e', '#c06f6c', '#e79b92', '#ffcfc4'], light=L_KEY, sigma=8,
            lo=0.2, hi=0.95, grain=0.1, edge=0.2)
    p.dab(515, 345, 4, '#fff4ec', 0.6)
    p.line([(525, 366), (525, 382)], 2.6, '#4a2620', 0.8)
    p.line([(525, 382), (512, 394), (498, 390)], 2.6, '#4a2620', 0.7, taper=(0.3, 0.5))
    p.line([(525, 382), (538, 394), (552, 390)], 2.6, '#4a2620', 0.7, taper=(0.3, 0.5))
    for (x, y) in [(478, 372), (488, 384), (472, 388), (572, 372), (562, 384), (578, 388)]:
        p.dab(x, y, 2.0, '#6d5a52', 0.7)
    p.blush(490, 392, 30, 18, '#d98a86', 0.25)
    p.blush(560, 392, 30, 18, '#d98a86', 0.25)
    # cheek ruff and silhouette fluff
    p.fluff(S.ruff, (14, 26), n=500, width=(1.1, 1.7), out=0.85, field=ruff_f, alpha=0.5, seed=161)
    p.fluff(h, (8, 18), n=900, width=(1.1, 1.8), out=0.75, field=rad, alpha=0.5, seed=160)
    light_up(p, h, 50, teal=0.6)
    # whiskers last, over the fluff
    r = np.random.default_rng(170)
    for sgn, x0 in ((-1, 488), (1, 562)):
        for k in range(4):
            y0 = 378 + k * 7
            L = r.uniform(150, 205)
            ang = np.deg2rad((180 if sgn < 0 else 0) + sgn * (10 - k * 9))
            pts = [(x0, y0), (x0 + np.cos(ang) * L * 0.5, y0 + np.sin(ang) * L * 0.5 + 3),
                   (x0 + np.cos(ang) * L, y0 + np.sin(ang) * L + 14)]
            p.line(pts, 1.8, '#f6efe6' if sgn < 0 else '#d9fffa', 0.85, taper=(0.1, 0.9))


def L_socket(p, S):
    for pts in (S.eyeL_pts, S.eyeR_pts):
        m = p.poly(pts, smooth=True)
        p.wash(m, '#0d0b08', 1.0, grain=0.1, edge=0.1)
        p.line(pts + pts[:1], 5.5, '#120c09', 0.95, taper=(0.0, 0.0))


def L_iris(p, S):
    for cx in (466, 584):
        cy = 296
        m = p.ellipse(cx, cy, 40, 40)
        lit = np.clip(1 - np.hypot(p.XX - cx + 6, p.YY - cy + 6) / 46, 0, 1) if hasattr(p, 'XX') else None
        if lit is None:
            yy, xx = np.mgrid[0:H, 0:W]
            lit = np.clip(1 - np.hypot(xx - cx + 6, yy - cy + 6) / 46, 0, 1).astype(np.float32)
        p.model(m, IRIS, lit=lit, lo=0.1, hi=1.0, grain=0.15, edge=0.3)
        p.strands(m, p.radial(cx, cy, turb=2, scale=40, seed=cx), (IRIS[1], IRIS[3], IRIS[4]), n=160,
                  length=(10, 26), width=(0.8, 1.2), alpha=0.5, clip=True, seed=cx + 1)
        p.wash(blur(p.ellipse(cx, cy, 13, 31), 1.2), '#050403', 1.0, grain=0.05, edge=0.1)
        p.glaze(blur(m, 3) * (1 - p.ellipse(cx, cy, 34, 34)), '#2a3a10', 0.6, 'multiply')
        p.dab(cx - 13, cy - 14, 8, '#ffffff', 0.95, soft=0.25)
        p.dab(cx + 12, cy + 15, 3.5, '#e8fff8', 0.7)


def L_lids(p, S):
    # only the closed-eye line; the lid fur itself is cut from the head layer (same fur, same light)
    for pts in (S.eyeL_pts, S.eyeR_pts):
        x0, x1 = pts[0][0], pts[4][0]
        lo, hi = min(x0, x1), max(x0, x1)
        mid = (lo + hi) / 2
        p.line([(lo + 4, 298), (mid, 314), (hi - 4, 300)], 4.0, '#120c09', 0.95, taper=(0.3, 0.3))


def L_glasses(p, S):
    rings = []
    for cx in (462, 588):
        m = np.clip(p.ellipse(cx, 296, 62, 50) - p.ellipse(cx, 296, 53, 41), 0, 1)
        rings.append(m)
    bridge = p.tube([(516, 290), (525, 280), (534, 290)], [9, 10, 9])
    temples = np.maximum(p.tube([(402, 290), (380, 282)], [9, 7]), p.tube([(648, 290), (670, 282)], [9, 7]))
    frame = np.clip(rings[0] + rings[1] + bridge + temples, 0, 1)
    p.model(blur(frame, 0.8), ['#120804', '#3a1a08', '#6e3612', '#a8601e', '#e2a050'], light=L_KEY, sigma=6,
            lo=0.05, hi=0.7, grain=0.2, edge=0.2)
    r = np.random.default_rng(200)                       # tortoiseshell flecks, only on the frame
    amber = np.zeros((H, W), np.float32); dark = np.zeros((H, W), np.float32)
    for _ in range(140):
        x, y = r.uniform(395, 670), r.uniform(240, 352)
        e = p.ellipse(x, y, r.uniform(2, 6), r.uniform(1.5, 4), r.uniform(0, 180))
        if r.random() < 0.6: amber = np.maximum(amber, e)
        else: dark = np.maximum(dark, e)
    p.wash(blur(amber, 1.2) * frame, '#d08a34', 0.8, grain=0.2, edge=0.2)
    p.wash(blur(dark, 1.0) * frame, '#160803', 0.8, grain=0.2, edge=0.2)
    for cx in (462, 588):                                # lenses: a faint tint, a sharp reflection streak
        lens = p.ellipse(cx, 296, 54, 42)
        p.glaze(lens, '#bfeee8', 0.07, 'normal')
        p.line([(cx - 34, 278), (cx - 10, 262)], 5, '#ffffff', 0.45, taper=(0.4, 0.4), clip=lens)
        p.line([(cx + 18, 322), (cx + 34, 308)], 3, '#d8fffa', 0.35, taper=(0.4, 0.4), clip=lens)
    light_up(p, frame, 6, teal=0.5, warm=0.3)


def L_desk(p, S):
    top = p.poly([(58, 650), (1142, 650), (1192, 800), (8, 800)])
    front = p.poly([(8, 800), (1192, 800), (1192, 862), (8, 862)])
    pool = np.clip(1 - np.hypot((p_XX(p) - 300) / 520, (p_YY(p) - 700) / 170), 0, 1)
    p.model(top, WOOD, lit=np.clip(0.25 + 0.75 * pool, 0, 1), lo=0.05, hi=0.95, grain=0.3, edge=0.3)
    p.strokes(top, 0, (WOOD, np.clip(0.2 + 0.75 * pool, 0, 1)), (120, 300), (3, 7), 1.2, pressure=0.7, alpha=0.45,
              streak=0.6, seed=300)
    p.model(front, WOOD, lit=np.full((H, W), 0.12, np.float32), lo=0.0, hi=0.5, grain=0.3, edge=0.2)
    p.line([(8, 800), (1192, 800)], 3, '#c48b55', 0.8, taper=(0, 0))
    p.glaze(p.poly([(58, 650), (1142, 650), (1142, 664), (58, 664)]), '#000000', 0.45, 'multiply')
    p.glaze(top * np.clip(1 - np.hypot((p_XX(p) - 930) / 330, (p_YY(p) - 690) / 110), 0, 1), TEAL, 0.25, 'screen')
    # keyboard
    kb = p.poly([(372, 666), (684, 666), (706, 730), (350, 730)])
    p.model(kb, ['#06070a', '#14171e', '#262b35', '#3a4150', '#566072'], light=L_KEY, sigma=10, lo=0.1, hi=0.6,
            grain=0.15, edge=0.2)
    rows, cols = 4, 14
    for rr in range(rows):
        t0, t1 = (rr + 0.12) / rows, (rr + 0.86) / rows
        y0, y1 = 668 + t0 * 60, 668 + t1 * 60
        for cc in range(cols):
            u0, u1 = (cc + 0.1) / cols, (cc + 0.88) / cols
            xl0, xr0 = 374 - 22 * t0, 682 + 22 * t0
            xl1, xr1 = 374 - 22 * t1, 682 + 22 * t1
            key = p.poly([(xl0 + (xr0 - xl0) * u0, y0), (xl0 + (xr0 - xl0) * u1, y0),
                          (xl1 + (xr1 - xl1) * u1, y1), (xl1 + (xr1 - xl1) * u0, y1)])
            accent = (rr == 0 and cc == 13) or (rr == 2 and cc == 0)
            ramp = ['#3a1a12', '#7a3422', '#c8603e', '#ec8a62', '#ffb894'] if accent else \
                ['#2e2c2a', '#6a655d', '#b2aa9c', '#ddd5c6', '#f6efe2']
            p.model(blur(key, 0.7), ramp, light=L_KEY, sigma=3, lo=0.25, hi=0.95, grain=0.15, edge=0.2)
    # mug
    mug = p.poly([(858, 662), (952, 662), (946, 728), (864, 728)])
    p.model(mug, ['#2a2a30', '#5c5e66', '#a9a7a4', '#e2dccf', '#fff8ea'], light=L_KEY, sigma=26, lo=0.1, hi=0.95,
            grain=0.2, edge=0.3)
    p.line([(950, 676), (984, 684), (980, 712), (946, 712)], 9, '#c9c2b6', 0.95, taper=(0, 0))
    p.wash(p.ellipse(905, 664, 46, 10), '#e9e1d2', 1.0, grain=0.1, edge=0.2)
    p.wash(p.ellipse(905, 665, 39, 7), '#2e1a10', 1.0, grain=0.1, edge=0.2)
    p.glaze(blur(p.ellipse(905, 734, 60, 10), 6), '#000000', 0.5, 'normal')
    # clipboard with a storyboard
    p.wash(p.poly([(150, 712), (330, 712), (312, 792), (128, 792)]), '#5a3a20', 1.0, grain=0.3, edge=0.2)
    paper = p.poly([(160, 718), (322, 718), (306, 786), (140, 786)])
    p.model(paper, ['#4a463e', '#8e877a', '#cfc6b4', '#eee6d4', '#fffaee'], light=L_KEY, sigma=30, lo=0.4, hi=1.0,
            grain=0.3, edge=0.2)
    for k in range(3):
        x = 170 + k * 48
        p.line([(x, 728), (x + 40, 728), (x + 36, 752), (x - 4, 752), (x, 728)], 1.6, '#5e574c', 0.8, taper=(0, 0))
        p.line([(x + 6, 746), (x + 16, 736), (x + 26, 744), (x + 32, 738)], 1.4, '#7b7262', 0.7)
        p.line([(x - 4, 764), (x + 34, 764)], 1.2, '#8e8576', 0.7)
    p.wash(p.poly([(212, 706), (262, 706), (260, 718), (214, 718)]), '#c9a35a', 1.0, grain=0.1, edge=0.2)


def L_paw(side):
    def f(p, S):
        arm, paw = (S.armL, S.pawL) if side == 'L' else (S.armR, S.pawR)
        af = p.flow(92 if side == 'L' else 88, 6, 60, seed=400)
        lit = p.model(arm, WHITE, light=L_KEY, sigma=26, lo=0.1, hi=0.8, grain=0.25, edge=0.6)
        top = arm * smoothstep(560, 500, p_YY(p))          # upper arm in the shade of the chest
        p.glaze(blur(top, 10), '#2a2433', 0.45, 'multiply')
        fur_region(p, arm, af, WHITE, lit, 410)
        p.model(blur(paw, 1.5), WHITE, light=L_KEY, sigma=16, lo=0.3, hi=1.0, grain=0.2, edge=0.4)
        p.fur(paw, 90, (WHITE[3], WHITE[4]), (8, 14), (1.0, 1.5), 1.0, alpha=0.6, seed=420)
        cx = 468 if side == 'L' else 582
        for dx in (-22, -7, 8, 23):
            p.line([(cx + dx, 678), (cx + dx + 1, 700)], 1.8, '#7d7168', 0.55, taper=(0.4, 0.4))
        p.fluff(np.clip(arm + paw, 0, 1), (8, 16), n=420, width=(1.0, 1.5), out=0.6, field=af, alpha=0.5,
                seed=430)
        p.glaze(blur(p.ellipse(cx, 716, 54, 9), 5), '#000000', 0.45, 'normal')
        light_up(p, np.clip(arm + paw, 0, 1), 20, teal=0.4 if side == 'R' else 0.2)
    return f


def L_steam(p, S):
    r = np.random.default_rng(500)
    for k in range(3):
        x = 892 + k * 14
        pts = [(x, 650)]
        for j in range(1, 7):
            pts.append((x + 10 * np.sin(j * 1.3 + k), 650 - j * 16))
        p.line(pts, 7 - k, '#eef3f8', 0.32, taper=(0.3, 0.7), dry=0.3)


def p_XX(p):
    if not hasattr(p, '_xx'):
        p._yy, p._xx = [a.astype(np.float32) for a in np.mgrid[0:H, 0:W]]
    return p._xx


def p_YY(p):
    p_XX(p)
    return p._yy


def background(p):
    """opaque: wall, bokeh, chair, lamp, monitor"""
    xx, yy = p_XX(p), p_YY(p)
    wallv = np.clip(0.55 - 0.45 * np.hypot((xx - 360) / 900, (yy - 300) / 700), 0, 1)
    full = np.ones((H, W), np.float32)
    p.model(full, ['#05060b', '#0b0f1c', '#151c33', '#243050', '#36466c'], lit=wallv, lo=0.0, hi=0.9, grain=0.3,
            edge=0.0)
    p.strokes(full, p.flow(-35, 12, 300, seed=600), (['#070a14', '#0e1428', '#1a2340', '#28365a'], wallv),
              (60, 160), (14, 30), 0.7, pressure=0.6, alpha=0.35, streak=0.4, seed=601)
    r = np.random.default_rng(602)
    for _ in range(26):
        x, y = r.uniform(20, 1180), r.uniform(20, 380)
        p.dab(x, y, r.uniform(4, 13), ['#ffcf8a', '#7fe8d8', '#9db4ff'][r.integers(3)], r.uniform(0.08, 0.25),
              soft=0.9)
    lamp_halo = np.clip(1 - np.hypot((xx - 320) / 430, (yy - 360) / 380), 0, 1) ** 1.6
    p.glaze(lamp_halo, LAMP, 0.55, 'screen')
    scr_halo = np.clip(1 - np.hypot((xx - 930) / 420, (yy - 470) / 360), 0, 1) ** 1.6
    p.glaze(scr_halo, TEAL, 0.32, 'screen')
    # chair back
    chair = p.poly([(372, 470), (390, 410), (660, 410), (678, 470), (690, 652), (360, 652)], smooth=True)
    p.model(chair, ['#07080c', '#12141c', '#232633', '#383d50', '#4c5268'], light=L_KEY, sigma=60, lo=0.05,
            hi=0.7, grain=0.3, edge=0.3)
    p.lines([[(400, 452), (525, 438), (650, 452)]], '#4a5068', 1.6, 0.6, 0.6, seed=603)
    # lamp
    p.glaze(blur(p.ellipse(215, 672, 80, 14), 8), '#000000', 0.5, 'normal')
    base = p.ellipse(215, 664, 62, 16)
    p.model(base, METAL, light=L_KEY, sigma=12, lo=0.1, hi=0.95, grain=0.15, edge=0.2)
    arm1 = p.tube([(210, 660), (178, 500)], [12, 10])
    arm2 = p.tube([(178, 500), (290, 352)], [10, 9])
    p.model(np.clip(arm1 + arm2, 0, 1), METAL, light=L_KEY, sigma=5, lo=0.1, hi=0.95, grain=0.15, edge=0.2)
    for (x, y) in [(178, 500), (290, 352)]:
        p.model(p.ellipse(x, y, 11, 11), METAL, light=L_KEY, sigma=4, lo=0.05, hi=0.9, grain=0.1, edge=0.2)
    shade = p.poly([(262, 326), (300, 292), (360, 296), (392, 330), (420, 384), (330, 400), (258, 372)],
                   smooth=True)
    p.model(shade, METAL, light=L_KEY, sigma=26, lo=0.05, hi=0.85, grain=0.2, edge=0.3)
    bulb = p.ellipse(338, 392, 72, 15)
    p.wash(bulb, '#fff1cf', 1.0, grain=0.05, edge=0.2)
    p.dab(338, 393, 40, '#ffffff', 0.9, ry=8)
    # monitor
    p.glaze(blur(p.ellipse(930, 652, 90, 10), 6), '#000000', 0.5, 'normal')
    stand = p.poly([(912, 612), (948, 612), (958, 650), (902, 650)])
    p.model(stand, ['#05060a', '#0f1218', '#1e232c', '#2e3542', '#424b5c'], light=L_KEY, sigma=8, lo=0.1, hi=0.7,
            grain=0.15, edge=0.2)
    bez = p.poly([(784, 388), (1080, 360), (1080, 622), (784, 608)])
    p.model(bez, ['#020305', '#07090d', '#11151c', '#1d232d', '#2c3542'], light=L_KEY, sigma=20, lo=0.05, hi=0.6,
            grain=0.15, edge=0.2)
    scr = p.poly([(798, 402), (1066, 377), (1066, 608), (798, 594)])
    p.model(scr, ['#04161b', '#07252d', '#0d3a44', '#165563', '#227184'], lit=np.clip(0.35 + 0.4 * scr_halo, 0, 1),
            lo=0.0, hi=0.8, grain=0.15, edge=0.1)
    # timeline UI painted on the screen
    bars = [(812, 520, 70, '#e07a5f'), (888, 520, 86, '#f2cc8f'), (822, 540, 100, '#81b29a'),
            (928, 540, 56, '#7fb3e8'), (812, 560, 46, '#c58ad6'), (864, 560, 118, '#81b29a'),
            (842, 580, 76, '#3fd6c2')]
    for x, y, w, c in bars:
        p.wash(p.poly([(x, y), (x + w, y - 3), (x + w, y + 11), (x, y + 13)]), c, 0.85, grain=0.15, edge=0.2)
    p.wash(p.poly([(816, 418), (930, 408), (930, 498), (816, 504)]), '#2a6a74', 0.9, grain=0.2, edge=0.2)
    p.wash(p.poly([(826, 494), (856, 462), (876, 480), (896, 454), (922, 494)]), '#47b39b', 0.8, grain=0.2,
           edge=0.2)
    p.wash(p.poly([(944, 404), (1050, 395), (1050, 492), (944, 497)]), '#123d47', 0.9, grain=0.2, edge=0.2)
    p.glaze(p.poly([(798, 402), (900, 393), (798, 500)]), '#ffffff', 0.05, 'screen')


LAYERS = {
    'tail': L_tail, 'body': L_body, 'earL': L_ear('L'), 'earR': L_ear('R'), 'head': L_head,
    'socket': L_socket, 'iris': L_iris, 'lids': L_lids, 'glasses': L_glasses, 'desk': L_desk,
    'pawL': L_paw('L'), 'pawR': L_paw('R'), 'steam': L_steam,
}


def run(fn, black):
    p = PastelVignette(W, H, seed=11, keep_stages=False)
    p.paper('#ffffff', tooth=1.0)
    blank = p.C.copy()
    S = Shapes(p)
    orig = pv.hexc
    if black:
        pv.hexc = lambda c: np.zeros(3, np.float32)
    try:
        fn(p, S)
    finally:
        pv.hexc = orig
    return np.clip(p.C, 0, 1), blank


def layer(fn):
    Rc, Pb = run(fn, False)
    Rb, _ = run(fn, True)
    a = np.clip(1 - Rb.mean(-1) / np.maximum(Pb.mean(-1), 1e-3), 0, 1)
    a = np.where(a < 0.015, 0, a)
    C = (Rc - (1 - a[..., None]) * Pb) / np.maximum(a[..., None], 1e-3)
    C = np.clip(C, 0, 1)
    return np.dstack([C, a])


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    want = sys.argv[2:] or ['bg', 'eyemask', 'glow'] + list(LAYERS)
    for name in want:
        t = time.time()
        if name == 'bg':
            p = PastelVignette(W, H, seed=11, keep_stages=False)
            p.paper('#ffffff')
            background(p)
            Image.fromarray((np.clip(p.C, 0, 1) * 255).astype(np.uint8)).save(os.path.join(out, 'bg.png'))
        elif name == 'eyemask':
            p = PastelVignette(W, H, seed=11, keep_stages=False)
            p._need() if hasattr(p, '_need') else None
            p.paper('#ffffff')
            S = Shapes(p)
            m = blur(S.eyes, 0.8)
            img = np.dstack([np.ones((H, W, 3), np.float32), m])
            Image.fromarray((img * 255).astype(np.uint8), 'RGBA').save(os.path.join(out, 'eyemask.png'))
        elif name == 'glow':
            yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
            g = np.clip(1 - np.hypot((xx - 900) / 380, (yy - 470) / 330), 0, 1) ** 2
            col = np.array([0.25, 0.88, 0.8], np.float32)
            img = np.dstack([np.broadcast_to(col, (H, W, 3)), g * 0.55])
            Image.fromarray((img * 255).astype(np.uint8), 'RGBA').save(os.path.join(out, 'glow.png'))
        else:
            img = layer(LAYERS[name])
            Image.fromarray((img * 255).astype(np.uint8), 'RGBA').save(os.path.join(out, name + '.png'))
        print(f'{name:8s} {time.time() - t:5.1f}s', flush=True)


if __name__ == '__main__':
    main()
