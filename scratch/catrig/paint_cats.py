"""The whole cat team, painted in code as rig layers (claude-drawing PastelVignette).
Same rig geometry for every cat (shared pivots); coat, eyes, accessory, desk props and screen differ per agent.
python paint_cats.py OUTDIR agent_id [layer ...]      (OUTDIR/agent_id/*.png)
"""
import os, sys, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from paint_maya import (W, H, MID, CREAM, ORANGE, BLACK, WHITE, WOOD, METAL, IRIS, TEAL, LAMP, L_KEY, wavy, mir,
                        light_up, fur_region, Shapes, p_XX, p_YY, pv, PastelVignette, blur, smoothstep)

# ---------------------------------------------------------------- ramps (dark -> light)
GREY = ['#111318', '#2c3039', '#5c6271', '#9198a6', '#cbd0db']
GREY_S = ['#060709', '#13151a', '#24272e', '#383c45', '#50555f']
SILVER = ['#15171c', '#3b3f49', '#7c828f', '#c0c5d0', '#f0f2f7']
BROWN = ['#1b110a', '#3f2817', '#6f4b2d', '#a67b51', '#d8ae80']
BROWN_S = ['#080503', '#170d07', '#2b1a0f', '#45301b', '#644529']
GINGER_S = ['#1d0a04', '#451b0a', '#773312', '#a14d1c', '#c46a2c']
BLUE = ['#0f121a', '#272d3a', '#4f586a', '#808ba0', '#acb7ca']
SIAM = ['#2b2521', '#63574d', '#a9998b', '#e3d5c3', '#fcf3e5']
SIAM_P = ['#0b0806', '#1e1511', '#3a2a21', '#5b4335', '#7e5e49']
BUFF = ['#22180f', '#55412b', '#967351', '#d0a87b', '#f2d3a7']
BUFF_S = ['#140c06', '#36230e', '#634320', '#8c6232', '#b0834a']
INNER = ['#3a1a1e', '#7a3c40', '#c27a74', '#eaa79a', '#ffd2c4']
EYE = {
    'green': IRIS,
    'amber': ['#2a1604', '#6a3a08', '#b8700f', '#eab040', '#ffe08a'],
    'blue': ['#0a1a2c', '#1d4670', '#3f7fbf', '#86baf0', '#d6ecff'],
    'gold': ['#2a2004', '#6a5208', '#b8920f', '#ead040', '#fff3a0'],
    'copper': ['#2a1006', '#6a2a0c', '#b85a1c', '#ea8c40', '#ffc890'],
}

SPECS = {
    'producer': dict(base=CREAM, head=[('hpL', ORANGE), ('hpR', BLACK)], body=[('bpL', ORANGE), ('bpR', BLACK)],
                     lowface=WHITE, bib=WHITE, tail_rings=ORANGE, ears=(ORANGE, BLACK), arms=WHITE, eye='green',
                     acc='glasses_tort', props=['clipboard', 'mug'], screen='kanban'),
    'researcher': dict(base=GREY, stripes=GREY_S, lowface=WHITE, bib=WHITE, arms=GREY, paws=WHITE, eye='amber',
                       neck='scarf', props=['books', 'mug'], screen='browser'),
    'writer': dict(base=WHITE, lowface=WHITE, bib=WHITE, arms=WHITE, eye='blue', acc='bow',
                   props=['notebook', 'mug'], screen='document'),
    'factchecker': dict(base=BROWN, stripes=BROWN_S, lowface=CREAM, bib=CREAM, arms=BROWN, paws=CREAM, eye='gold',
                        props=['magnifier', 'papers'], screen='marked'),
    'storyboarder': dict(base=ORANGE, stripes=GINGER_S, lowface=CREAM, bib=CREAM, arms=ORANGE, paws=CREAM,
                         eye='green', acc='beret', props=['sketchbook', 'pencils'], screen='storyboard'),
    'archivist': dict(base=BLACK, tux=True, lowface=WHITE, bib=WHITE, arms=BLACK, paws=WHITE, ears=(BLACK, BLACK),
                      tail_tip=WHITE, eye='gold', props=['photos', 'archive'], screen='images'),
    'artist': dict(base=SIAM, points=SIAM_P, lowface=SIAM, bib=SIAM, arms=SIAM, paws=SIAM_P, ears=(SIAM_P, SIAM_P),
                   tail_tip=SIAM_P, eye='blue', props=['tablet', 'mug'], screen='canvas'),
    'narrator': dict(base=BLACK, lowface=BLACK, arms=BLACK, eye='copper', acc='headphones',
                     props=['mic', 'mug'], screen='waveform'),
    'sound': dict(base=BLUE, lowface=BLUE, arms=BLUE, eye='green', acc='beanie', props=['mixer'], screen='meters'),
    'editor': dict(base=ORANGE, tux=True, stripes=GINGER_S, lowface=WHITE, bib=WHITE, arms=ORANGE, paws=WHITE,
                   tail_tip=WHITE, eye='amber', monitors=2, props=['mug'], screen='timeline'),
    'inspector': dict(base=SILVER, stripes=GREY_S, lowface=WHITE, bib=WHITE, arms=SILVER, paws=WHITE, eye='green',
                      acc='glasses_black', props=['checklist'], screen='frames'),
    'packager': dict(base=BUFF, stripes=BUFF_S, lowface=CREAM, bib=CREAM, arms=BUFF, paws=CREAM, eye='copper',
                     neck='bowtie', props=['thumbs', 'box'], screen='thumbnail'),
}
SPEC = {}


class CatShapes(Shapes):
    def __init__(self, p):
        super().__init__(p)
        P = p.poly
        xx, yy = p_XX(p), p_YY(p)
        # tuxedo / bicolour: a white blaze up the nose, the cap and the back stay dark
        self.blaze = blur(p.tube([(525, 352), (525, 290), (525, 232), (522, 180)], [60, 42, 26, 10]), 5) * self.head
        self.tux_head = np.clip(self.head * (1 - self.lowface) * (1 - self.blaze), 0, 1)
        # colourpoint: the dark mask over the eyes and the muzzle
        self.points_face = np.clip(blur(p.ellipse(525, 342, 128, 104), 26) * 1.25, 0, 1) * self.head
        # tabby stripes
        hs = [p.tube([(470, 168), (474, 200), (478, 226)], [16, 14, 6]), p.tube([(498, 160), (500, 196), (502, 222)], [16, 14, 6]),
              p.tube([(552, 160), (550, 196), (548, 222)], [16, 14, 6]), p.tube([(580, 168), (576, 200), (572, 226)], [16, 14, 6]),
              p.tube([(525, 156), (525, 190), (525, 214)], [14, 12, 5])]
        for s in (1, -1):
            for k, dy in enumerate((0, 22)):
                a = [(MID + s * 112, 318 + dy), (MID + s * 140, 332 + dy), (MID + s * 165, 346 + dy)]
                hs.append(p.tube(a, [12, 10, 4]))
            hs.append(p.tube([(MID + s * 128, 196), (MID + s * 150, 228), (MID + s * 160, 262)], [12, 12, 5]))
        self.stripes_head = blur(p.ragged(np.clip(sum(hs), 0, 1), 4, 10, seed=31), 2.2) * self.head * (1 - self.lowface)
        bs = []
        for s in (1, -1):
            for k in range(6):
                y0 = 468 + k * 44
                a = [(MID + s * 205, y0 - 6), (MID + s * 160, y0 + 8), (MID + s * 118, y0 + 30)]
                bs.append(p.tube(a, [20, 16, 6]))
        self.stripes_body = blur(p.ragged(np.clip(sum(bs), 0, 1), 5, 14, seed=32), 2.5) * self.body * (1 - self.bib)
        arm_r = []
        for y in (588, 628, 662):
            arm_r += [p.tube([(400, y), (440, y + 8), (482, y + 4)], [14, 12, 10]),
                      p.tube(mir([(400, y), (440, y + 8), (482, y + 4)]), [14, 12, 10])]
        self.stripes_arm = blur(np.clip(sum(arm_r), 0, 1), 2.2)
        rings = np.zeros((H, W), np.float32)
        for k, (cx, cy) in enumerate(((735, 612), (778, 552), (786, 492), (762, 448))):
            rings = np.maximum(rings, p.ragged(p.ellipse(cx, cy, 46, 15, 28 - k * 18), 5, 12, seed=40 + k))
        self.tail_rings = blur(rings, 2) * self.tail
        self.tail_tipm = blur(p.ellipse(752, 440, 40, 34), 6) * self.tail
        self.tux_body = self.body * (1 - self.bib)


