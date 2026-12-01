"""The shared office backdrop: a night studio. Big window with the city at night, a moon, string lights,
shelves with books and plants, a warm wooden floor. Painted in code with claude-drawing PastelVignette.
python office_bg.py out.png"""
import os, sys
sys.path.insert(0, r'C:\Users\Админ\.claude\skills\claude-drawing\lib')
import numpy as np
from PIL import Image
from core import blur, smoothstep, noise2d, fbm1d
from pastelvignette import PastelVignette

W, H = 1920, 1080
p = PastelVignette(W, H, seed=21, keep_stages=False)
p.paper('#ffffff')
yy, xx = [a.astype(np.float32) for a in np.mgrid[0:H, 0:W]]
full = np.ones((H, W), np.float32)
L = (-0.5, -0.6, 0.6)
FLOOR_Y = 760

# wall: deep navy plaster, warmer toward the lamps
wv = np.clip(0.5 - 0.35 * np.abs(yy - 420) / 600 + 0.1 * noise2d(H, W, 260, 3, 1), 0, 1)
p.model(full, ['#04050a', '#0a0e1a', '#141b30', '#21304c', '#33476a'], lit=wv, lo=0.0, hi=0.85, grain=0.3, edge=0)
p.strokes(full * smoothstep(FLOOR_Y + 10, FLOOR_Y - 10, yy), p.flow(-30, 10, 320, seed=2),
          (['#070a14', '#0e1428', '#1a2340', '#28365a'], wv), (80, 200), (16, 34), 0.6, pressure=0.6, alpha=0.3,
          streak=0.4, seed=3)

# window: city at night through three tall panes
WX0, WX1, WY0, WY1 = 300, 1620, 70, 520
win = p.rect(WX0, WY0, WX1, WY1)
sky = np.clip((yy - WY0) / (WY1 - WY0), 0, 1)
p.model(win, ['#060818', '#0c1430', '#1a2850', '#2e3f6e', '#4a5c8c'], lit=sky * 0.9, lo=0.0, hi=0.9, grain=0.2,
        edge=0.2)
r = np.random.default_rng(4)
for _ in range(220):                                        # stars
    x, y = r.uniform(WX0, WX1), r.uniform(WY0, WY0 + 220)
    p.dab(x, y, r.uniform(0.8, 2.0), '#eef2ff', r.uniform(0.3, 0.9), soft=0.4)
p.dab(1380, 160, 46, '#fff6dc', 0.95, soft=0.15)            # moon
p.glaze(np.clip(1 - np.hypot(xx - 1380, yy - 160) / 260, 0, 1) ** 2 * win, '#b8c8ff', 0.25, 'screen')
p.dab(1366, 150, 10, '#e8dcc0', 0.35, soft=0.6)
p.dab(1394, 174, 7, '#e8dcc0', 0.3, soft=0.6)
# skyline: three depths of towers with lit windows
for depth, (base, hmin, hmax, col, wcol, wn) in enumerate([
        (WY1, 90, 220, ['#0a0f22', '#111a36', '#1a2546', '#24304e', '#2e3a5a'], '#ffd890', 0.10),
        (WY1, 60, 160, ['#05081a', '#0a1028', '#121a36', '#1a2442', '#222e4c'], '#ffcf7a', 0.16),
        (WY1, 30, 110, ['#020410', '#05081a', '#0a0f24', '#10162e', '#161e38'], '#ffc060', 0.22)]):
    x = WX0
    while x < WX1:
        w = r.uniform(50, 130) * (1 - depth * 0.15)
        h = r.uniform(hmin, hmax)
        b = p.rect(x, base - h, x + w, base)
        p.model(b * win, col, light=L, sigma=20, lo=0.1, hi=0.7, grain=0.2, edge=0.1)
        for wy in np.arange(base - h + 10, base - 6, 14):
            for wx in np.arange(x + 6, x + w - 6, 12):
                if r.random() < wn:
                    p.wash(p.rect(wx, wy, wx + 6, wy + 7) * win, wcol, r.uniform(0.5, 0.95), grain=0.1, edge=0.1)
        if r.random() < 0.15:
            p.dab(x + w / 2, base - h - 6, 3, '#ff5040', 0.9, soft=0.3)
        x += w + r.uniform(4, 30)
p.glaze(win * smoothstep(WY1 - 120, WY1, yy), '#3a4a7a', 0.25, 'screen')      # city glow on the horizon
# window frame and mullions
frame = np.clip(p.rect(WX0 - 16, WY0 - 16, WX1 + 16, WY1 + 22) - p.rect(WX0, WY0, WX1, WY1), 0, 1)
for mx in (WX0 + (WX1 - WX0) / 3, WX0 + 2 * (WX1 - WX0) / 3):
    frame = np.maximum(frame, p.rect(mx - 9, WY0, mx + 9, WY1))
frame = np.maximum(frame, p.rect(WX0, 300, WX1, 312))
p.model(frame, ['#05060a', '#0e1018', '#1c2030', '#2c3246', '#3e465e'], light=L, sigma=10, lo=0.1, hi=0.7,
        grain=0.25, edge=0.2)
p.wash(p.rect(WX0 - 30, WY1 + 16, WX1 + 30, WY1 + 34), '#1a1410', 1.0, grain=0.3, edge=0.2)   # sill
p.glaze(win, '#9fb4ff', 0.04, 'screen')
for k in range(4):                                        # faint reflections on the glass
    x0 = WX0 + 120 + k * 330
    p.line([(x0, WY0 + 30), (x0 + 120, WY1 - 60)], 18, '#ffffff', 0.035, taper=(0.4, 0.4))

