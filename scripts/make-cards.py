"""Printable A4 cards for the AR markers ('kółko' = cat's home, 'krzyżyk' = treasure).
The 3:4 area inside the A4 page is exactly the image 8th Wall tracks (public/targets/*.png).
Run: python3 scripts/make-cards.py  →  public/targets/{kolko,krzyzyk}.png + docs/karty-kot-ar.pdf"""
import math, random
from PIL import Image, ImageDraw, ImageFont

DPI = 300
A4 = (2480, 3508)                    # 210 × 297 mm
TW, TH = 2244, 2992                  # 190 × 253.3 mm, 3:4 – the tracked image
OX, OY = (A4[0] - TW) // 2, 190      # its place on the page
F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
INK = [(232, 93, 4), (29, 22, 64), (200, 40, 80), (40, 90, 200), (60, 140, 120), (120, 50, 160), (20, 20, 20), (255, 154, 61)]

def star(d, x, y, r, c, w):
    pts = [(x + (r if i % 2 == 0 else r * .45) * math.cos(i * math.pi / 5 - math.pi / 2),
            y + (r if i % 2 == 0 else r * .45) * math.sin(i * math.pi / 5 - math.pi / 2)) for i in range(10)]
    d.polygon(pts, fill=c)

def spiral(d, x, y, r, c, w):
    pts = [(x + (r * t / 20) * math.cos(t * .55), y + (r * t / 20) * math.sin(t * .55)) for t in range(20)]
    d.line(pts, fill=c, width=w)

def zigzag(d, x, y, r, c, w):
    d.line([(x + i * r / 3, y + (r / 3 if i % 2 else -r / 3)) for i in range(7)], fill=c, width=w)

def paw(d, x, y, r, c, w):
    d.ellipse([x - r * .5, y - r * .1, x + r * .5, y + r * .7], fill=c)
    for dx, dy in ((-.55, -.45), (-.2, -.75), (.2, -.75), (.55, -.45)):
        d.ellipse([x + dx * r - r * .2, y + dy * r - r * .2, x + dx * r + r * .2, y + dy * r + r * .2], fill=c)

def tri(d, x, y, r, c, w):
    a = random.random() * 6.28
    d.polygon([(x + r * math.cos(a + k * 2.09), y + r * math.sin(a + k * 2.09)) for k in range(3)], fill=c)

def dots(d, x, y, r, c, w):
    for _ in range(4):
        u, v = x + random.uniform(-r, r), y + random.uniform(-r, r); s = random.uniform(r * .12, r * .3)
        d.ellipse([u - s, v - s, u + s, v + s], fill=c)

def wave(d, x, y, r, c, w):
    d.line([(x - r + i * r / 8, y + math.sin(i * .9) * r * .3) for i in range(17)], fill=c, width=w)

def ring(d, x, y, r, c, w):
    d.ellipse([x - r, y - r, x + r, y + r], outline=c, width=w)

SHAPES = [star, spiral, zigzag, paw, tri, dots, wave, ring]

def card(seed, symbol, title):
    random.seed(seed)
    im = Image.new('RGB', (TW, TH), (252, 246, 232))
    d = ImageDraw.Draw(im)
    for _ in range(950):                                     # dense, non-repeating doodles everywhere
        x, y = random.uniform(-40, TW + 40), random.uniform(-40, TH + 40)
        random.choice(SHAPES)(d, x, y, random.uniform(28, 120), random.choice(INK), random.randint(8, 16))
    d.rectangle([0, 0, TW - 1, TH - 1], outline=(29, 22, 64), width=36)
    # the symbol panel
    px0, py0, px1, py1 = 330, 640, TW - 330, 2330
    d.rounded_rectangle([px0, py0, px1, py1], radius=110, fill=(255, 252, 244), outline=(29, 22, 64), width=26)
    cx, cy, R = TW / 2, (py0 + py1) / 2 - 110, 560
    if symbol == 'circle':                                    # a thick, hand-drawn-looking ring
        for k in range(5):
            j = lambda: random.uniform(-26, 26)
            d.ellipse([cx - R + j(), cy - R + j(), cx + R + j(), cy + R + j()], outline=(232, 93, 4), width=70)
        paw(d, cx, cy + 40, 170, (29, 22, 64), 0)
    else:                                                      # a treasure-map cross
        for k in range(3):
            j = lambda: random.uniform(-24, 24)
            d.line([(cx - R + j(), cy - R + j()), (cx + R + j(), cy + R + j())], fill=(200, 40, 80), width=150)
            d.line([(cx + R + j(), cy - R + j()), (cx - R + j(), cy + R + j())], fill=(200, 40, 80), width=150)
    f = ImageFont.truetype(F, 150)
    tw = d.textlength(title, font=f)
    d.text(((TW - tw) / 2, py1 - 300), title, font=f, fill=(29, 22, 64))
    return im

def page(img, label):
    p = Image.new('RGB', A4, 'white')
    p.paste(img, (OX, OY))
    d = ImageDraw.Draw(p)
    f = ImageFont.truetype(F, 46)
    d.text((OX, OY + TH + 40), f'Kot AR – {label}', font=f, fill=(29, 22, 64))
    f2 = ImageFont.truetype(F, 34)
    d.text((OX, OY + TH + 110), 'Drukuj w skali 100% (rzeczywisty rozmiar), na matowym papierze. Połóż płasko.', font=f2, fill=(90, 90, 90))
    return p

if __name__ == '__main__':
    kolko = card(301, 'circle', 'DOM KOTA')
    krzyzyk = card(733, 'cross', 'SKARB')
    for name, im in (('kolko', kolko), ('krzyzyk', krzyzyk)):
        im.resize((960, 1280), Image.LANCZOS).save(f'public/targets/{name}.png', optimize=True)  # what 8th Wall tracks
    pages = [page(kolko, 'karta 1/2: KÓŁKO (dom kota)'), page(krzyzyk, 'karta 2/2: KRZYŻYK (kryjówka skarbu)')]
    pages[0].save('docs/karty-kot-ar.pdf', save_all=True, append_images=pages[1:], resolution=DPI)
    print('ok')
