"""Fake camera for the smoke tests (Chrome --use-file-for-fake-video-capture): a floor seen
from 1.3 m, with the 'kolko' card for 4 s, then the 'krzyzyk' card for 4 s (Chrome loops it).
Run: python3 scripts/make-fake-camera.py  →  tests/fixtures/karty.mjpeg"""
import math, os, subprocess, tempfile
import numpy as np
from PIL import Image, ImageDraw

W, H, FOV = 720, 1280, 63

def coeffs(dst, src):
    A, B = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()

def frame(card, dist, yaw, camh=1.3, side=0.0):
    f = (H / 2) / math.tan(math.radians(FOV) / 2)
    eye = np.array([0, camh, 0]); fwd = np.array([0, 0, -dist]) - eye; fwd /= np.linalg.norm(fwd)
    right = np.cross(fwd, [0, 1, 0]); right /= np.linalg.norm(right); up = np.cross(right, fwd)
    cw, ch = 0.19, 0.253; c, s = math.cos(yaw), math.sin(yaw); pts = []
    for dx, dz in ((-cw / 2, -ch / 2), (cw / 2, -ch / 2), (cw / 2, ch / 2), (-cw / 2, ch / 2)):
        p = np.array([side + dx * c - dz * s, 0, -dist + dx * s + dz * c]) - eye
        pts.append((W / 2 + f * p.dot(right) / p.dot(fwd), H / 2 - f * p.dot(up) / p.dot(fwd)))
    bg = Image.new('RGB', (W, H), (124, 116, 104)); g = ImageDraw.Draw(bg)
    for j in range(-W, W * 2, 50): g.line([(j, H), (W / 2 + (j - W / 2) * 0.3, 0)], fill=(112, 105, 95), width=3)
    sw, sh = card.size
    warped = card.transform((W, H), Image.PERSPECTIVE, coeffs(pts, [(0, 0), (sw, 0), (sw, sh), (0, sh)]), Image.BICUBIC)
    mask = Image.new('L', (W, H), 0); ImageDraw.Draw(mask).polygon(pts, fill=255); bg.paste(warped, (0, 0), mask)
    return bg

def drift_video(out='tests/fixtures/kolko-przesuniete.mjpeg'):
    # the 'kolko' card jumps 12 cm sideways halfway (the floor stays): as if the tracker drifted
    with tempfile.TemporaryDirectory() as tmp:
        card = Image.open('public/targets/kolko.png'); k = 0
        for side in (0.0, 0.12):
            for i in range(150):
                frame(card, 0.9 + 0.02 * math.sin(i / 14), 0.15 * math.sin(i / 25), side=side).save(f'{tmp}/{k:04d}.jpg', quality=88); k += 1
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', '30', '-i', f'{tmp}/%04d.jpg', '-c:v', 'mjpeg', '-q:v', '5', '-f', 'mjpeg', out], check=True)

if __name__ == '__main__':
    os.makedirs('tests/fixtures', exist_ok=True)
    drift_video()
    with tempfile.TemporaryDirectory() as tmp:
        k = 0
        for name, side, far in (('kolko', 0.0, 0.0), ('krzyzyk', 0.08, 0.0)):   # the cross lies elsewhere (right, further)
            card = Image.open(f'public/targets/{name}.png')
            for i in range(120):
                frame(card, 0.9 + far + 0.03 * math.sin(i / 14), 0.2 * math.sin(i / 25), side=side).save(f'{tmp}/{k:04d}.jpg', quality=88); k += 1
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', '30', '-i', f'{tmp}/%04d.jpg', '-c:v', 'mjpeg', '-q:v', '5', '-f', 'mjpeg', 'tests/fixtures/karty.mjpeg'], check=True)
    print('tests/fixtures/karty.mjpeg')
