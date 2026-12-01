"""python -I grid_ab.py out.png dirA dirB  -- all cats: before | after pairs, 3 pairs per row"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw, ImageFont
from preview_v2 import portrait
out, A, B = sys.argv[1:4]
aids = ['producer', 'researcher', 'writer', 'factchecker', 'storyboarder', 'archivist', 'artist', 'narrator', 'sound',
        'editor', 'inspector', 'packager']
S, G, COLS = 300, 16, 3
crop = (330, 110, 720, 500)
rows = (len(aids) + COLS - 1) // COLS
W = COLS * (2 * S + G) + (COLS - 1) * 24
sheet = Image.new('RGB', (W, rows * (S + 34) + 10), (24, 24, 30))
dr = ImageDraw.Draw(sheet)
f = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 20)
for k, a in enumerate(aids):
    r, c = divmod(k, COLS)
    x, y = c * (2 * S + G + 24), r * (S + 34) + 30
    dr.text((x, y - 26), f'{a}: было / стало', fill=(220, 220, 220), font=f)
    sheet.paste(portrait(f'{A}/{a}', crop, S).convert('RGB'), (x, y))
    sheet.paste(portrait(f'{B}/{a}', crop, S).convert('RGB'), (x + S + G, y))
sheet.save(out)
