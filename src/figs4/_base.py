"""第四章各圖共用：海的顏色、座標軸、平滑曲線、箭頭海流、地圖。

海岸線取自 Natural Earth（公有領域），簡化後存在 map.json。
"""
import json
from pathlib import Path
from figs import *
from figs import F, n, svg, T, L, A, C, P, PA, arc, head, uid
from figs import moon as moon_phase

SEA = 'var(--sea)'; W1 = 'var(--w1)'; W2 = 'var(--w2)'; W3 = 'var(--w3)'      # 主題色；淺、中、深的水
WARM = 'var(--warm)'; COLD = 'var(--cold)'; SAND = 'var(--sand)'; LAND = 'var(--land)'
MAP = json.loads((Path(__file__).parent / 'map.json').read_text('utf8'))


def smooth(pts, k=10):
    """通過每一點的平滑曲線（Catmull-Rom）"""
    q = [pts[0], *pts, pts[-1]]; out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for j in range(k):
            t = j / k; f = lambda u: .5 * (2 * b[u] + (c[u] - a[u]) * t + (2 * a[u] - 5 * b[u] + 4 * c[u] - d[u]) * t * t + (3 * b[u] - a[u] - 3 * c[u] + d[u]) * t ** 3)
            out.append((f(0), f(1)))
    return out + [pts[-1]]


def flow(pts, c=WARM, w=2.6, s=10, d=None):
    """一股海流：平滑的線加箭頭"""
    return PA(smooth(pts), c, w, d, s)


def area(pts, fill, o=None):
    return P(pts, None, 0, fill, None, True, o)


def wave(x0, x1, y, a, l, ph=0., k=2.):
    """正弦水面。a 振幅、l 波長、ph 相位（弧度）"""
    m = int((x1 - x0) / k); return [(x0 + (x1 - x0) * i / m, y - a * sin(2 * pi * (x0 + (x1 - x0) * i / m) / l + ph)) for i in range(m + 1)]


class Chart:
    """座標圖。left, top, right, bottom 是圖框；xr, yr 是（左, 右）、（下, 上）的數值，深度圖把 yr 寫成（最深, 0）就會往下加深"""
    def __init__(s, left, top, right, bottom, xr, yr):
        s.l, s.t, s.r, s.b, s.xr, s.yr = left, top, right, bottom, xr, yr

    def x(s, v): return s.l + (v - s.xr[0]) / (s.xr[1] - s.xr[0]) * (s.r - s.l)
    def y(s, v): return s.b - (v - s.yr[0]) / (s.yr[1] - s.yr[0]) * (s.b - s.t)
    def pts(s, data): return [(s.x(a), s.y(b)) for a, b in data]

    def axes(s, xt=(), yt=(), xl='', yl='', top=False, grid=False, sz=12):
        """xt, yt：[(數值, 文字), …]；xl, yl：軸的名稱；top=True 把橫軸放在上面（深度圖）"""
        y0 = s.t if top else s.b; o = L(s.l, s.t, s.l, s.b, INK, 1.4) + L(s.l, y0, s.r, y0, INK, 1.4); k = -1 if top else 1
        for v, t in xt:
            X = s.x(v); o += (L(X, s.t, X, s.b, RULE, 1) if grid else '') + L(X, y0, X, y0 + 5 * k, INK, 1.2) + T(X, y0 + (18 if not top else -9), t, INK2, sz)
        for v, t in yt:
            Y = s.y(v); o += (L(s.l, Y, s.r, Y, RULE, 1) if grid else '') + L(s.l - 5, Y, s.l, Y, INK, 1.2) + T(s.l - 8, Y + sz * .36, t, INK2, sz, 'end')
        if xl: o += T((s.l + s.r) / 2, y0 + (37 if not top else -26), xl, INK, 13)
        if yl: X, Y = s.l - 40, (s.t + s.b) / 2; o += f'<text transform="translate({n(X)} {n(Y)}) rotate(-90)" fill="{INK}" font-size="13" text-anchor="middle">{yl}</text>'
        return o


class Geo:
    """地圖。name：'taiwan'（東經 115–126、北緯 19–29）、'pacific'（東經 100–300、南緯 60–北緯 65）、'world'（西經 100–東經 260）。
    box =（西, 南, 東, 北）裁切範圍，left, top, width 是畫在哪裡；高度依緯度比例算出來，見 .h"""
    def __init__(s, name, box, left, top, width, stretch=None):
        s.name, s.box, s.l, s.t, s.w = name, box, left, top, width
        s.k = width / (box[2] - box[0]); s.ky = s.k * (stretch or 1 / cos(R((box[1] + box[3]) / 2))); s.h = s.ky * (box[3] - box[1])

    def __call__(s, lon, lat): return s.l + (lon - s.box[0]) * s.k, s.t + (s.box[3] - lat) * s.ky

    def draw(s, sea=W1, land=LAND, edge=INK2, w=.8):
        g = uid('map'); f = lambda p: 'M' + 'L'.join(f'{n(x)} {n(y)}' for x, y in (s(*q) for q in p)) + 'Z'
        keep = [p for p in MAP[s.name] if max(q[0] for q in p) > s.box[0] and min(q[0] for q in p) < s.box[2] and max(q[1] for q in p) > s.box[1] and min(q[1] for q in p) < s.box[3]]
        r = f'x="{n(s.l)}" y="{n(s.t)}" width="{n(s.w)}" height="{n(s.h)}"'
        return f'<clipPath id="{g}"><rect {r}/></clipPath><rect {r} fill="{sea}"/><g clip-path="url(#{g})"><path d="{"".join(map(f, keep))}" fill="{land}" stroke="{edge}" stroke-width="{w}" stroke-linejoin="round"/></g>'

    def path(s, pts): return [s(*q) for q in pts]
