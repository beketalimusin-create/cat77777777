"""Anatomical cat eyes (v2) on top of paint_cats.py: almond eye with the inner corner low and pointed, the iris filling
almost the whole opening, a semi-dilated oval pupil, limbal ring, collarette, radial fibres, light glowing in the
lower iris, the upper lid's shadow over the top of the iris, a window catchlight and a thin dark lid rim.
python eyes_v2.py OUTDIR agent_id [layer ...]   (same arguments as paint_cats.py)"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import paint_cats as pc
from paint_maya import mir, blur, p_XX, p_YY, MID

# left eye; inner corner (near the nose, larger x) lower and pointed, outer corner higher, upper lid more arched.
# Smaller than v1 and set wider apart: the gap between the eyes is about half an eye width, as in a real cat.
_BASE = [(414, 286), (426, 270), (448, 259), (474, 257), (497, 265), (510, 282), (515, 296), (520, 306),
         (502, 318), (478, 325), (452, 322), (430, 308)]
K = 0.78                      # size against the first draft
CX, CY = 461, 292             # left eye centre
EYE_L = [(round(CX + (x - 467) * K), round(CY + (y - 291) * K)) for x, y in _BASE]
IRIS_R, PUPIL = 39, (12, 25)
CENTRES = [(CX + 1, CY + 1), (int(2 * MID - CX - 1), CY + 1)]

_orig_init = pc.CatShapes.__init__


def _init(self, p):
    _orig_init(self, p)
    self.eyeL_pts, self.eyeR_pts = EYE_L, mir(EYE_L)
    self.eyes = np.maximum(p.poly(EYE_L, smooth=True), p.poly(mir(EYE_L), smooth=True))


pc.CatShapes.__init__ = _init


def L_socket(p, S):
    ramp = pc.EYE[pc.SPEC['eye']]
    for pts in (S.eyeL_pts, S.eyeR_pts):
        m = p.poly(pts, smooth=True)
        # the edge of the eyeball in shadow, not a black hole: a dark tone of the iris colour
        p.wash(m, '#1c1611', 1.0, grain=0.1, edge=0.1)
        p.glaze(m, ramp[0], 0.5, 'multiply')
        # thin dark lid rim (cats have a dark "eyeliner")
        p.line(pts + pts[:1], 4.0, '#140d09', 0.95, taper=(0.0, 0.0))
    # a touch of pink in the inner corners
    for (x, y) in (EYE_L[7], (2 * MID - EYE_L[7][0], EYE_L[7][1])):
        p.dab(x - (2 if x < MID else -2), y - 1, 2.2, '#7a524e', 0.45, soft=0.7)


def L_iris(p, S):
    ramp = pc.EYE[pc.SPEC['eye']]
    xx, yy = p_XX(p), p_YY(p)
    for cx, cy in CENTRES:
        m = p.ellipse(cx, cy, IRIS_R, IRIS_R)
        r = np.hypot(xx - cx, yy - cy)
        # light enters through the cornea and glows in the lower iris, opposite the catchlight
        lit = np.clip(1 - np.hypot(xx - cx - 3, yy - cy - 14) / 44, 0, 1).astype(np.float32)
        p.model(m, ramp, lit=lit, lo=0.12, hi=0.95, grain=0.12, edge=0.25)
        # radial fibres from the pupil to the rim
        field = p.radial(cx, cy, turb=3.0, scale=30, seed=cx)
        p.strands(m, field, (ramp[1], ramp[2], ramp[3]), n=320, length=(10, 24), width=(0.7, 1.1), alpha=0.35,
                  clip=True, seed=cx + 1)
        p.strands(m * (yy > cy - 6), field, (ramp[3],), n=70, length=(6, 14), width=(0.6, 0.9), alpha=0.3,
                  clip=True, seed=cx + 2)
        # collarette: a paler ring just around the pupil
        coll = np.clip(1 - np.abs(r - 18) / 6, 0, 1).astype(np.float32) * m
        p.glaze(blur(coll, 2), ramp[4], 0.35, 'screen')
        # limbal ring: the darker edge of the iris
        limb = np.clip((r - (IRIS_R - 8)) / 8, 0, 1).astype(np.float32) * m
        p.glaze(blur(limb, 1.5), ramp[0], 0.85, 'multiply')
        # semi-dilated oval pupil with rounded ends and a soft edge
        p.wash(blur(p.ellipse(cx, cy + 1, *PUPIL), 1.6), '#060404', 1.0, grain=0.04, edge=0.1)
        # the upper lid shades the top of the iris (wide band, so it still covers when the iris looks around)
        band = (np.clip((cy + 3 - yy) / 28, 0, 1) ** 1.3).astype(np.float32) * (np.abs(xx - cx) < 75)
        p.wash(blur(band, 5), '#0b0705', 0.78, grain=0.03, edge=0.0)
        # catchlight: a soft window shape up and to the left, plus a faint second light low right
        win = p.poly([(cx - 16, cy - 14), (cx - 9, cy - 15), (cx - 7, cy - 9), (cx - 14, cy - 7)], smooth=True)
        p.wash(blur(win, 0.7), '#ffffff', 0.95, grain=0.0, edge=0.0)
        p.dab(cx - 4, cy - 15, 1.8, '#ffffff', 0.85, soft=0.3)
        p.dab(cx + 11, cy + 14, 2.0, '#f4fbff', 0.5, soft=0.5)
        # a faint wet gloss arc over the lower cornea
        arc = np.clip(1 - np.abs(r - (IRIS_R - 5)) / 2.2, 0, 1).astype(np.float32) * (yy > cy + 11) * m
        p.glaze(blur(arc, 1.2), '#ffffff', 0.25, 'screen')


def L_lids(p, S):
    col = '#120c09' if pc.SPEC['base'] is not pc.BLACK else '#3a3030'
    for pts in (S.eyeL_pts, S.eyeR_pts):
        # closed eye: a gentle curve from the outer corner to the low inner corner
        outer, inner = pts[0], pts[7]
        mx = (outer[0] + inner[0]) / 2
        p.line([(outer[0] + (4 if outer[0] < inner[0] else -4), outer[1] + 2), (mx, CY + 17),
                (inner[0] + (-3 if outer[0] < inner[0] else 3), inner[1])], 4.0, col, 0.95, taper=(0.3, 0.3))


pc.FN['socket'], pc.FN['iris'], pc.FN['lids'] = L_socket, L_iris, L_lids

if __name__ == '__main__':
    pc.main()
