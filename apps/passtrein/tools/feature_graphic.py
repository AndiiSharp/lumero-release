"""Feature-Grafik Google Play 1024x500, RGB ohne Alpha. Basis: make_assets.py-Ausgabe + Text.
Aufruf: python -I tools/feature_graphic.py <base.png> <out.png>"""
import sys, os
from PIL import Image, ImageDraw, ImageFont


def font(size, bold=True):
    names = ('segoeuib.ttf', 'arialbd.ttf') if bold else ('segoeui.ttf', 'arial.ttf')
    for n in names:
        p = 'C:/Windows/Fonts/' + n
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


base = Image.open(sys.argv[1]).convert('RGB').resize((1024, 500))
d = ImageDraw.Draw(base)
X = 500  # rechts neben dem Icon der Basisgrafik
d.text((X, 130), 'Passt das Möbel', font=font(56), fill=(244, 242, 238))
d.text((X, 198), 'dahin?', font=font(56), fill=(244, 242, 238))
d.text((X, 295), 'Nische messen. Möbel prüfen.', font=font(28, False), fill=(214, 228, 222))
d.text((X, 335), 'Zentimeter wissen.', font=font(28, False), fill=(214, 228, 222))
base.save(sys.argv[2])
print(sys.argv[2], base.size, base.mode)
