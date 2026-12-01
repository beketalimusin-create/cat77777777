"""App icon, installer artwork and Store tiles from the painted cats.
python make_brand.py"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

CAT = 'cats/producer'
APP = r'C:\AgentStudio\app'


def head_portrait(src=CAT):
    m = np.array(Image.open(f'{src}/eyemask.png'))[..., 3] / 255.
    c = Image.new('RGBA', (1200, 900), (0, 0, 0, 0))
    for n in ['body', 'earL', 'earR', 'head', 'socket', 'iris', 'acc']:
        p = f'{src}/{n}.png'
        if not os.path.exists(p): continue
        im = Image.open(p).convert('RGBA')
        if n == 'iris':
            a = np.array(im).astype(np.float32); a[..., 3] *= m; im = Image.fromarray(a.astype(np.uint8))
        c.alpha_composite(im)
    return c


def radial_bg(w, h, inner=(46, 60, 96), outer=(8, 10, 20), cx=0.45, cy=0.4):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    d = np.clip(np.hypot((xx / w - cx) / 0.75, (yy / h - cy) / 0.75), 0, 1)
    rgb = np.array(inner)[None, None] * (1 - d[..., None]) + np.array(outer)[None, None] * d[..., None]
    return Image.fromarray(rgb.astype(np.uint8), 'RGB').convert('RGBA')


def rounded(im, r):
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.size[0] - 1, im.size[1] - 1), r, fill=255)
    out = Image.new('RGBA', im.size, (0, 0, 0, 0)); out.paste(im, (0, 0), mask)
    return out


def glow(size, color, cx, cy, r, a=0.55):
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    g = np.clip(1 - np.hypot(xx - cx, yy - cy) / r, 0, 1) ** 2 * a
    return Image.fromarray(np.dstack([np.broadcast_to(np.array(color, np.float32), (h, w, 3)), g * 255]).astype(np.uint8), 'RGBA')


def icon(head):
    S = 1024
    bg = radial_bg(S, S)
    bg.alpha_composite(glow((S, S), (255, 180, 104), S * 0.2, S * 0.35, S * 0.7, 0.35))
    bg.alpha_composite(glow((S, S), (63, 224, 204), S * 0.9, S * 0.5, S * 0.6, 0.3))
    face = head.crop((300, 40, 750, 490)).resize((int(S * 0.98), int(S * 0.98)), Image.LANCZOS)
    sh = Image.new('RGBA', face.size, (0, 0, 0, 0)); sh.putalpha(face.split()[3].filter(ImageFilter.GaussianBlur(18)).point(lambda v: v * 0.6))
    bg.alpha_composite(sh, (int(S * 0.01) + 10, int(S * 0.04) + 18))
    bg.alpha_composite(face, (int(S * 0.01), int(S * 0.04)))
    ic = rounded(bg, int(S * 0.22))
    return ic


def main():
    head = head_portrait()
    ic = icon(head)
    ic.resize((512, 512), Image.LANCZOS).save(os.path.join(APP, 'build', 'icon.png'))
    ic.resize((512, 512), Image.LANCZOS).save(os.path.join(APP, 'resources', 'icon.png'))
    ic.resize((256, 256), Image.LANCZOS).save(os.path.join(APP, 'build', 'icon.ico'),
                                               sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    ic.resize((1024, 1024), Image.LANCZOS).save('icon_1024.png')
    # Store tiles (appx): transparent-friendly square logos and a wide tile
    ax = os.path.join(APP, 'build', 'appx'); os.makedirs(ax, exist_ok=True)
    for name, (w, h) in {'StoreLogo.png': (50, 50), 'Square44x44Logo.png': (44, 44), 'Square150x150Logo.png': (150, 150),
                         'Square310x310Logo.png': (310, 310), 'LargeTile.png': (310, 310), 'SmallTile.png': (71, 71)}.items():
        ic.resize((w, h), Image.LANCZOS).save(os.path.join(ax, name))
    wide = radial_bg(620, 300)
    wide.alpha_composite(glow((620, 300), (255, 180, 104), 120, 120, 380, 0.3))
    f = head.crop((300, 40, 750, 490)).resize((300, 300), Image.LANCZOS)
    wide.alpha_composite(f, (10, 8))
    d = ImageDraw.Draw(wide)
    font = ImageFont.truetype(r'C:\Windows\Fonts\segoeuib.ttf', 40)
    small = ImageFont.truetype(r'C:\Windows\Fonts\segoeui.ttf', 22)
    d.text((318, 104), 'The Smartest', font=font, fill=(244, 238, 228))
    d.text((318, 150), 'Cat AI', font=font, fill=(255, 140, 100))
    d.text((320, 204), 'AI video team', font=small, fill=(170, 180, 200))
    wide.convert('RGB').resize((310, 150), Image.LANCZOS).save(os.path.join(ax, 'Wide310x150Logo.png'))
    # NSIS installer: sidebar 164x314 (welcome / finish pages), header 150x57 (inner pages)
    office = Image.open('office_bg.png').convert('RGBA')
    sb = office.crop((1210, 60, 1210 + 330, 60 + 632)).resize((164, 314), Image.LANCZOS)
    sb.alpha_composite(Image.new('RGBA', sb.size, (6, 8, 16, 90)))
    cat = head.crop((300, 30, 750, 560)).resize((176, 207), Image.LANCZOS)
    sb.alpha_composite(cat, (-6, 314 - 207 + 6))
    d = ImageDraw.Draw(sb)
    f1 = ImageFont.truetype(r'C:\Windows\Fonts\segoeuib.ttf', 18)
    d.text((12, 16), 'The Smartest', font=f1, fill=(244, 238, 228))
    d.text((12, 38), 'Cat AI', font=f1, fill=(255, 140, 100))
    sb.convert('RGB').save(os.path.join(APP, 'build', 'installerSidebar.bmp'))
    sb.convert('RGB').save(os.path.join(APP, 'build', 'uninstallerSidebar.bmp'))
    hd = Image.new('RGBA', (150, 57), (255, 255, 255, 255))
    cf = head.crop((330, 60, 720, 450)).resize((60, 60), Image.LANCZOS)
    hd.alpha_composite(cf, (90, -2))
    hd.convert('RGB').save(os.path.join(APP, 'build', 'installerHeader.bmp'))
    ic.resize((256, 256), Image.LANCZOS).save('preview_icon.png')
    sb.convert('RGB').resize((328, 628), Image.LANCZOS).save('preview_sidebar.png')
    print('ok')


if __name__ == '__main__':
    main()
