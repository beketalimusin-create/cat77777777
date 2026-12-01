import sys, numpy as np
from PIL import Image
def portrait(d, crop=(305, 50, 745, 490), size=440):
    have = {}
    import os
    for f in os.listdir(d):
        if f.endswith('.png'): have[f[:-4]] = Image.open(os.path.join(d, f)).convert('RGBA')
    m = np.array(have['eyemask'])[..., 3] / 255.
    pc = Image.new('RGBA', (1200, 900), (38, 38, 46, 255))
    for n in ['tail', 'body', 'neck', 'earL', 'earR', 'head', 'socket', 'iris', 'acc']:
        if n not in have: continue
        im = have[n]
        if n == 'iris':
            a = np.array(im).astype(np.float32); a[..., 3] *= m; im = Image.fromarray(a.astype(np.uint8))
        pc.alpha_composite(im)
    return pc.crop(crop).resize((size, size), Image.LANCZOS)
if __name__ == '__main__':
    out = sys.argv[1]; pairs = sys.argv[2:]
    rows = []
    for a in pairs:
        rows.append((portrait(f'cats/{a}'), portrait(f'cats_v2/{a}')))
    S = 440
    sheet = Image.new('RGB', (S * 2 + 30, S * len(rows) + 50), (24, 24, 30))
    from PIL import ImageDraw, ImageFont
    dr = ImageDraw.Draw(sheet)
    try: f = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 30)
    except: f = None
    dr.text((S // 2 - 40, 8), 'БЫЛО', fill=(220, 220, 220), font=f)
    dr.text((S + 30 + S // 2 - 50, 8), 'СТАЛО', fill=(255, 200, 120), font=f)
    for k, (a, b) in enumerate(rows):
        sheet.paste(a.convert('RGB'), (0, 50 + k * S)); sheet.paste(b.convert('RGB'), (S + 30, 50 + k * S))
    sheet.save(out)