def get(S, name):
    return getattr(S, name)


# ---------------------------------------------------------------- generic coat painting
def paint_coat(p, S, mask, field, lit_sigma, seed, patches=(), stripes=None, points=None, light_lo=0.05,
               fluff=None):
    sp = SPEC
    base = sp['base']
    lit = p.model(mask, base, light=L_KEY, sigma=lit_sigma, lo=light_lo, hi=0.86, grain=0.25, edge=0.6)
    for m, ramp in patches:
        p.model(m * mask, ramp, lit=lit, lo=0.08, hi=0.9, grain=0.25, edge=0.6)
    if points is not None:
        p.model(points * mask, sp['points'], lit=lit, lo=0.08, hi=0.9, grain=0.25, edge=0.6)
    if stripes is not None and sp.get('stripes'):
        p.model(stripes * mask, sp['stripes'], lit=lit, lo=0.1, hi=0.95, grain=0.25, edge=0.6)
    covered = np.zeros_like(mask)
    for m, _ in patches:
        covered = np.maximum(covered, m)
    if points is not None:
        covered = np.maximum(covered, points)
    fur_region(p, mask * (1 - covered), field, base, lit, seed)
    for k, (m, ramp) in enumerate(patches):
        fur_region(p, np.clip(blur(m, 6) * 1.3, 0, 1) * mask, field, ramp, lit, seed + 10 * (k + 1))
    if points is not None:
        fur_region(p, np.clip(blur(points, 8) * 1.2, 0, 1) * mask, field, sp['points'], lit, seed + 60)
    if stripes is not None and sp.get('stripes'):
        fur_region(p, np.clip(blur(stripes, 3) * 1.4, 0, 1) * mask, field, sp['stripes'], lit, seed + 70,
                   length=(12, 24), fine=(10, 20), dense=0.8)
    return lit


def head_patches(S):
    sp = SPEC
    pats = [(get(S, n), r) for n, r in sp.get('head', [])]
    if sp.get('tux'):
        pats.append((S.tux_head, sp['base']))
    return pats


def L_head(p, S):
    sp = SPEC
    h = S.head
    rad = p.radial(525, 372, turb=10, scale=60, seed=110)
    low = S.lowface
    lit = paint_coat(p, S, h * (1 - low * 0.98), rad, 60, 120, patches=head_patches(S),
                     stripes=S.stripes_head, points=S.points_face if sp.get('points') else None, light_lo=0.3)
    lowr = sp.get('lowface', WHITE)
    p.model(low, lowr, light=L_KEY, sigma=30, lo=0.42, hi=1.0, grain=0.2, edge=0.5)
    p.model(blur(S.muzzle, 4), lowr, light=L_KEY, sigma=24, lo=0.5, hi=1.0, grain=0.2, edge=0.5)
    if sp.get('points'):
        p.model(S.points_face * low, sp['points'], light=L_KEY, sigma=24, lo=0.25, hi=0.95, grain=0.2, edge=0.5)
    if sp.get('tux'):
        p.model(S.blaze, WHITE, light=L_KEY, sigma=20, lo=0.45, hi=1.0, grain=0.2, edge=0.5)
        fur_region(p, S.blaze, rad, WHITE, np.full((H, W), 0.8, np.float32), 145, length=(12, 22), fine=(10, 18))
    p.fur(low, rad, (lowr[2], lowr[3], lowr[4]), (8, 18), (1.0, 1.5), 0.85, alpha=0.6, seed=150)
    ruff_f = p.field(lambda x, y: np.where(x < MID, 152, 28) + 0 * y)
    rr = sp['base'] if not sp.get('points') else SIAM
    p.fur(S.ruff * (1 - low * 0.7), ruff_f, (rr[2], rr[3], rr[4]), (18, 32), (1.2, 1.9), 0.7, tuft=(6, 12),
          alpha=0.55, seed=155)
    p.glaze(blur(S.eyes, 10) * h, '#3a2d33', 0.45, 'multiply')
    nose_col = ['#120a0a', '#2a1818', '#4a2e2c', '#6e4642', '#8e605a'] if sp['base'] in (BLACK, BLUE, GREY, SILVER) \
        and not sp.get('tux') else ['#3d1b1f', '#7d3b3e', '#c06f6c', '#e79b92', '#ffcfc4']
    nose = p.poly([(503, 340), (547, 340), (538, 356), (525, 366), (512, 356)], smooth=True)
    p.model(blur(nose, 1.5), nose_col, light=L_KEY, sigma=8, lo=0.2, hi=0.95, grain=0.1, edge=0.2)
    p.dab(515, 345, 4, '#fff4ec', 0.55)
    dark_line = '#4a2620' if lowr is not BLACK else '#0a0606'
    p.line([(525, 366), (525, 382)], 2.6, dark_line, 0.8)
    p.line([(525, 382), (512, 394), (498, 390)], 2.6, dark_line, 0.7, taper=(0.3, 0.5))
    p.line([(525, 382), (538, 394), (552, 390)], 2.6, dark_line, 0.7, taper=(0.3, 0.5))
    for (x, y) in [(478, 372), (488, 384), (472, 388), (572, 372), (562, 384), (578, 388)]:
        p.dab(x, y, 2.0, '#6d5a52' if lowr is not BLACK else '#2a2224', 0.7)
    if lowr is not BLACK:
        p.blush(490, 392, 30, 18, '#d98a86', 0.22)
        p.blush(560, 392, 30, 18, '#d98a86', 0.22)
    p.fluff(S.ruff, (14, 26), n=500, width=(1.1, 1.7), out=0.85, field=ruff_f, alpha=0.5, seed=161)
    p.fluff(h, (8, 18), n=900, width=(1.1, 1.8), out=0.75, field=rad, alpha=0.5, seed=160)
    light_up(p, h, 50, teal=0.6)
    r = np.random.default_rng(170)
    for sgn, x0 in ((-1, 488), (1, 562)):
        for k in range(4):
            y0 = 378 + k * 7
            L = r.uniform(150, 205)
            ang = np.deg2rad((180 if sgn < 0 else 0) + sgn * (10 - k * 9))
            pts = [(x0, y0), (x0 + np.cos(ang) * L * 0.5, y0 + np.sin(ang) * L * 0.5 + 3),
                   (x0 + np.cos(ang) * L, y0 + np.sin(ang) * L + 14)]
            p.line(pts, 1.8, '#f6efe6' if sgn < 0 else '#d9fffa', 0.85, taper=(0.1, 0.9))


def L_body(p, S):
    sp = SPEC
    b = S.body
    bf = p.blend(p.flow(90, 10, 140, seed=50), p.field(lambda x, y: 90 + np.clip((x - MID) / 200, -1, 1) * 25), 0.6)
    pats = [(get(S, n), r) for n, r in sp.get('body', [])]
    if sp.get('tux'):
        pats.append((S.tux_body, sp['base']))
    bib = S.bib if sp.get('bib') else np.zeros_like(b)
    lit = paint_coat(p, S, b * (1 - bib * 0.98), bf, 60, 60, patches=pats, stripes=S.stripes_body)
    if sp.get('bib'):
        rf = p.field(lambda x, y: 90 + np.clip((x - MID) / 60, -1, 1) * 40)
        bl = np.clip(lit + 0.15, 0, 1)
        p.model(bib, sp['bib'], lit=bl, lo=0.15, hi=0.92, grain=0.2, edge=0.6)
        fur_region(p, bib, rf, sp['bib'], bl, 90, length=(18, 38), fine=(16, 30))
    p.glaze(blur(p.ellipse(525, 430, 150, 46), 16) * b, '#2a2433', 0.55, 'multiply')
    p.fluff(b, (8, 18), n=800, width=(1.0, 1.7), out=0.55, field=bf, alpha=0.5, seed=95)
    light_up(p, b, 50, teal=0.55)


def L_tail(p, S):
    sp = SPEC
    t = S.tail
    tf = p.contour(t, 10, fallback=-70)
    ramp = sp.get('tail', sp['base'])
    lit = p.model(t, ramp, light=L_KEY, sigma=18, lo=0.05, hi=0.8, grain=0.25, edge=0.6)
    rr = sp.get('tail_rings') or sp.get('stripes')
    rings = S.tail_rings if rr else np.zeros_like(t)
    tip = S.tail_tipm if sp.get('tail_tip') else np.zeros_like(t)
    if rr:
        p.model(rings, rr, lit=lit, lo=0.05, hi=0.85, grain=0.25, edge=0.6)
    if sp.get('tail_tip'):
        p.model(tip, sp['tail_tip'], lit=lit, lo=0.1, hi=0.95, grain=0.25, edge=0.6)
    fur_region(p, t * (1 - rings) * (1 - tip), tf, ramp, lit, 30)
    if rr:
        fur_region(p, rings, tf, rr, lit, 40)
    if sp.get('tail_tip'):
        fur_region(p, tip, tf, sp['tail_tip'], lit, 50)
    p.fluff(t, (10, 20), n=520, width=(1.0, 1.6), out=0.6, field=tf, alpha=0.5, seed=45)
    light_up(p, t, 16, teal=0.55)


