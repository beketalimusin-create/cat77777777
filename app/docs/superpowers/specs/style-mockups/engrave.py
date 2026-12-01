"""Mockup for the "painted" look: aged paper, the real photo turned into a line engraving, a watercolour wash.
python -I engrave.py   (writes paper.png and engraving.png next to this file)"""
import os
import numpy as np
from PIL import Image, ImageFilter

D = os.path.dirname(os.path.abspath(__file__))
W, H = 1920, 1080
rng = np.random.default_rng(3)


def noise(h, w, scale, octaves=4, seed=0):
    r = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        s = max(2, int(scale / 2 ** o))
        g = r.random((h // s + 2, w // s + 2)).astype(np.float32)
        g = np.array(Image.fromarray((g * 255).astype(np.uint8)).resize((w + 2 * s, h + 2 * s), Image.BICUBIC), np.float32) / 255
        out += amp * g[s:s + h, s:s + w]
        tot += amp
        amp *= 0.5
    return out / tot


# ---- aged paper: warm base, fibre noise, foxing spots, darker edges
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
base = np.array([0.93, 0.87, 0.74], np.float32)
n1 = noise(H, W, 220, 5, 1)
n2 = noise(H, W, 8, 2, 2)
edge = np.clip(np.hypot((xx - W / 2) / (W * 0.62), (yy - H / 2) / (H * 0.62)), 0, 1) ** 2.2
tone = 1 - 0.10 * n1 - 0.05 * n2 - 0.30 * edge
paper = base[None, None, :] * tone[..., None]
for _ in range(26):  # foxing
    cx, cy, r = rng.uniform(0, W), rng.uniform(0, H), rng.uniform(4, 26)
    d = np.hypot(xx - cx, yy - cy) / r
    spot = 0.16 * np.clip(1 - d, 0, 1) ** 1.5
    paper *= 1 - spot[..., None] * np.array([0.45, 0.7, 1.0])[None, None, :]

# ---- watercolour wash under the ship: a cold sea with a dry, granular edge
wash_mask = np.clip((noise(H, W, 160, 4, 5) * 1.6 - 0.35) * 2.2, 0, 1) * np.clip((yy - 560) / 120, 0, 1) * np.clip((930 - yy) / 90, 0, 1) * np.clip((1240 - xx) / 160, 0, 1) * np.clip((xx - 80) / 160, 0, 1)
wash_mask = np.array(Image.fromarray((wash_mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), np.float32) / 255
gran = 0.75 + 0.5 * noise(H, W, 3, 1, 6)
sea = np.array([0.42, 0.55, 0.62], np.float32)
a = (wash_mask * 0.55 * gran)[..., None]
paper = paper * (1 - a) + (paper * sea[None, None, :] * 1.05) * a
# a darker drying ring at the edge of the wash
ring = np.clip(wash_mask - np.array(Image.fromarray((wash_mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6)), np.float32) / 255, 0, 1) * 3
paper *= (1 - 0.25 * ring)[..., None]
Image.fromarray((np.clip(paper, 0, 1) * 255).astype(np.uint8)).save(os.path.join(D, 'paper.png'))

# ---- engraving: horizontal line screen whose thickness follows the darkness, plus contour lines
src = Image.open(os.path.join(D, 'img', 'h3.jpg')).convert('L')
TW, TH = 1240, 760
src = src.resize((TW, int(src.height * TW / src.width)), Image.LANCZOS)
top = int(src.height * 0.16)
src = src.crop((0, top, TW, top + TH))
g = np.array(src, np.float32) / 255
g = np.clip((g - 0.08) / 0.85, 0, 1)
dark = 1 - np.array(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
ty, tx = np.mgrid[0:TH, 0:TW].astype(np.float32)
# lines bend a little with the tone, like a burin following the form
phase = ty + 2.5 * np.sin(tx / 37.0) + 6 * dark
period = 5.0
lines = np.abs(((phase / period) % 1.0) - 0.5) * 2  # 0 at the line centre, 1 between lines
ink = np.clip((dark * 1.15 - lines) * 4, 0, 1)
# cross-hatching in the deepest shadows
phase2 = (tx + ty) / 1.414
lines2 = np.abs(((phase2 / 6.0) % 1.0) - 0.5) * 2
ink = np.maximum(ink, np.clip((dark - 0.62) * 3 - lines2, 0, 1) * 0.9)
# contours
ed = np.array(Image.fromarray((g * 255).astype(np.uint8)).filter(ImageFilter.FIND_EDGES).filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
ink = np.maximum(ink, np.clip(ed * 3 - 0.25, 0, 1) * 0.85)
# fade the plate out at its edges, like an unfinished print
fade = np.clip(np.minimum.reduce([tx / 60, (TW - tx) / 60, ty / 50, (TH - ty) / 50]), 0, 1)
fade *= np.clip(0.75 + 0.5 * noise(TH, TW, 60, 3, 8), 0, 1)
ink *= fade
col = np.array([0.20, 0.12, 0.07], np.float32)
rgba = np.dstack([np.broadcast_to(col, (TH, TW, 3)), ink * 0.92])
Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA').save(os.path.join(D, 'engraving.png'))
print('ok')
