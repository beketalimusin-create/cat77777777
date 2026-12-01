"""Sculpted cat head (v3) on top of eyes_v2.py: the head is lit from a height map built like a real cat skull --
domed forehead, brow ridges, eye sockets, nose bridge, cheekbones, two whisker pads, a small chin and the crease
of the mouth -- so the face has form instead of a flat disc. Fur is short on the face and long on the cheeks,
flows out from the nose and fans out of the whisker pads; a proper nose leather with nostrils, a cat mouth that
runs under the pads, whiskers rooted in rows of follicle dots and eyebrow whiskers.
python head_v3.py OUTDIR agent_id [layer ...]   (same arguments as paint_cats.py)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import eyes_v2                      # patches CatShapes eyes + socket / iris / lids
import paint_cats as pc
from paint_cats import (BLACK, BLUE, GREY, SILVER, WHITE, SIAM, L_KEY, MID, W, H, blur, smoothstep, light_up,
                        fur_region, p_XX, p_YY)

EC = eyes_v2.CENTRES                # eye centres
NOSE_Y = 337                        # top edge of the nose leather
PAD_Y, PAD_DX = 377, 27             # whisker pad centres
CHIN_Y = 411

_prev_init = pc.CatShapes.__init__


def _init(self, p):
    _prev_init(self, p)
    xx, yy = p_XX(p), p_YY(p)
    # narrower muzzle: two whisker pads the width of a real cat's, a small chin under them
    self.muzzle = np.maximum.reduce([p.ellipse(MID - PAD_DX, PAD_Y, 35, 26), p.ellipse(MID + PAD_DX, PAD_Y, 35, 26),
                                     p.ellipse(MID, CHIN_Y, 30, 20)])
    self.lowface = blur(np.maximum(self.muzzle, self.head * smoothstep(372, 432, yy)
                                   * smoothstep(140, 60, np.abs(xx - MID))), 9)


pc.CatShapes.__init__ = _init


def G(xx, yy, cx, cy, rx, ry, rot=0.0):
    if rot:
        c, s = np.cos(np.deg2rad(rot)), np.sin(np.deg2rad(rot))
        dx, dy = xx - cx, yy - cy
        u, v = c * dx + s * dy, -s * dx + c * dy
    else:
        u, v = xx - cx, yy - cy
    return np.exp(-(u / rx) ** 2 - (v / ry) ** 2).astype(np.float32)


def skull(p, S):
    """height map of the face (0..~1.3) and its light from the desk lamp"""
    xx, yy = p_XX(p), p_YY(p)
    m = S.head
    hgt = 0.45 * blur(m, 20) + 0.35 * blur(m, 42) + 0.2 * blur(m, 84)
    for s in (-1, 1):
        ex, ey = EC[0 if s < 0 else 1]
        hgt += 0.05 * G(xx, yy, ex + s * 4, ey - 37, 46, 11, -s * 8)        # brow ridge, the outer end lower
        hgt -= 0.15 * G(xx, yy, ex + s * 2, ey + 4, 44, 31)                  # eye socket
        hgt -= 0.05 * G(xx, yy, ex - s * 36, ey + 12, 14, 16)                # deeper inner corner by the nose
        hgt += 0.07 * G(xx, yy, MID + s * 110, 326, 52, 40)                  # cheekbone
        hgt -= 0.03 * G(xx, yy, MID + s * 104, 236, 40, 36)                  # temple
        hgt += 0.13 * G(xx, yy, MID + s * PAD_DX, PAD_Y, 31, 23)             # whisker pad
        hgt -= 0.045 * G(xx, yy, MID + s * 17, PAD_Y + 18, 22, 5, s * 14)    # mouth crease under the pad
    hgt += 0.065 * G(xx, yy, MID, 300, 15, 46)                               # nose bridge
    hgt += 0.07 * G(xx, yy, MID, NOSE_Y + 12, 21, 13)                        # nose
    hgt += 0.075 * G(xx, yy, MID, CHIN_Y, 25, 15)                            # chin
    hgt -= 0.03 * G(xx, yy, MID, 236, 30, 26)                                # the dip of the forehead
    gy, gx = np.gradient(hgt)
    k = 130.0
    nx, ny, nz = -gx * k, -gy * k, np.ones_like(hgt)
    nn = np.sqrt(nx * nx + ny * ny + nz * nz)
    L = np.asarray(L_KEY, np.float32); L = L / np.linalg.norm(L)
    lam = (nx * L[0] + ny * L[1] + nz * L[2]) / nn
    lit = np.clip((lam + 0.3) / 1.3, 0, 1)
    ao = np.clip((blur(hgt, 14) - hgt) * 9.0, 0, 1)                          # crevices: sockets, crease, chin
    return hgt, (lit * (1 - 0.35 * ao)).astype(np.float32) * (m > 0.001), ao


def face_field(p):
    """fur flows out from the nose over the forehead and cheeks, and fans out of each whisker pad"""
    xx, yy = p_XX(p), p_YY(p)
    a = np.arctan2(yy - (NOSE_Y + 8), xx - MID)
    vx, vy = np.cos(a), np.sin(a)
    for s in (-1, 1):
        cx = MID + s * PAD_DX
        w = G(xx, yy, cx, PAD_Y, 30, 24) * 2.5
        b = np.arctan2(yy - PAD_Y, xx - cx)
        vx, vy = vx + w * np.cos(b), vy + w * np.sin(b)
    from core import noise2d
    t = np.deg2rad(10 * (noise2d(H, W, 60, 3, 7) - 0.5))
    return (np.arctan2(vy, vx) + t).astype(np.float32)


def fur_len(scale):
    """short on the nose and round the eyes, long on the cheeks and the crown"""
    def f(x, y):
        d = np.hypot((x - MID) * 0.9, y - 318)
        return scale * (0.5 + 0.5 * np.clip((d - 40) / 150, 0, 1))
    return f


def face_fur(p, region, field, ramp, lit, seed, dense=1.0):
    p.strokes(region, field, (ramp, np.clip(lit, 0, 1)), fur_len(30), (4, 9), dense, pressure=0.7, alpha=0.5,
              streak=0.5, taper=(0.7, 0.05), seed=seed)
    dk = (ramp[1], ramp[0]) if ramp[2] < '#80' else (ramp[2], ramp[1])
    p.fur(region * smoothstep(0.38, 0.12, lit), field, dk, fur_len(24), (1.2, 1.9), 0.5,
          alpha=0.45, seed=seed + 1)
    p.fur(region, field, (ramp[2], ramp[3]), fur_len(24), (1.0, 1.7), 0.7, alpha=0.5, seed=seed + 2)
    p.fur(region * smoothstep(0.55, 0.88, lit), field, (ramp[3], ramp[4]), fur_len(20), (0.9, 1.4), 0.55,
          alpha=0.55, seed=seed + 3)


def L_head(p, S):
    sp = pc.SPEC
    h = S.head
    hgt, lit, ao = skull(p, S)
    fld = face_field(p)
    low = S.lowface
    base = sp['base']
    coat = h * (1 - low * 0.98)
    # a solid underlayer, so the soft rims of the coat and the muzzle never break into holes in the alpha
    p.wash(blur(h, 1.0), (base, np.clip(lit, 0, 1) * 0.7 + 0.15), 1.0, grain=0.0, edge=0.0)
    p.wash(low, (sp.get('lowface', WHITE), np.clip(lit, 0, 1) * 0.6 + 0.35), 1.0, grain=0.0, edge=0.0)
    p.model(coat, base, lit=lit, lo=0.12, hi=0.9, grain=0.25, edge=0.6)
    pats = pc.head_patches(S)
    for m, ramp in pats:
        p.model(m * coat, ramp, lit=lit, lo=0.06, hi=0.9, grain=0.25, edge=0.6)
    pts = S.points_face if sp.get('points') else None
    if pts is not None:
        p.model(pts * coat, sp['points'], lit=lit, lo=0.06, hi=0.9, grain=0.25, edge=0.6)
    if sp.get('stripes'):
        p.model(S.stripes_head * coat, sp['stripes'], lit=lit, lo=0.08, hi=0.95, grain=0.25, edge=0.6)
    covered = np.zeros_like(h)
    for m, _ in pats:
        covered = np.maximum(covered, m)
    if pts is not None:
        covered = np.maximum(covered, pts)
    face_fur(p, coat * (1 - covered), fld, base, lit, 120)
    for k, (m, ramp) in enumerate(pats):
        face_fur(p, np.clip(blur(m, 6) * 1.3, 0, 1) * coat, fld, ramp, lit, 130 + 10 * k)
    if pts is not None:
        face_fur(p, np.clip(blur(pts, 8) * 1.2, 0, 1) * coat, fld, sp['points'], lit, 180)
    if sp.get('stripes'):
        face_fur(p, np.clip(blur(S.stripes_head, 3) * 1.4, 0, 1) * coat, fld, sp['stripes'], lit, 190, dense=0.8)

    # muzzle, chin and lower cheeks
    lowr = sp.get('lowface', WHITE)
    p.model(low, lowr, lit=np.clip(lit * 1.08 + 0.06, 0, 1), lo=0.3, hi=1.0, grain=0.2, edge=0.5)
    if pts is not None:
        p.model(pts * low, sp['points'], lit=lit, lo=0.2, hi=0.95, grain=0.2, edge=0.5)
    if sp.get('tux'):
        p.model(S.blaze, WHITE, lit=np.clip(lit + 0.1, 0, 1), lo=0.4, hi=1.0, grain=0.2, edge=0.5)
        face_fur(p, S.blaze, fld, WHITE, np.clip(lit + 0.15, 0, 1), 145)
    p.fur(low, fld, (lowr[3], lowr[4]), fur_len(18), (0.9, 1.3), 0.8, alpha=0.5, seed=150)

    # cheek ruff
    ruff_f = p.field(lambda x, y: np.where(x < MID, 152, 28) + 0 * y)
    rr = base if not sp.get('points') else SIAM
    p.fur(S.ruff * (1 - low * 0.7), ruff_f, (rr[2], rr[3], rr[4]), (18, 32), (1.2, 1.9), 0.7, tuft=(6, 12),
          alpha=0.55, seed=155)

    # form: crevices darken (sockets, inner corners, mouth crease, under the chin), ridges catch the lamp
    dark_coat = base is BLACK
    p.glaze(blur(ao, 2) * h, '#2a2026', 0.4 if not dark_coat else 0.3, 'multiply')
    ridge = np.clip((hgt - blur(hgt, 10)) * 14, 0, 1) * smoothstep(0.45, 0.8, lit)
    p.glaze(blur(ridge, 2) * h, '#fff1dc', 0.22 if not dark_coat else 0.3, 'screen')
    # shadow under the jaw where the head meets the neck
    xx, yy = p_XX(p), p_YY(p)
    p.glaze(h * smoothstep(418, 446, yy) * G(xx, yy, MID, 440, 90, 30), '#1e1619', 0.35, 'multiply')
    # a slightly paler rim of fur round each eye
    eyes_d = np.clip(blur(S.eyes, 5) * 2.2, 0, 1)
    ring = np.clip(blur(eyes_d, 4) - S.eyes, 0, 1) * h
    p.glaze(ring, lowr[3] if not dark_coat else '#6a5a52', 0.22, 'screen')

    # nose leather: rounded top, sides running down to a point, nostrils, the groove down the middle
    dark_nose = base in (BLACK, BLUE, GREY, SILVER) and not sp.get('tux')
    nose_col = ['#120a0a', '#2a1818', '#4a2e2c', '#6e4642', '#8e605a'] if dark_nose \
        else ['#4a1f24', '#8a4447', '#c8787a', '#eaa5a0', '#ffd3cb']
    npts = [(507, 341), (515, 337), (525, 336), (535, 337), (543, 341), (541, 348), (533, 356), (525, 362),
            (517, 356), (509, 348)]
    nose = p.poly([(x, y - 0.5) for x, y in npts], smooth=True)
    nl = np.clip(G(xx, yy, 516, 340, 16, 9) * 0.9 + 0.25 - G(xx, yy, MID, 360, 8, 5) * 0.3, 0, 1)
    p.model(blur(nose, 1.2), nose_col, lit=nl, lo=0.1, hi=0.95, grain=0.1, edge=0.2)
    nd = '#1a0c0d' if not dark_nose else '#050303'
    for s in (-1, 1):
        p.line([(MID + s * 6, 355), (MID + s * 11, 352), (MID + s * 15, 347)], 2.4, nd, 0.8, taper=(0.6, 0.2))
    p.line([(MID, 351), (MID, 362)], 1.4, nd, 0.5, taper=(0.5, 0.2))
    p.dab(518, 341, 3.2, '#fff4ec', 0.55, ry=2.0, rot=-10)
    # mouth: a short philtrum, then two curves that run under the whisker pads
    ml = '#4a2620' if lowr is not BLACK else '#0a0606'
    p.line([(MID, 362), (MID, 375)], 2.0, ml, 0.8, taper=(0.2, 0.2))
    for s in (-1, 1):
        p.line([(MID, 375), (MID + s * 8, 383), (MID + s * 18, 386), (MID + s * 28, 384), (MID + s * 35, 378)], 2.0,
               ml, 0.75, taper=(0.2, 0.7))
    p.glaze(blur(p.ellipse(MID, 392, 22, 6), 3) * h, '#3a2a2a', 0.15, 'multiply')      # lower lip shade
    # whisker follicles in rows on the pads
    dot = '#6d5a52' if lowr is not BLACK else '#2a2224'
    for s in (-1, 1):
        for row, (y, xs) in enumerate([(369, (16, 26, 36)), (377, (19, 30, 41)), (385, (24, 35))]):
            for dx in xs:
                p.dab(MID + s * dx, y + dx * 0.08, 1.2, dot, 0.45)
    p.fluff(S.ruff, (14, 26), n=500, width=(1.1, 1.7), out=0.85, field=ruff_f, alpha=0.5, seed=161)
    p.fluff(h, (9, 19), n=950, width=(1.0, 1.7), out=0.75, field=fld, alpha=0.5, seed=160)
    light_up(p, h, 50, teal=0.45)
    # whiskers from the pads: thin, curving down at the tips; eyebrow whiskers above each eye
    r = np.random.default_rng(170)
    for s in (-1, 1):
        col = '#f6efe6' if s < 0 else '#d9fffa'
        for k in range(5):
            x0, y0 = MID + s * (30 + k * 2), 370 + k * 4.5
            L = r.uniform(150, 205)
            a = np.deg2rad(-14 + k * 9)
            p.line([(x0, y0), (x0 + s * np.cos(a) * L * 0.5, y0 + np.sin(a) * L * 0.5),
                    (x0 + s * np.cos(a) * L, y0 + np.sin(a) * L + 16)], 1.35, col, 0.85, taper=(0.1, 0.92))
        ex, ey = EC[0 if s < 0 else 1]
        for k in range(3):
            x0, y0 = ex - s * 18 + s * k * 9, ey - 40 - k * 2
            L = r.uniform(42, 62)
            a = np.deg2rad(-58 + k * 14)
            p.line([(x0, y0), (x0 + s * np.cos(a) * L * 0.5, y0 + np.sin(a) * L * 0.5),
                    (x0 + s * np.cos(a) * L, y0 + np.sin(a) * L + 6)], 1.0, col, 0.7, taper=(0.1, 0.9))


pc.FN['head'] = L_head

if __name__ == '__main__':
    pc.main()