def L_ear(side):
    def f(p, S):
        sp = SPEC
        e, ei = (S.earL, S.earLi) if side == 'L' else (S.earR, S.earRi)
        ears = sp.get('ears', (sp['base'], sp['base']))
        ramp = ears[0] if side == 'L' else ears[1]
        p.model(e, ramp, light=L_KEY, sigma=16, lo=0.08, hi=0.85, grain=0.25, edge=0.6)
        inner = INNER if ramp not in (BLACK, SIAM_P) else ['#1a0c0e', '#3a1c20', '#6a3a3c', '#9a5e5c', '#c48a84']
        p.model(blur(ei, 2), inner, light=L_KEY, sigma=10, lo=0.15, hi=0.85, grain=0.2, edge=0.5)
        ef = p.flow(-90, 15, 40, seed=101)
        p.fur(e * (1 - ei), ef, (ramp[2], ramp[3]), (10, 18), (1.2, 1.8), 0.9, alpha=0.6, seed=102)
        cx = 440 if side == 'L' else 610
        p.strands(ei, lambda x, y: -90 + (x - cx) * 0.5, ('#e8dccb', '#fff6e6'), n=60, length=(14, 30),
                  width=(0.9, 1.3), clip=False, alpha=0.75, seed=103)
        p.fluff(e, (8, 14), n=220, width=(1.0, 1.4), out=0.7, field=ef, alpha=0.5, seed=104)
        light_up(p, e, 12, teal=0.6 if side == 'R' else 0.25, warm=0.3 if side == 'L' else 0.12)
    return f


def L_socket(p, S):
    for pts in (S.eyeL_pts, S.eyeR_pts):
        m = p.poly(pts, smooth=True)
        p.wash(m, '#0d0b08', 1.0, grain=0.1, edge=0.1)
        p.line(pts + pts[:1], 5.5, '#120c09', 0.95, taper=(0.0, 0.0))


def L_iris(p, S):
    ramp = EYE[SPEC['eye']]
    for cx in (466, 584):
        cy = 296
        m = p.ellipse(cx, cy, 40, 40)
        lit = np.clip(1 - np.hypot(p_XX(p) - cx + 6, p_YY(p) - cy + 6) / 46, 0, 1)
        p.model(m, ramp, lit=lit, lo=0.1, hi=1.0, grain=0.15, edge=0.3)
        p.strands(m, p.radial(cx, cy, turb=2, scale=40, seed=cx), (ramp[1], ramp[3], ramp[4]), n=160,
                  length=(10, 26), width=(0.8, 1.2), alpha=0.5, clip=True, seed=cx + 1)
        p.wash(blur(p.ellipse(cx, cy, 13, 31), 1.2), '#050403', 1.0, grain=0.05, edge=0.1)
        p.glaze(blur(m, 3) * (1 - p.ellipse(cx, cy, 34, 34)), ramp[0], 0.6, 'multiply')
        p.dab(cx - 13, cy - 14, 8, '#ffffff', 0.95, soft=0.25)
        p.dab(cx + 12, cy + 15, 3.5, '#e8fff8', 0.7)


def L_lids(p, S):
    for pts in (S.eyeL_pts, S.eyeR_pts):
        x0, x1 = pts[0][0], pts[4][0]
        lo, hi = min(x0, x1), max(x0, x1)
        mid = (lo + hi) / 2
        col = '#120c09' if SPEC['base'] is not BLACK else '#3a3030'
        p.line([(lo + 4, 298), (mid, 314), (hi - 4, 300)], 4.0, col, 0.95, taper=(0.3, 0.3))


def L_arm(side):
    def f(p, S):
        sp = SPEC
        arm, paw = (S.armL, S.pawL) if side == 'L' else (S.armR, S.pawR)
        af = p.flow(92 if side == 'L' else 88, 6, 60, seed=400)
        ramp = sp.get('arms', sp['base'])
        lit = p.model(arm, ramp, light=L_KEY, sigma=26, lo=0.1, hi=0.8, grain=0.25, edge=0.6)
        if sp.get('stripes') and ramp is not WHITE and ramp is not CREAM:
            st = S.stripes_arm * arm
            p.model(st, sp['stripes'], lit=lit, lo=0.1, hi=0.9, grain=0.25, edge=0.6)
        top = arm * smoothstep(560, 500, p_YY(p))
        p.glaze(blur(top, 10), '#2a2433', 0.45, 'multiply')
        fur_region(p, arm, af, ramp, lit, 410)
        if sp.get('stripes') and ramp is not WHITE and ramp is not CREAM:
            fur_region(p, np.clip(blur(S.stripes_arm, 3) * 1.3, 0, 1) * arm, af, sp['stripes'], lit, 415,
                       length=(10, 20), fine=(8, 16), dense=0.8)
        pr = sp.get('paws', ramp)
        p.model(blur(paw, 1.5), pr, light=L_KEY, sigma=16, lo=0.3, hi=1.0, grain=0.2, edge=0.4)
        p.fur(paw, 90, (pr[3], pr[4]), (8, 14), (1.0, 1.5), 1.0, alpha=0.6, seed=420)
        cx = 468 if side == 'L' else 582
        for dx in (-22, -7, 8, 23):
            p.line([(cx + dx, 678), (cx + dx + 1, 700)], 1.8, pr[1], 0.55, taper=(0.4, 0.4))
        p.fluff(np.clip(arm + paw, 0, 1), (8, 16), n=420, width=(1.0, 1.5), out=0.6, field=af, alpha=0.5, seed=430)
        p.glaze(blur(p.ellipse(cx, 716, 54, 9), 5), '#000000', 0.45, 'normal')
        light_up(p, np.clip(arm + paw, 0, 1), 20, teal=0.4 if side == 'R' else 0.2)
    return f


# ---------------------------------------------------------------- accessories
def _frame_layer(p, rings_fn, ramp, flecks):
    frame = rings_fn()
    p.model(blur(frame, 0.8), ramp, light=L_KEY, sigma=6, lo=0.05, hi=0.75, grain=0.2, edge=0.2)
    if flecks:
        r = np.random.default_rng(200)
        amber = np.zeros((H, W), np.float32); dark = np.zeros((H, W), np.float32)
        for _ in range(140):
            x, y = r.uniform(395, 670), r.uniform(240, 352)
            e = p.ellipse(x, y, r.uniform(2, 6), r.uniform(1.5, 4), r.uniform(0, 180))
            if r.random() < 0.6: amber = np.maximum(amber, e)
            else: dark = np.maximum(dark, e)
        p.wash(blur(amber, 1.2) * frame, '#d08a34', 0.8, grain=0.2, edge=0.2)
        p.wash(blur(dark, 1.0) * frame, '#160803', 0.8, grain=0.2, edge=0.2)
    return frame


def acc_glasses(kind):
    def f(p, S):
        def rings():
            ms = []
            for cx in (462, 588):
                if kind == 'tort':
                    ms.append(np.clip(p.ellipse(cx, 296, 62, 50) - p.ellipse(cx, 296, 53, 41), 0, 1))
                else:
                    def rr(a, b, n=4.0):
                        t = np.linspace(0, 2 * np.pi, 80, endpoint=False)
                        return [(cx + a * np.sign(np.cos(u)) * abs(np.cos(u)) ** (2 / n),
                                 296 + b * np.sign(np.sin(u)) * abs(np.sin(u)) ** (2 / n)) for u in t]
                    ms.append(np.clip(p.poly(rr(62, 44)) - p.poly(rr(54, 36)), 0, 1))
            bridge = p.tube([(516, 290), (525, 280), (534, 290)], [9, 10, 9])
            temples = np.maximum(p.tube([(402, 290), (380, 282)], [9, 7]), p.tube([(648, 290), (670, 282)], [9, 7]))
            return np.clip(ms[0] + ms[1] + bridge + temples, 0, 1)
        ramp = ['#120804', '#3a1a08', '#6e3612', '#a8601e', '#e2a050'] if kind == 'tort' else \
            ['#020203', '#0b0b0e', '#1a1b20', '#33353d', '#5c606c']
        frame = _frame_layer(p, rings, ramp, kind == 'tort')
        for cx in (462, 588):
            lens = p.ellipse(cx, 296, 54, 42)
            p.glaze(lens, '#bfeee8', 0.07, 'normal')
            p.line([(cx - 34, 278), (cx - 10, 262)], 5, '#ffffff', 0.45, taper=(0.4, 0.4), clip=lens)
            p.line([(cx + 18, 322), (cx + 34, 308)], 3, '#d8fffa', 0.35, taper=(0.4, 0.4), clip=lens)
        light_up(p, frame, 6, teal=0.5, warm=0.3)
    return f


