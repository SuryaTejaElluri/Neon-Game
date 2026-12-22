# Cuts the prints for the jackets out of the drawings (jackets-full.png, 2720 x 1536):  python make-prints.py <jackets-full.png>
import sys, os
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
SRC, OUT = sys.argv[1], os.path.dirname(os.path.abspath(__file__)) + '/'
im = Image.open(SRC).convert('RGB'); k = 2720 / 1920          # (the numbers below were read off a 1920 pixel wide copy)
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def crop(a, b, c, d, up=2):
    q = im.crop((round(a * k), round(b * k), round(c * k), round(d * k))); return q.resize((q.size[0] * up, q.size[1] * up), Image.LANCZOS).filter(ImageFilter.UnsharpMask(3.2, 150, 2))
def poly(size, box, pts, up=2, blur=1.5):
    m = Image.new('L', size, 0); ImageDraw.Draw(m).polygon([((x - box[0]) * k * up, (y - box[1]) * k * up) for x, y in pts], fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(blur))) / 255
def flood(free, seeds):                                       # everything that hangs together with the border
    out = np.zeros_like(free); out[seeds] = free[seeds]
    while True:
        n = out.copy(); n[1:] |= out[:-1]; n[:-1] |= out[1:]; n[:, 1:] |= out[:, :-1]; n[:, :-1] |= out[:, 1:]; n &= free
        for ax in (0, 1):                                     # run along rows and columns, so that this takes few rounds
            for f in (lambda q: q, lambda q: np.flip(q, ax)):
                q, fr = f(n), f(free); idx = np.maximum.accumulate(np.where(q, np.arange(q.shape[ax]).reshape([-1, 1] if ax == 0 else [1, -1]), -1), ax); stop = np.maximum.accumulate(np.where(~fr, np.arange(q.shape[ax]).reshape([-1, 1] if ax == 0 else [1, -1]), -1), ax); n |= f((idx > stop) & fr)
        if (n == out).all(): return out
        out = n
def main_piece(solid):                                        # drops loose specks: keeps what hangs together with the middle row's biggest piece
    e = np.asarray(Image.fromarray(solid.astype('uint8') * 255).filter(ImageFilter.MinFilter(7))) > 0; h, w = e.shape; s = np.zeros_like(e); s[h // 2 - 8:h // 2 + 8, w // 3:2 * w // 3] = True
    core = flood(e, s & e); return (np.asarray(Image.fromarray(core.astype('uint8') * 255).filter(ImageFilter.MaxFilter(11))) > 0) & solid
def on_navy(name, box, pts, size):
    q = crop(*box); a = np.asarray(q).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    al = sm(58, 96, np.maximum(r, g * 0.9)) * (1 - sm(1.16, 1.34, b / np.maximum(g, 1)) * (1 - sm(120, 160, r))) * poly(q.size, box, pts)
    Image.fromarray(np.dstack([a, al * 255]).astype('uint8'), 'RGBA').resize(size, Image.LANCZOS).save(OUT + name + '.webp', quality=88, method=6)
on_navy('dragon', (478, 108, 692, 430), [(516, 108), (640, 108), (664, 150), (674, 190), (680, 240), (680, 430), (478, 430), (478, 214), (492, 150)], (560, 843))
on_navy('dragonet', (470, 664, 556, 768), [(488, 664), (556, 664), (556, 768), (470, 768), (470, 684)], (344, 416))
box = (850, 128, 1074, 424); q = crop(*box); a = np.asarray(q).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
hood = poly(q.size, box, [(840, 90), (860, 118), (886, 142), (905, 156), (938, 170), (965, 176), (992, 170), (1025, 156), (1046, 142), (1066, 118), (1090, 90)], blur=0) > 0
cloth = (r > 70) & (r < 158) & (g < 62) & (b < 70) & (r - g > 45) | hood; rim = np.zeros_like(cloth); rim[[0, -1]] = True; rim[:, [0, -1]] = True
al = Image.fromarray(main_piece(~flood(cloth, rim) & ~hood).astype('uint8') * 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.3))
Image.fromarray(np.dstack([a, np.asarray(al)]).astype('uint8'), 'RGBA').resize((640, 846), Image.LANCZOS).save(OUT + 'oni.webp', quality=88, method=6)
# blossoms: multiplied onto the white cloth, so the cloth itself (and the drawing's seams) is wiped to pure white
box = (1240, 100, 1450, 396); q = crop(*box); a = np.asarray(q).astype(float); mx, mn = a.max(2), a.min(2); sat = (mx - mn) / np.maximum(mx, 1); X, Y = np.meshgrid(box[0] + np.arange(a.shape[1]) / (2 * k), box[1] + np.arange(a.shape[0]) / (2 * k))
keep = np.maximum(sm(0.045, 0.1, sat), sm(150, 90, mx)); line = (sat < 0.3) & ((Y < 118) | (Y < 104 + (X - 1384) * 0.38 + 14) & (X > 1384) | (X < 1247)); keep = np.where(line, 0, keep)
Image.fromarray((255 - (255 - a) * keep[..., None]).astype('uint8'), 'RGB').resize((600, 846), Image.LANCZOS).save(OUT + 'sakura.webp', quality=88, method=6)
