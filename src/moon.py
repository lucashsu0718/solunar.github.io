#!/usr/bin/env python3
"""把月面圖投影成月盤，做出 assets/moon.webp（首頁的大月亮）和 assets/phases.webp（30 格月相）。

用法：python3 src/moon.py（需要 numpy 和 Pillow；平常不用跑）
原圖由 Ruslan Kabatsayev 用 NASA LROC WAC 資料製作，取自 Stellarium，CC BY-SA 4.0；做出來的圖也用同樣的授權。
"""
import urllib.request
from pathlib import Path
import numpy as np
from PIL import Image

SRC = Path(__file__).resolve().parent; ASSETS = SRC.parent / 'assets'; MAP = SRC / 'moon-map.png'
URL = 'https://raw.githubusercontent.com/Stellarium/stellarium/master/textures/moon.png'

def load():
    if not MAP.exists(): urllib.request.urlretrieve(URL, MAP)
    a = np.asarray(Image.open(MAP).convert('RGB')).astype(np.float32) / 255
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)          # 轉成線性亮度再計算

def near_side(A, size):
    """正對地球的那一面，北方朝上；X 往右、Y 往上、Z 朝向我們"""
    R = size / 2 - 1; y, x = np.mgrid[0:size, 0:size].astype(np.float32); X = (x - size / 2 + .5) / R; Y = -(y - size / 2 + .5) / R
    r2 = X * X + Y * Y; Z = np.sqrt(np.clip(1 - r2, 0, 1)); lat = np.arcsin(np.clip(Y, -1, 1)); lon = np.arctan2(X, Z); h, w = A.shape[:2]
    u = (lon / (2 * np.pi) + .5) * w - .5; v = (.5 - lat / np.pi) * h - .5; u0 = np.floor(u).astype(int); v0 = np.clip(np.floor(v).astype(int), 0, h - 2)
    fu = (u - u0)[..., None]; fv = np.clip(v - v0, 0, 1)[..., None]; g = lambda a, b: A[a, b % w]
    c = (g(v0, u0) * (1 - fu) + g(v0, u0 + 1) * fu) * (1 - fv) + (g(v0 + 1, u0) * (1 - fu) + g(v0 + 1, u0 + 1) * fu) * fv
    return c, X, Z, np.clip((1 - np.sqrt(r2)) * R + .5, 0, 1)

srgb = lambda L: np.where(L <= .0031308, L * 12.92, 1.055 * np.clip(L, 0, 1) ** (1 / 2.4) - .055)

def lit(A, size, e):
    """月亮和太陽相隔 e 度時的樣子：0 是新月、90 是上弦、180 是滿月"""
    c, X, Z, edge = near_side(A, size); t = np.radians(e); mu0 = np.clip(X * np.sin(t) - Z * np.cos(t), 0, 1); mu = np.clip(Z, .02, 1)
    L = c * 3.4 * (2 * mu0 / (mu0 + mu) * .62 + mu0 * .38)[..., None]              # 月面的反光接近 Lommel–Seeliger 定律
    im = np.dstack([np.clip(srgb(L / (1 + L * .18)), 0, 1), edge])
    im[..., :3] = np.maximum(im[..., :3], c ** .45 * np.array([.20, .23, .31]))     # 暗面留一點地球反照，新月才看得到
    return im

def main():
    A = load(); image = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA')
    c, _, _, edge = near_side(A, 720); image(np.dstack([srgb(np.clip(c * 3.1, 0, 1)), edge])).save(ASSETS / 'moon.webp', quality=86, method=6)
    F = 112; strip = Image.new('RGBA', (F * 30, F))
    for k in range(30): strip.paste(image(lit(A, F * 2, k * 12 + .001 if k else 0)).resize((F, F), Image.LANCZOS), (k * F, 0))
    strip.save(ASSETS / 'phases.webp', quality=84, method=6)
    for n in ('moon.webp', 'phases.webp'): print(n, (ASSETS / n).stat().st_size // 1024, 'KB')

if __name__ == '__main__': main()