def acc_headphones(p, S):
    band = p.tube([(372, 262), (392, 168), (450, 118), (525, 104), (600, 118), (658, 168), (678, 262)],
                  [18, 20, 22, 22, 22, 20, 18])
    p.model(band, ['#050506', '#121317', '#25272e', '#40434d', '#62666f'], light=L_KEY, sigma=8, lo=0.1, hi=0.85,
            grain=0.15, edge=0.2)
    p.line([(392, 168), (450, 118), (525, 104), (600, 118), (658, 168)], 2.4, '#8a8f9c', 0.6)
    for cx, s in ((370, -1), (680, 1)):
        cush = p.ellipse(cx - s * 8, 304, 30, 54)
        shell = p.ellipse(cx + s * 6, 304, 34, 58)
        p.model(shell, ['#070708', '#16171b', '#2d2f36', '#4b4e58', '#737784'], light=L_KEY, sigma=14, lo=0.1,
                hi=0.9, grain=0.15, edge=0.2)
        p.model(cush * (1 - p.ellipse(cx + s * 10, 304, 28, 50)), ['#0a0809', '#1d1719', '#382c2f', '#57454a',
                                                                    '#7a6268'], light=L_KEY, sigma=8, lo=0.1,
                hi=0.8, grain=0.3, edge=0.2)
        p.model(p.ellipse(cx + s * 8, 304, 13, 22), ['#3a1006', '#7a2a12', '#c4542a', '#ee7f4f', '#ffb090'],
                light=L_KEY, sigma=6, lo=0.2, hi=0.95, grain=0.1, edge=0.2)
    light_up(p, np.clip(band + p.ellipse(370, 304, 40, 60) + p.ellipse(680, 304, 40, 60), 0, 1), 10, teal=0.5)


def acc_beret(p, S):
    m = p.poly(wavy([(392, 210), (402, 168), (446, 134), (512, 120), (580, 128), (626, 152), (640, 186),
                     (604, 200), (520, 206), (440, 214)], 3, 10, seed=301))
    lit = p.model(m, ['#1e0507', '#4a0d12', '#8a1c22', '#c23a3a', '#ee6c62'], light=L_KEY, sigma=26, lo=0.08,
                  hi=0.9, grain=0.35, edge=0.4)
    p.strokes(m, p.contour(m, 14, fallback=0), (['#4a0d12', '#8a1c22', '#c23a3a', '#ee6c62'], np.clip(lit, 0, 1)),
              (24, 50), (6, 12), 1.0, pressure=0.6, alpha=0.4, streak=0.3, seed=302)
    p.wash(blur(p.tube([(520, 120), (526, 100)], [10, 6]), 1), '#5a1014', 1.0, grain=0.1, edge=0.2)
    p.glaze(blur(p.tube([(400, 212), (520, 206), (636, 190)], [10, 12, 10]), 6) * m, '#0a0204', 0.5, 'multiply')
    light_up(p, m, 20, teal=0.45)


def acc_beanie(p, S):
    m = p.poly(wavy([(378, 262), (386, 196), (430, 150), (525, 130), (620, 150), (664, 196), (672, 262),
                     (600, 250), (525, 246), (450, 250)], 3, 10, seed=311))
    m = m * (1 - blur(np.maximum(S.earL, S.earR), 2) * 0.0)
    knit = ['#2a1d05', '#5e430c', '#a07516', '#d8a630', '#f6d36a']
    lit = p.model(m, knit, light=L_KEY, sigma=30, lo=0.08, hi=0.9, grain=0.35, edge=0.4)
    brim = m * smoothstep(212, 226, p_YY(p))
    p.model(brim, knit, lit=np.clip(lit * 0.9 + 0.05, 0, 1), lo=0.05, hi=0.85, grain=0.35, edge=0.4)
    for x in np.arange(392, 664, 13):
        p.line([(x, 226), (x + (x - 525) * 0.02, 254)], 3.2, knit[1], 0.55, taper=(0.2, 0.2), clip=brim)
    rows = [[(x, y + 6 * np.sin((x - 380) / 13)) for x in np.arange(380, 672, 6)] for y in np.arange(150, 214, 14)]
    p.lines(rows, knit[1], 2.4, 0.6, 0.6, 0.45, clip=m * (1 - brim), seed=312)
    p.fluff(m, (6, 10), n=300, width=(1.0, 1.4), out=0.7, field=-90, alpha=0.4, seed=313)
    light_up(p, m, 24, teal=0.45)


def acc_pencil(p, S):
    body = p.tube([(560, 168), (640, 118), (712, 74)], [16, 16, 16])
    p.model(body, ['#3a2a04', '#7a5a0c', '#d4a21a', '#f2cc48', '#fff0a0'], light=L_KEY, sigma=5, lo=0.1, hi=0.95,
            grain=0.15, edge=0.2)
    p.wash(blur(p.tube([(706, 78), (726, 66)], [17, 17]), 0.8), '#e8a0a8', 1.0, grain=0.1, edge=0.2)
    p.wash(blur(p.tube([(700, 82), (708, 77)], [17, 17]), 0.8), '#b8b8bc', 1.0, grain=0.1, edge=0.2)
    p.wash(blur(p.poly([(566, 160), (552, 176), (538, 182), (546, 170), (560, 168)]), 0.8), '#e8c89a', 1.0,
           grain=0.1, edge=0.2)
    p.wash(blur(p.ellipse(541, 180, 5, 4), 0.6), '#2a2a2e', 1.0, grain=0.1, edge=0.2)
    light_up(p, body, 6, teal=0.45)


def acc_bow(p, S):
    cx, cy = 420, 182
    wl = p.poly([(cx - 4, cy), (cx - 54, cy - 30), (cx - 62, cy - 4), (cx - 50, cy + 24)], smooth=True)
    wr = p.poly([(cx + 4, cy), (cx + 52, cy - 34), (cx + 62, cy - 8), (cx + 48, cy + 22)], smooth=True)
    tails = np.maximum(p.tube([(cx - 4, cy + 6), (cx - 20, cy + 40), (cx - 16, cy + 62)], [14, 12, 10]),
                       p.tube([(cx + 4, cy + 6), (cx + 18, cy + 42), (cx + 26, cy + 60)], [14, 12, 10]))
    knot = p.ellipse(cx, cy, 15, 13)
    m = np.clip(wl + wr + tails + knot, 0, 1)
    rose = ['#2a060e', '#5e1022', '#a8243e', '#de4a62', '#ff8a9a']
    p.model(m, rose, light=L_KEY, sigma=10, lo=0.08, hi=0.92, grain=0.25, edge=0.3)
    for w in (wl, wr):
        p.glaze(blur(w * (1 - p.ellipse(cx, cy, 40, 30)), 4), '#000000', 0.18, 'multiply')
    p.glaze(blur(knot, 3), '#000000', 0.22, 'multiply')
    p.line([(cx - 40, cy - 16), (cx - 18, cy - 4)], 2.4, '#ffd0d8', 0.6, taper=(0.3, 0.3))
    p.line([(cx + 40, cy - 20), (cx + 18, cy - 6)], 2.4, '#ffd0d8', 0.6, taper=(0.3, 0.3))
    light_up(p, m, 10, teal=0.35, warm=0.35)


