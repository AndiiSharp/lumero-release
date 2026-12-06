"""Setzt echte App-Screenshots auf eine Store-Fläche mit Überschrift (Standard 1080x1920, Google Play).
Aufruf: python -I tools/frame_shots.py <out-dir> <W> <H> <png>=<Überschrift> [...]
Die Statusleiste (oberste 3,5 %) wird abgeschnitten, sonst bleibt der Screen unverändert (nur skaliert)."""
import sys, os
from PIL import Image, ImageDraw, ImageFont

TEAL = (23, 84, 74); CREAM = (244, 242, 238)


def font(size):
    for f in ('C:/Windows/Fonts/segoeuib.ttf', 'C:/Windows/Fonts/arialbd.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def frame(src, title, W, H):
    shot = Image.open(src).convert('RGB')
    sw, sh = shot.size
    shot = shot.crop((0, int(sh * 0.035), sw, sh))
    canvas = Image.new('RGB', (W, H), TEAL)
    d = ImageDraw.Draw(canvas)
    f = font(int(W * 0.062))
    # Überschrift max. 2 Zeilen
    words, lines, cur = title.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) > W * 0.88 and cur:
            lines.append(cur); cur = w
        else:
            cur = t
    lines.append(cur)
    y = int(H * 0.04)
    for ln in lines:
        d.text(((W - d.textlength(ln, font=f)) / 2, y), ln, font=f, fill=CREAM)
        y += int(W * 0.075)
    top = y + int(H * 0.02)
    avail_h = H - top - int(H * 0.03)
    scale = min(avail_h / shot.height, (W * 0.84) / shot.width)
    s = shot.resize((int(shot.width * scale), int(shot.height * scale)), Image.LANCZOS)
    x = (W - s.width) // 2
    r = int(W * 0.035)
    mask = Image.new('L', s.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s.width - 1, s.height - 1], radius=r, fill=255)
    d.rounded_rectangle([x - 6, top - 6, x + s.width + 6, top + s.height + 6], radius=r + 6, fill=(12, 48, 42))
    canvas.paste(s, (x, top), mask)
    return canvas


if __name__ == '__main__':
    out, W, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    os.makedirs(out, exist_ok=True)
    for i, arg in enumerate(sys.argv[4:], 1):
        src, title = arg.split('=', 1)
        img = frame(src, title, W, H)
        name = os.path.join(out, f'{i:02d}-{os.path.splitext(os.path.basename(src))[0]}-{W}x{H}.png')
        img.save(name)
        print(name, img.size)