# string lights across the top of the window
pts = [(WX0 - 60 + i * 26, WY0 - 4 + 46 * np.sin(np.pi * ((i * 26) % 330) / 330)) for i in range(int((WX1 - WX0 + 120) / 26))]
p.line(pts, 2.2, '#0a0a0c', 0.9, taper=(0, 0))
for i, (x, y) in enumerate(pts[1::2]):
    c = ['#ffcf7a', '#ffb468', '#fff0c0'][i % 3]
    p.glaze(np.clip(1 - np.hypot(xx - x, yy - y - 8) / 34, 0, 1) ** 2, c, 0.45, 'screen')
    p.dab(x, y + 8, 5.5, c, 0.95, soft=0.3)

# shelves at both sides with books and plants
def shelf(x0, x1, y):
    p.glaze(blur(p.rect(x0, y + 8, x1, y + 24), 6), '#000000', 0.5, 'normal')
    p.model(p.rect(x0, y, x1, y + 12), ['#1a0e06', '#3a2212', '#62401e', '#8a5e30', '#b07e44'], light=L, sigma=6,
            lo=0.2, hi=0.9, grain=0.3, edge=0.2)
    x = x0 + 10
    rr = np.random.default_rng(int(x0 + y))
    while x < x1 - 20:
        if rr.random() < 0.18:
            pot = p.poly([(x, y), (x + 34, y), (x + 30, y - 30), (x + 4, y - 30)])
            p.model(pot, ['#2a1208', '#5a2a14', '#94502a', '#c0743e', '#e09a5e'], light=L, sigma=8, lo=0.2, hi=0.9,
                    grain=0.3, edge=0.2)
            for k in range(9):
                a = np.deg2rad(-90 + rr.uniform(-60, 60))
                L_ = rr.uniform(26, 50)
                p.leaf((x + 17, y - 30), (x + 17 + np.cos(a) * L_, y - 30 + np.sin(a) * L_), rr.uniform(10, 15),
                       ['#0a1a0e', '#163a1c', '#2a6230', '#4a8c44', '#7ab866'], light=L, seed=int(x + k))
            x += 46
        else:
            w = rr.uniform(14, 24); h = rr.uniform(46, 70)
            ramp = [['#1a0606', '#3e0e0e', '#7a2020', '#a83a32', '#cc5a4a'], ['#05101a', '#0d2438', '#1d4466',
                    '#2f6896', '#4c8cbc'], ['#101806', '#24380e', '#44661e', '#669030', '#8ab84a'],
                    ['#1a1404', '#3e300c', '#7a6020', '#a88a32', '#ccae4a'], ['#141414', '#2e2e30', '#56565a',
                    '#808086', '#a8a8b0']][rr.integers(5)]
            lean = rr.uniform(-4, 4) if rr.random() < 0.15 else 0
            b = p.poly([(x, y), (x + w, y), (x + w + lean, y - h), (x + lean, y - h)])
            p.model(b, ramp, light=L, sigma=6, lo=0.15, hi=0.85, grain=0.25, edge=0.2)
            p.line([(x + 3 + lean * 0.5, y - h * 0.5), (x + w - 3 + lean * 0.5, y - h * 0.5)], 2, '#d8b860', 0.6,
                   taper=(0, 0))
            x += w + rr.uniform(1, 4)

for y in (250, 420, 590):
    shelf(30, 250, y)
    shelf(1670, 1890, y)

# floor: warm boards in perspective, a soft reflection of the window
fl = p.rect(0, FLOOR_Y, W, H)
fv = np.clip(0.25 + 0.5 * (yy - FLOOR_Y) / (H - FLOOR_Y), 0, 1)
p.model(fl, ['#120904', '#2a170b', '#4a2c16', '#704626', '#986236'], lit=fv, lo=0.0, hi=0.75, grain=0.3, edge=0.1)
VPX = W / 2
for k in range(-14, 15):
    xb = VPX + k * 150
    p.line([(VPX + k * 22, FLOOR_Y), (xb, H)], 2, '#0a0503', 0.55, taper=(0, 0))
p.strokes(fl, p.field(lambda x, y: np.degrees(np.arctan2(y - FLOOR_Y + 300, x - VPX)) ), (
    ['#1e1008', '#3a2210', '#5e3a1c', '#80542a'], fv), (80, 220), (3, 7), 1.0, pressure=0.7, alpha=0.35,
    streak=0.6, seed=9)
p.glaze(fl * np.clip(1 - np.abs(xx - 960) / 760, 0, 1) * smoothstep(H, FLOOR_Y, yy), '#3a4a7a', 0.22, 'screen')
p.glaze(p.rect(0, FLOOR_Y - 6, W, FLOOR_Y + 8), '#000000', 0.55, 'multiply')
p.model(p.rect(0, FLOOR_Y - 26, W, FLOOR_Y), ['#06060a', '#0e0f16', '#1a1c26', '#282b38', '#3a3e4e'], light=L,
        sigma=10, lo=0.2, hi=0.6, grain=0.25, edge=0.1)                      # skirting board
# vignette
p.glaze(np.clip(np.hypot((xx - 960) / 1100, (yy - 520) / 760), 0, 1) ** 2, '#000000', 0.55, 'multiply')

Image.fromarray((np.clip(p.C, 0, 1) * 255).astype(np.uint8)).save(sys.argv[1] if len(sys.argv) > 1 else 'office_bg.png')
print('ok')