def neck_scarf(p, S):
    wrap = p.poly(wavy([(420, 416), (525, 438), (630, 416), (648, 446), (604, 478), (525, 488), (446, 478),
                        (402, 446)], 3, 10, seed=321))
    tail = p.tube([(584, 470), (600, 540), (590, 610)], [44, 40, 36])
    m = np.clip(wrap + tail, 0, 1)
    knit = ['#1e0606', '#4e1010', '#8c2222', '#c24236', '#e8725c']
    lit = p.model(m, knit, light=L_KEY, sigma=24, lo=0.08, hi=0.9, grain=0.35, edge=0.4)
    for y in (430, 446, 462):
        p.line([(410, y), (525, y + 22), (640, y)], 3, knit[1], 0.5, taper=(0.2, 0.2), clip=wrap)
    for y in (520, 560):
        p.line([(572, y), (612, y)], 6, '#e8d8c0', 0.85, taper=(0.1, 0.1), clip=tail)
    for x in np.arange(568, 616, 7):
        p.line([(x, 610), (x + 2, 640)], 3, knit[2], 0.85, taper=(0.1, 0.6))
    p.fluff(m, (5, 9), n=260, width=(1.0, 1.3), out=0.7, field=90, alpha=0.4, seed=322)
    light_up(p, m, 20, teal=0.45)


def neck_bowtie(p, S):
    knot = p.ellipse(525, 456, 16, 14)
    wings = np.maximum(p.poly([(512, 456), (466, 432), (458, 456), (466, 482)], smooth=True),
                       p.poly([(538, 456), (584, 432), (592, 456), (584, 482)], smooth=True))
    m = np.clip(knot + wings, 0, 1)
    navy = ['#03060f', '#0c1630', '#1d3266', '#3a5aa0', '#6c8cd2']
    p.model(m, navy, light=L_KEY, sigma=12, lo=0.08, hi=0.9, grain=0.25, edge=0.3)
    for (x, y) in [(480, 448), (494, 466), (556, 448), (570, 466), (476, 470), (574, 470)]:
        p.dab(x, y, 3.0, '#e8eef8', 0.8)
    p.glaze(blur(knot, 3), '#000000', 0.25, 'multiply')
    light_up(p, m, 10, teal=0.4)


ACC = {'glasses_tort': acc_glasses('tort'), 'glasses_black': acc_glasses('black'), 'headphones': acc_headphones,
       'beret': acc_beret, 'beanie': acc_beanie, 'pencil': acc_pencil, 'bow': acc_bow}
NECK = {'scarf': neck_scarf, 'bowtie': neck_bowtie}


# ---------------------------------------------------------------- desk + props
DESK_TOP = [(150, 650), (1050, 650), (1092, 800), (108, 800)]


def desk_base(p):
    top = p.poly(DESK_TOP)
    front = p.poly([(108, 800), (1092, 800), (1092, 860), (108, 860)])
    xx, yy = p_XX(p), p_YY(p)
    pool = np.clip(1 - np.hypot((xx - 300) / 520, (yy - 700) / 170), 0, 1)
    p.model(top, WOOD, lit=np.clip(0.25 + 0.75 * pool, 0, 1), lo=0.05, hi=0.95, grain=0.3, edge=0.3)
    p.strokes(top, 0, (WOOD, np.clip(0.2 + 0.75 * pool, 0, 1)), (120, 300), (3, 7), 1.2, pressure=0.7, alpha=0.45,
              streak=0.6, seed=300)
    p.model(front, WOOD, lit=np.full((H, W), 0.12, np.float32), lo=0.0, hi=0.5, grain=0.3, edge=0.2)
    p.strokes(front, 0, (WOOD[:3], np.full((H, W), 0.4, np.float32)), (80, 220), (3, 6), 0.8, pressure=0.7,
              alpha=0.35, streak=0.6, seed=301)
    for x in (140, 1060):
        leg = p.poly([(x - 12, 860), (x + 12, 860), (x + 10, 900), (x - 10, 900)])
        p.model(leg, WOOD, lit=np.full((H, W), 0.1, np.float32), lo=0.0, hi=0.4, grain=0.3, edge=0.2)
    p.line([(108, 800), (1092, 800)], 3, '#c48b55', 0.8, taper=(0, 0))
    p.glaze(p.poly([(150, 650), (1050, 650), (1052, 664), (148, 664)]), '#000000', 0.45, 'multiply')
    p.glaze(top * np.clip(1 - np.hypot((xx - 930) / 330, (yy - 690) / 110), 0, 1), TEAL, 0.25, 'screen')
    # keyboard
    kb = p.poly([(372, 666), (684, 666), (706, 730), (350, 730)])
    p.model(kb, ['#06070a', '#14171e', '#262b35', '#3a4150', '#566072'], light=L_KEY, sigma=10, lo=0.1, hi=0.6,
            grain=0.15, edge=0.2)
    for rr in range(4):
        t0, t1 = (rr + 0.12) / 4, (rr + 0.86) / 4
        y0, y1 = 668 + t0 * 60, 668 + t1 * 60
        for cc in range(14):
            u0, u1 = (cc + 0.1) / 14, (cc + 0.88) / 14
            xl0, xr0 = 374 - 22 * t0, 682 + 22 * t0
            xl1, xr1 = 374 - 22 * t1, 682 + 22 * t1
            key = p.poly([(xl0 + (xr0 - xl0) * u0, y0), (xl0 + (xr0 - xl0) * u1, y0),
                          (xl1 + (xr1 - xl1) * u1, y1), (xl1 + (xr1 - xl1) * u0, y1)])
            accent = (rr == 0 and cc == 13) or (rr == 2 and cc == 0)
            ramp = ['#3a1a12', '#7a3422', '#c8603e', '#ec8a62', '#ffb894'] if accent else \
                ['#2e2c2a', '#6a655d', '#b2aa9c', '#ddd5c6', '#f6efe2']
            p.model(blur(key, 0.7), ramp, light=L_KEY, sigma=3, lo=0.25, hi=0.95, grain=0.15, edge=0.2)


PAPER = ['#4a463e', '#8e877a', '#cfc6b4', '#eee6d4', '#fffaee']


def shadow(p, cx, cy, rx, ry, a=0.5):
    p.glaze(blur(p.ellipse(cx, cy, rx, ry), 6), '#000000', a, 'normal')


def prop_mug(p):
    shadow(p, 905, 734, 60, 10)
    mug = p.poly([(858, 662), (952, 662), (946, 728), (864, 728)])
    p.model(mug, ['#2a2a30', '#5c5e66', '#a9a7a4', '#e2dccf', '#fff8ea'], light=L_KEY, sigma=26, lo=0.1, hi=0.95,
            grain=0.2, edge=0.3)
    p.line([(950, 676), (984, 684), (980, 712), (946, 712)], 9, '#c9c2b6', 0.95, taper=(0, 0))
    p.wash(p.ellipse(905, 664, 46, 10), '#e9e1d2', 1.0, grain=0.1, edge=0.2)
    p.wash(p.ellipse(905, 665, 39, 7), '#2e1a10', 1.0, grain=0.1, edge=0.2)


def prop_clipboard(p):
    p.wash(p.poly([(160, 712), (330, 712), (312, 792), (138, 792)]), '#5a3a20', 1.0, grain=0.3, edge=0.2)
    paper = p.poly([(170, 718), (322, 718), (306, 786), (150, 786)])
    p.model(paper, PAPER, light=L_KEY, sigma=30, lo=0.4, hi=1.0, grain=0.3, edge=0.2)
    for k in range(3):
        x = 178 + k * 46
        p.line([(x, 728), (x + 38, 728), (x + 34, 752), (x - 4, 752), (x, 728)], 1.6, '#5e574c', 0.8, taper=(0, 0))
        p.line([(x + 6, 746), (x + 16, 736), (x + 26, 744), (x + 32, 738)], 1.4, '#7b7262', 0.7)
        p.line([(x - 4, 764), (x + 32, 764)], 1.2, '#8e8576', 0.7)
    p.wash(p.poly([(218, 706), (268, 706), (266, 718), (220, 718)]), '#c9a35a', 1.0, grain=0.1, edge=0.2)


def prop_books(p):
    shadow(p, 240, 790, 120, 12, 0.45)
    cols = [['#1a0606', '#3e0e0e', '#7a2020', '#a83a32', '#cc5a4a'], ['#05101a', '#0d2438', '#1d4466', '#2f6896',
            '#4c8cbc'], ['#101806', '#24380e', '#44661e', '#669030', '#8ab84a']]
    y = 790
    for k, (h, dx, ramp) in enumerate([(30, 0, cols[0]), (26, 14, cols[1]), (24, -8, cols[2])]):
        x0 = 150 + dx
        b = p.poly([(x0, y - h), (x0 + 170, y - h), (x0 + 172, y), (x0 - 2, y)])
        p.model(b, ramp, light=L_KEY, sigma=8, lo=0.1, hi=0.9, grain=0.25, edge=0.2)
        p.wash(p.poly([(x0 + 170, y - h + 3), (x0 + 180, y - h + 6), (x0 + 180, y - 3), (x0 + 172, y - 1)]),
               '#e8dfcc', 1.0, grain=0.2, edge=0.2)
        p.line([(x0 + 20, y - h / 2), (x0 + 60, y - h / 2)], 2.0, '#e8c87a', 0.8, taper=(0, 0))
        y -= h


