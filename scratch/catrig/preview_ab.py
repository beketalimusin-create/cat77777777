"""python -I preview_ab.py out.png dirA dirB aid [aid ...]  -- side-by-side portraits, БЫЛО (dirA) / СТАЛО (dirB)"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw, ImageFont
from preview_v2 import portrait
out, A, B = sys.argv[1:4]; aids = sys.argv[4:]
S = 540
crop = (330, 110, 720, 500)
sheet = Image.new('RGB', (S * 2 + 30, S * len(aids) + 50), (24, 24, 30))
dr = ImageDraw.Draw(sheet)
f = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 30)
dr.text((S // 2 - 40, 8), 'БЫЛО', fill=(220, 220, 220), font=f)
dr.text((S + 30 + S // 2 - 50, 8), 'СТАЛО', fill=(255, 200, 120), font=f)
for k, a in enumerate(aids):
    sheet.paste(portrait(f'{A}/{a}', crop, S).convert('RGB'), (0, 50 + k * S))
    sheet.paste(portrait(f'{B}/{a}', crop, S).convert('RGB'), (S + 30, 50 + k * S))
sheet.save(out)
