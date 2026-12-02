"""Builds landing/src/assets from the app's painted cats and a finished demo project.
Run: python landing/tools/prep_assets.py <demo project dir>
Cats come from app/src/renderer/public/cats (code-painted, see scratch/catrig). Video frames come
from a real project the app made (Uruk, 2026-11-27)."""
import os, sys, json, subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = os.path.join(os.path.dirname(ROOT), 'app', 'src', 'renderer', 'public')
OUT = os.path.join(ROOT, 'src', 'assets')
PROJ = sys.argv[1]

cats = json.load(open(os.path.join(APP, 'cats', 'cats.json'), encoding='utf8'))
for role, layers in cats.items():
    d = os.path.join(OUT, 'cats', role)
    os.makedirs(d, exist_ok=True)
    for name in layers + ['eyemask']:
        src = os.path.join(APP, 'cats', role, name + '.webp')
        if not os.path.exists(src):
            src = src[:-5] + '.png'
        im = Image.open(src).convert('RGBA').resize((400, 300), Image.LANCZOS)
        im.save(os.path.join(d, name + '.webp'), 'WEBP', quality=80, method=6)
json.dump(cats, open(os.path.join(OUT, 'cats', 'cats.json'), 'w'), separators=(',', ':'))

bg = Image.open(os.path.join(APP, 'office', 'bg.webp')).convert('RGB')
bg.resize((1600, 900), Image.LANCZOS).save(os.path.join(OUT, 'office.webp'), 'WEBP', quality=72, method=6)
bg.resize((800, 450), Image.LANCZOS).save(os.path.join(OUT, 'office-s.webp'), 'WEBP', quality=70, method=6)


def ff(*a):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)


out = os.path.join(PROJ, 'out')
# the vertical Short, first 18 s only (later it shows an unrelated book cover)
ff('-i', os.path.join(out, 'short.mp4'), '-t', '18', '-an', '-vf', 'scale=540:960', '-c:v', 'libx264',
   '-crf', '27', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', os.path.join(OUT, 'short.mp4'))
ff('-ss', '0.5', '-i', os.path.join(out, 'short.mp4'), '-frames:v', '1', '-vf', 'scale=540:960', '-q:v', '4',
   os.path.join(OUT, 'short-poster.jpg'))
# frames of the long video
vid = os.path.join(out, 'video.mp4')
for t, name in [(13, 'f-tablet'), (138, 'f-city')]:
    tmp = os.path.join(OUT, name + '.png')
    ff('-ss', str(t), '-i', vid, '-frames:v', '1', tmp)
    Image.open(tmp).convert('RGB').resize((1200, 675), Image.LANCZOS).save(tmp[:-4] + '.webp', 'WEBP', quality=76)
    os.remove(tmp)
for n in ('A', 'B'):
    Image.open(os.path.join(out, f'thumb_{n}.png')).convert('RGB').resize((640, 360), Image.LANCZOS) \
        .save(os.path.join(OUT, f'thumb-{n}.webp'), 'WEBP', quality=78)
# a voice line for the waveform (decoded in the page)
total = 0
for dp, _, fs in os.walk(OUT):
    total += sum(os.path.getsize(os.path.join(dp, f)) for f in fs)
print('assets', round(total / 1024), 'KB')