def prop_notebook(p):
    shadow(p, 240, 782, 110, 12)
    nb = p.poly([(150, 716), (330, 712), (322, 786), (140, 790)])
    p.model(nb, PAPER, light=L_KEY, sigma=30, lo=0.45, hi=1.0, grain=0.3, edge=0.2)
    p.line([(236, 714), (232, 788)], 2.4, '#8e8576', 0.8, taper=(0, 0))
    for k in range(6):
        y = 728 + k * 9
        p.line([(156 + k * 0.6, y), (226, y - 1)], 1.2, '#5e6e8e', 0.6, taper=(0.1, 0.1))
        p.line([(244, y - 1), (312 - k, y - 2)], 1.2, '#5e6e8e', 0.6, taper=(0.1, 0.1))
    pen = p.tube([(250, 800), (330, 760)], [8, 8])
    p.model(pen, ['#05060a', '#141826', '#2a3150', '#4a5682', '#7a88b8'], light=L_KEY, sigma=4, lo=0.1, hi=0.9,
            grain=0.1, edge=0.2)


def prop_magnifier(p):
    prop_papers(p, marks=True)
    ring = np.clip(p.ellipse(240, 742, 54, 36) - p.ellipse(240, 742, 46, 29), 0, 1)
    p.model(ring, METAL, light=L_KEY, sigma=5, lo=0.1, hi=0.95, grain=0.15, edge=0.2)
    p.glaze(p.ellipse(240, 742, 46, 29), '#d8fff6', 0.12, 'normal')
    p.line([(218, 728), (238, 720)], 4, '#ffffff', 0.5, taper=(0.4, 0.4))
    handle = p.tube([(286, 766), (346, 798)], [14, 16])
    p.model(handle, ['#140804', '#341608', '#5e2a10', '#8a4418', '#b8662a'], light=L_KEY, sigma=5, lo=0.1, hi=0.9,
            grain=0.2, edge=0.2)


def prop_papers(p, marks=False, x0=150):
    shadow(p, x0 + 95, 784, 110, 12, 0.4)
    for k, (dx, dy, rot) in enumerate([(0, 0, 0), (14, -8, 1), (-10, 6, -1)]):
        pap = p.poly([(x0 + dx, 714 + dy), (x0 + 170 + dx, 710 + dy + rot * 4), (x0 + 160 + dx, 788 + dy),
                      (x0 - 10 + dx, 792 + dy)])
        p.model(pap, PAPER, light=L_KEY, sigma=30, lo=0.4 + k * 0.05, hi=1.0, grain=0.3, edge=0.2)
    for k in range(5):
        y = 728 + k * 11
        p.line([(x0 + 4, y), (x0 + 140, y - 3)], 1.3, '#6a6458', 0.6, taper=(0.1, 0.1))
    if marks:
        p.line([(x0 + 40, 739), (x0 + 110, 737)], 7, '#f0e040', 0.45, taper=(0.1, 0.1))
        p.line([(x0 + 120, 750), (x0 + 128, 758), (x0 + 142, 742)], 2.6, '#d03a2a', 0.9, taper=(0.2, 0.2))


