"""Erzeugt das eigene App-Icon von "Passt rein" (Nische mit Maßlinie + Möbelblock) und abgeleitete Grafiken.
Nur PIL, keine Fremd-Assets. Aufruf: python -I tools/make_assets.py <assets-ordner> [<store-ordner>]"""
import sys, os
from PIL import Image, ImageDraw

TEAL = (23, 84, 74)
CREAM = (244, 242, 238)
AMBER = (232, 163, 61)
GREEN = (221, 241, 228)
SS = 4  # Supersampling


def glyph(d: ImageDraw.ImageDraw, cx: float, cy: float, s: float, line=CREAM, block=AMBER):
    """Zeichnet das Motiv zentriert um (cx, cy); s = Skalierung, Basis 1024er Raster."""
    def P(x, y):
        return (cx + (x - 512) * s, cy + (y - 512) * s)
    w = 34 * s
    # Nische: links, Boden, rechts (oben offen)
    d.line([P(250, 330), P(250, 760), P(774, 760), P(774, 330)], fill=line, width=int(w), joint='curve')
    for x in (250, 774):
        r = w / 2
        px, py = P(x, 330)
        d.ellipse([px - r, py - r, px + r, py + r], fill=line)
    # Möbelblock passt hinein
    x0, y0 = P(318, 446)
    x1, y1 = P(706, 743)
    d.rounded_rectangle([x0, y0, x1, y1], radius=int(22 * s), fill=block)
    # Maßlinie oben mit Endmarken
    lw = int(22 * s)
    a, b = P(318, 300), P(706, 300)
    d.line([a, b], fill=block, width=lw)
    for (px, py) in (a, b):
        d.line([(px, py - 44 * s), (px, py + 44 * s)], fill=block, width=lw)
    # Haken im Block
    d.line([P(430, 590), P(492, 650), P(604, 520)], fill=TEAL, width=int(40 * s), joint='curve')


def render(size, bg, scale, rounded=False, transparent=False):
    S = size * SS
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0) if transparent else bg + (255,))
    d = ImageDraw.Draw(img)
    glyph(d, S / 2, S / 2, scale * S / 1024)
    return img.resize((size, size), Image.LANCZOS)


def main():
    out = sys.argv[1]
    store = sys.argv[2] if len(sys.argv) > 2 else None
    os.makedirs(out, exist_ok=True)
    render(1024, TEAL, 1.0).convert('RGB').save(os.path.join(out, 'icon.png'))
    # Android adaptive: Motiv in der sicheren Zone (66 %), Hintergrundfarbe kommt aus app.json
    render(1024, TEAL, 0.62, transparent=True).save(os.path.join(out, 'adaptive-foreground.png'))
    # Splash: Motiv auf heller Fläche in Teal-Kachel
    S = 1024 * SS
    sp = Image.new('RGB', (S, S), CREAM)
    d = ImageDraw.Draw(sp)
    k = 200 * SS
    d.rounded_rectangle([S / 2 - k, S / 2 - k, S / 2 + k, S / 2 + k], radius=90 * SS, fill=TEAL)
    glyph(d, S / 2, S / 2, 0.36 * SS)
    sp.resize((1024, 1024), Image.LANCZOS).save(os.path.join(out, 'splash.png'))
    if store:
        os.makedirs(os.path.join(store, 'apple'), exist_ok=True)
        os.makedirs(os.path.join(store, 'google'), exist_ok=True)
        render(1024, TEAL, 1.0).convert('RGB').save(os.path.join(store, 'apple', 'AppIcon-1024.png'))  # ohne Alpha
        render(512, TEAL, 1.0).save(os.path.join(store, 'google', 'icon-512.png'))  # 32-bit PNG
        # Feature-Grafik 1024x500
        W, H = 1024 * 2, 500 * 2
        fg = Image.new('RGB', (W, H), TEAL)
        d = ImageDraw.Draw(fg)
        glyph(d, 300 * 2, 250 * 2, 0.62 * 2)
        fg.resize((1024, 500), Image.LANCZOS).save(os.path.join(store, 'google', 'feature-graphic-1024x500-base.png'))
    print('ok')


if __name__ == '__main__':
    main()