def prop_sketchbook(p):
    shadow(p, 240, 784, 110, 12)
    sb = p.poly([(150, 712), (334, 712), (328, 788), (142, 788)])
    p.model(sb, PAPER, light=L_KEY, sigma=30, lo=0.45, hi=1.0, grain=0.3, edge=0.2)
    for k in range(4):
        x = 160 + (k % 2) * 86
        y = 720 + (k // 2) * 34
        p.line([(x, y), (x + 76, y), (x + 76, y + 28), (x, y + 28), (x, y)], 1.4, '#3e3a34', 0.8, taper=(0, 0))
        p.line([(x + 10, y + 22), (x + 28, y + 8), (x + 44, y + 18), (x + 66, y + 6)], 1.2, '#6a6458', 0.7)


def prop_pencils(p):
    for k, c in enumerate(['#c23a3a', '#2f6896', '#d4a21a', '#44661e']):
        pc = p.tube([(840 + k * 30, 790), (900 + k * 30, 742)], [9, 9])
        p.model(pc, [c] * 2 + [c, '#ffffff', '#ffffff'][:3], light=L_KEY, sigma=3, lo=0.2, hi=0.6, grain=0.1,
                edge=0.2)


def prop_photos(p):
    shadow(p, 240, 786, 120, 12, 0.4)
    tones = [['#1a1610', '#4a4234', '#8a7c62', '#c2b08c', '#e6d6b2'], ['#121414', '#363a3a', '#6e7472', '#a8aeaa',
             '#d8dcd6']]
    for k, (x, y, rot) in enumerate([(150, 720, -6), (214, 714, 4), (184, 744, -2)]):
        pts = [(x, y), (x + 90, y + rot), (x + 90 + 4, y + 60 + rot), (x + 4, y + 60)]
        p.wash(p.poly(pts), '#f2ead8', 1.0, grain=0.2, edge=0.2)
        inner = [(x + 7, y + 6), (x + 83, y + 6 + rot), (x + 86, y + 50 + rot), (x + 10, y + 50)]
        p.model(p.poly(inner), tones[k % 2], light=L_KEY, sigma=14, lo=0.1, hi=0.9, grain=0.4, edge=0.2)


def prop_archive(p):
    shadow(p, 915, 792, 110, 12)
    front = p.poly([(830, 700), (1000, 700), (1000, 790), (830, 790)])
    top = p.poly([(830, 700), (1000, 700), (980, 676), (850, 676)])
    p.model(front, ['#1e130a', '#4a3018', '#80562c', '#b07c44', '#d8a464'], light=L_KEY, sigma=20, lo=0.1, hi=0.8,
            grain=0.35, edge=0.2)
    p.model(top, ['#2a1a0c', '#5e3c1c', '#966434', '#c08a4c', '#e2b06c'], light=L_KEY, sigma=20, lo=0.3, hi=0.95,
            grain=0.35, edge=0.2)
    p.wash(p.poly([(880, 726), (950, 726), (950, 752), (880, 752)]), '#efe6d2', 1.0, grain=0.2, edge=0.2)
    p.line([(888, 736), (940, 736)], 1.6, '#4a4234', 0.8, taper=(0, 0))
    p.line([(888, 744), (926, 744)], 1.6, '#4a4234', 0.8, taper=(0, 0))


def prop_tablet(p):
    shadow(p, 240, 786, 120, 12)
    tb = p.poly([(146, 716), (336, 712), (330, 790), (138, 792)])
    p.model(tb, ['#040506', '#0e1014', '#1d2028', '#30343e', '#4a4f5c'], light=L_KEY, sigma=14, lo=0.1, hi=0.7,
            grain=0.15, edge=0.2)
    act = p.poly([(164, 726), (318, 723), (314, 780), (158, 782)])
    p.model(act, ['#0a0c10', '#161a22', '#242a36', '#363e4e', '#4c5668'], light=L_KEY, sigma=14, lo=0.2, hi=0.7,
            grain=0.15, edge=0.2)
    p.line([(180, 770), (210, 744), (246, 760), (280, 734)], 2.2, '#3fd6c2', 0.6, taper=(0.2, 0.4))
    sty = p.tube([(300, 806), (370, 752)], [8, 6])
    p.model(sty, ['#05060a', '#141826', '#2a3150', '#4a5682', '#7a88b8'], light=L_KEY, sigma=4, lo=0.1, hi=0.9,
            grain=0.1, edge=0.2)


def prop_mic(p):
    shadow(p, 905, 748, 70, 10)
    p.model(p.ellipse(905, 738, 56, 14), ['#05060a', '#14161c', '#2a2d36', '#464a56', '#6a6e7c'], light=L_KEY,
            sigma=8, lo=0.1, hi=0.8, grain=0.15, edge=0.2)
    arm = p.tube([(905, 734), (900, 600), (840, 520), (760, 470)], [12, 10, 9, 8])
    p.model(arm, ['#05060a', '#14161c', '#2a2d36', '#464a56', '#6a6e7c'], light=L_KEY, sigma=4, lo=0.1, hi=0.85,
            grain=0.15, edge=0.2)
    mic = p.poly([(700, 420), (748, 408), (776, 450), (768, 500), (728, 512), (696, 478)], smooth=True)
    lit = p.model(mic, ['#07080a', '#1a1c22', '#363a44', '#5c6270', '#8c93a2'], light=L_KEY, sigma=14, lo=0.1,
                  hi=0.9, grain=0.2, edge=0.2)
    grid = [[(x, 410), (x - 8, 512)] for x in np.arange(704, 778, 7)]
    p.lines(grid, '#0a0b0e', 1.2, 0.6, 0.6, 0.5, clip=mic, seed=601)
    light_up(p, np.clip(mic + arm, 0, 1), 8, teal=0.45)


def prop_mixer(p):
    shadow(p, 240, 790, 130, 12)
    body = p.poly([(132, 706), (342, 706), (352, 790), (122, 790)])
    p.model(body, ['#05060a', '#101318', '#1e222a', '#30353f', '#474d5a'], light=L_KEY, sigma=14, lo=0.1, hi=0.7,
            grain=0.15, edge=0.2)
    for k in range(7):
        x = 150 + k * 28
        p.line([(x, 724), (x - 1, 778)], 3, '#05060a', 0.9, taper=(0, 0))
        y = 736 + (k * 13) % 34
        p.wash(p.poly([(x - 8, y), (x + 8, y), (x + 8, y + 9), (x - 8, y + 9)]), '#d8d2c6', 1.0, grain=0.1, edge=0.2)
    for k in range(4):
        p.wash(p.ellipse(324, 724 + k * 16, 5, 5), ['#3fd6c2', '#3fd6c2', '#f2cc48', '#e05a3a'][k], 1.0, grain=0.1,
               edge=0.2)


def prop_checklist(p):
    shadow(p, 240, 784, 110, 12)
    pap = p.poly([(160, 712), (326, 710), (318, 790), (150, 790)])
    p.model(pap, PAPER, light=L_KEY, sigma=30, lo=0.45, hi=1.0, grain=0.3, edge=0.2)
    for k in range(5):
        y = 726 + k * 13
        p.line([(170, y - 4), (178, y - 4), (178, y + 4), (170, y + 4), (170, y - 4)], 1.2, '#4a4438', 0.8,
               taper=(0, 0))
        p.line([(186, y), (296 - k * 8, y - 1)], 1.3, '#6a6458', 0.6, taper=(0.1, 0.1))
        if k < 3:
            p.line([(168, y), (173, y + 5), (182, y - 6)], 2.4, '#2f9a5a', 0.9, taper=(0.2, 0.2))
    pen = p.tube([(250, 806), (336, 762)], [8, 8])
    p.model(pen, ['#1e0406', '#4a0c10', '#8a1c22', '#c23a3a', '#ee6c62'], light=L_KEY, sigma=4, lo=0.1, hi=0.9,
            grain=0.1, edge=0.2)


def prop_thumbs(p):
    shadow(p, 240, 786, 120, 12, 0.4)
    for k, (x, y, c) in enumerate([(150, 720, '#c23a3a'), (214, 712, '#2f6896'), (186, 746, '#d4a21a')]):
        p.wash(p.poly([(x, y), (x + 96, y - 2), (x + 98, y + 54), (x + 2, y + 56)]), '#f4ecdc', 1.0, grain=0.2,
               edge=0.2)
        p.wash(p.poly([(x + 6, y + 5), (x + 90, y + 3), (x + 92, y + 50), (x + 8, y + 51)]), c, 0.9, grain=0.3,
               edge=0.2)
        p.wash(p.poly([(x + 12, y + 12), (x + 50, y + 11), (x + 50, y + 22), (x + 12, y + 23)]), '#ffffff', 0.9,
               grain=0.1, edge=0.2)


def prop_box(p):
    shadow(p, 915, 794, 120, 12)
    front = p.poly([(824, 690), (1004, 690), (1004, 792), (824, 792)])
    p.model(front, ['#2a1a0c', '#5a3c1e', '#946836', '#c09050', '#dcb06e'], light=L_KEY, sigma=20, lo=0.1, hi=0.8,
            grain=0.35, edge=0.2)
    flapL = p.poly([(824, 690), (904, 690), (880, 650), (812, 662)])
    flapR = p.poly([(924, 690), (1004, 690), (1018, 660), (948, 648)])
    for f in (flapL, flapR):
        p.model(f, ['#3a2410', '#6e4a24', '#a8783e', '#d2a060', '#eec080'], light=L_KEY, sigma=14, lo=0.3, hi=0.95,
                grain=0.35, edge=0.2)
    p.wash(p.poly([(898, 690), (930, 690), (930, 792), (898, 792)]), '#c8b48a', 0.7, grain=0.3, edge=0.2)


PROPS = {'mug': prop_mug, 'clipboard': prop_clipboard, 'books': prop_books, 'notebook': prop_notebook,
         'magnifier': prop_magnifier, 'papers': lambda p: prop_papers(p, x0=840), 'sketchbook': prop_sketchbook,
         'pencils': prop_pencils, 'photos': prop_photos, 'archive': prop_archive, 'tablet': prop_tablet,
         'mic': prop_mic, 'mixer': prop_mixer, 'checklist': prop_checklist, 'thumbs': prop_thumbs, 'box': prop_box}


def L_desk(p, S):
    desk_base(p)
    for pr in SPEC.get('props', []):
        PROPS[pr](p)


def L_steam(p, S):
    for k in range(3):
        x = 892 + k * 14
        pts = [(x, 650)] + [(x + 10 * np.sin(j * 1.3 + k), 650 - j * 16) for j in range(1, 7)]
        p.line(pts, 7 - k, '#eef3f8', 0.32, taper=(0.3, 0.7), dry=0.3)


# ---------------------------------------------------------------- back: chair, lamp, monitor(s) with role screens
def screen_content(p, quad, kind):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = quad
    def Q(u, v):                      # screen coordinates 0..1 -> canvas
        tx, ty = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u
        bx, by = x3 + (x2 - x3) * u, y3 + (y2 - y3) * u
        return (tx + (bx - tx) * v, ty + (by - ty) * v)
    def box(u0, v0, u1, v1, c, a=0.85):
        p.wash(p.poly([Q(u0, v0), Q(u1, v0), Q(u1, v1), Q(u0, v1)]), c, a, grain=0.15, edge=0.2)
    def line(u0, v, u1, c='#9fd8d0', w=3, a=0.7):
        p.line([Q(u0, v), Q(u1, v)], w, c, a, taper=(0.1, 0.1))
    r = np.random.default_rng(hash(kind) % 1000)
    if kind == 'timeline':
        box(0.06, 0.08, 0.5, 0.52, '#2a6a74'); box(0.54, 0.08, 0.94, 0.52, '#123d47')
        for k, (u, v, w, c) in enumerate([(0.06, 0.6, 0.25, '#e07a5f'), (0.33, 0.6, 0.3, '#f2cc8f'),
                                           (0.1, 0.7, 0.36, '#81b29a'), (0.5, 0.7, 0.2, '#7fb3e8'),
                                           (0.06, 0.8, 0.16, '#c58ad6'), (0.25, 0.8, 0.42, '#81b29a'),
                                           (0.15, 0.9, 0.28, '#3fd6c2')]):
            box(u, v, u + w, v + 0.06, c)
    elif kind == 'kanban':
        for c in range(3):
            box(0.05 + c * 0.31, 0.08, 0.32 + c * 0.31, 0.9, '#0f3842', 0.9)
            for k in range(4 - c):
                box(0.08 + c * 0.31, 0.14 + k * 0.18, 0.29 + c * 0.31, 0.27 + k * 0.18,
                    ['#f2cc8f', '#81b29a', '#e07a5f', '#7fb3e8'][(k + c) % 4], 0.85)
    elif kind in ('document', 'marked'):
        box(0.12, 0.06, 0.88, 0.94, '#dfe8e6', 0.9)
        for k in range(12):
            line(0.18, 0.12 + k * 0.065, 0.82 - r.uniform(0, 0.25), '#4a5a5e', 2.4, 0.7)
        if kind == 'marked':
            for k in (2, 5, 8):
                box(0.18, 0.1 + k * 0.065, 0.6, 0.14 + k * 0.065, '#f2e05a', 0.45)
            for k in (3, 9):
                p.line([Q(0.84, 0.11 + k * 0.065), Q(0.86, 0.13 + k * 0.065), Q(0.9, 0.09 + k * 0.065)], 2.4,
                       '#2f9a5a', 0.9)
    elif kind == 'browser':
        box(0.04, 0.05, 0.96, 0.13, '#164a54'); box(0.1, 0.07, 0.7, 0.11, '#dfe8e6', 0.8)
        for k in range(5):
            line(0.08, 0.22 + k * 0.15, 0.5, '#7fb3e8', 3, 0.85)
            line(0.08, 0.27 + k * 0.15, 0.85, '#9fb8b6', 2, 0.6)
            line(0.08, 0.31 + k * 0.15, 0.7, '#9fb8b6', 2, 0.6)
    elif kind in ('storyboard', 'frames', 'images'):
        cols = ['#2a6a74', '#7a5a3a', '#44661e', '#5a3a6a', '#7a2a2a', '#1d4466']
        for k in range(6):
            u, v = 0.06 + (k % 3) * 0.31, 0.08 + (k // 3) * 0.44
            box(u, v, u + 0.27, v + 0.38, cols[k], 0.9)
            if kind == 'storyboard':
                line(u + 0.02, v + 0.43 - 0.02, u + 0.22, '#cfe0dc', 2, 0.6)
            if kind == 'frames':
                c = '#3fbf7f' if k != 4 else '#e05a3a'
                box(u + 0.2, v + 0.03, u + 0.25, v + 0.1, c, 0.95)
    elif kind == 'canvas':
        box(0.05, 0.06, 0.95, 0.94, '#1a2a3a', 0.9)
        box(0.05, 0.6, 0.95, 0.94, '#2a3a2a', 0.9)
        p.wash(p.ellipse(*Q(0.7, 0.3), 26, 26), '#f2cc8f', 0.9, grain=0.2, edge=0.2)
        p.line([Q(0.1, 0.62), Q(0.3, 0.45), Q(0.5, 0.6), Q(0.7, 0.4), Q(0.92, 0.6)], 4, '#81b29a', 0.8)
    elif kind in ('waveform', 'meters'):
        for k in range(60):
            u = 0.06 + k * 0.0148
            h = 0.06 + 0.3 * abs(np.sin(k * 0.45) * np.sin(k * 0.13)) + r.uniform(0, 0.05)
            box(u, 0.45 - h, u + 0.009, 0.45 + h, '#3fd6c2', 0.85)
        if kind == 'meters':
            for k in range(6):
                hgt = r.uniform(0.2, 0.32)
                box(0.08 + k * 0.15, 0.94 - hgt, 0.16 + k * 0.15, 0.94, '#81b29a' if k % 3 else '#f2cc8f', 0.85)
    elif kind == 'thumbnail':
        box(0.12, 0.1, 0.88, 0.86, '#7a2a2a', 0.9)
        box(0.18, 0.18, 0.55, 0.36, '#f4ecdc', 0.9)
        p.wash(p.ellipse(*Q(0.68, 0.55), 40, 46), '#d8b070', 0.85, grain=0.2, edge=0.2)
    p.glaze(p.poly([Q(0, 0), Q(0.4, 0), Q(0, 0.5)]), '#ffffff', 0.05, 'screen')


def monitor(p, bez, scr, kind):
    stand_x = (bez[0][0] + bez[1][0]) / 2
    shadow(p, stand_x, 652, 90, 10)
    stand = p.poly([(stand_x - 18, bez[3][1] + 4), (stand_x + 18, bez[3][1] + 4), (stand_x + 28, 650),
                    (stand_x - 28, 650)])
    p.model(stand, ['#05060a', '#0f1218', '#1e232c', '#2e3542', '#424b5c'], light=L_KEY, sigma=8, lo=0.1, hi=0.7,
            grain=0.15, edge=0.2)
    p.model(p.poly(bez), ['#020305', '#07090d', '#11151c', '#1d232d', '#2c3542'], light=L_KEY, sigma=20, lo=0.05,
            hi=0.6, grain=0.15, edge=0.2)
    sm = p.poly(scr)
    p.model(sm, ['#04161b', '#07252d', '#0d3a44', '#165563', '#227184'], light=(0.3, -0.2, 0.9), sigma=60, lo=0.25,
            hi=0.8, grain=0.15, edge=0.1)
    screen_content(p, scr, kind)


def L_back(p, S):
    chair = p.poly([(372, 470), (390, 410), (660, 410), (678, 470), (690, 652), (360, 652)], smooth=True)
    p.model(chair, ['#07080c', '#12141c', '#232633', '#383d50', '#4c5268'], light=L_KEY, sigma=60, lo=0.05, hi=0.7,
            grain=0.3, edge=0.3)
    p.lines([[(400, 452), (525, 438), (650, 452)]], '#4a5068', 1.6, 0.6, 0.6, seed=603)
    shadow(p, 215, 672, 80, 14)
    p.model(p.ellipse(215, 664, 62, 16), METAL, light=L_KEY, sigma=12, lo=0.1, hi=0.95, grain=0.15, edge=0.2)
    arm = np.clip(p.tube([(210, 660), (178, 500)], [12, 10]) + p.tube([(178, 500), (290, 352)], [10, 9]), 0, 1)
    p.model(arm, METAL, light=L_KEY, sigma=5, lo=0.1, hi=0.95, grain=0.15, edge=0.2)
    for (x, y) in [(178, 500), (290, 352)]:
        p.model(p.ellipse(x, y, 11, 11), METAL, light=L_KEY, sigma=4, lo=0.05, hi=0.9, grain=0.1, edge=0.2)
    shade = p.poly([(262, 326), (300, 292), (360, 296), (392, 330), (420, 384), (330, 400), (258, 372)], smooth=True)
    p.model(shade, METAL, light=L_KEY, sigma=26, lo=0.05, hi=0.85, grain=0.2, edge=0.3)
    p.wash(p.ellipse(338, 392, 72, 15), '#fff1cf', 1.0, grain=0.05, edge=0.2)
    p.dab(338, 393, 40, '#ffffff', 0.9, ry=8)
    if SPEC.get('monitors', 1) == 2:
        monitor(p, [(700, 400), (900, 382), (900, 572), (700, 562)], [(712, 412), (888, 395), (888, 560),
                (712, 551)], 'images')
        monitor(p, [(870, 372), (1100, 352), (1100, 600), (870, 588)], [(882, 384), (1088, 366), (1088, 586),
                (882, 576)], SPEC['screen'])
    else:
        monitor(p, [(784, 388), (1080, 360), (1080, 622), (784, 608)], [(798, 402), (1066, 377), (1066, 608),
                (798, 594)], SPEC['screen'])


LAYERS = ['back', 'tail', 'body', 'neck', 'earL', 'earR', 'head', 'socket', 'iris', 'lids', 'acc', 'desk',
          'pawL', 'pawR', 'steam']
FN = {'back': L_back, 'tail': L_tail, 'body': L_body, 'earL': L_ear('L'), 'earR': L_ear('R'), 'head': L_head,
      'socket': L_socket, 'iris': L_iris, 'lids': L_lids, 'desk': L_desk, 'pawL': L_arm('L'), 'pawR': L_arm('R'),
      'steam': L_steam}


def run(fn, black):
    p = PastelVignette(W, H, seed=11, keep_stages=False)
    p.paper('#ffffff', tooth=1.0)
    blank = p.C.copy()
    S = CatShapes(p)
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
    C = np.clip((Rc - (1 - a[..., None]) * Pb) / np.maximum(a[..., None], 1e-3), 0, 1)
    return np.dstack([C, a])


def save(img, path):
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8), 'RGBA').save(path)


def main():
    out, aid = sys.argv[1], sys.argv[2]
    SPEC.clear(); SPEC.update(SPECS[aid])
    d = os.path.join(out, aid)
    os.makedirs(d, exist_ok=True)
    want = sys.argv[3:] or LAYERS + ['eyemask']
    made = []
    for name in want:
        t = time.time()
        if name == 'eyemask':
            p = PastelVignette(W, H, seed=11, keep_stages=False); p.paper('#ffffff')
            S = CatShapes(p)
            save(np.dstack([np.ones((H, W, 3), np.float32), blur(S.eyes, 0.8)]), os.path.join(d, 'eyemask.png'))
        elif name == 'acc':
            if not SPEC.get('acc'): continue
            save(layer(ACC[SPEC['acc']]), os.path.join(d, 'acc.png'))
        elif name == 'neck':
            if not SPEC.get('neck'): continue
            save(layer(NECK[SPEC['neck']]), os.path.join(d, 'neck.png'))
        elif name == 'steam':
            if 'mug' not in SPEC.get('props', []): continue
            save(layer(L_steam), os.path.join(d, 'steam.png'))
        else:
            save(layer(FN[name]), os.path.join(d, name + '.png'))
        made.append(name)
        print(f'{aid:12s} {name:8s} {time.time() - t:5.1f}s', flush=True)


if __name__ == '__main__':
    main()
