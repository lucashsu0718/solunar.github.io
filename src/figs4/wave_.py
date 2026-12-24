"""第 6～8 節：波浪、波浪靠岸、海岸。

波長、波速用線性波的色散關係 ω²＝gk·tanh(kh) 算；波高用能量通量守恆（H²×群速度不變）算；
折射用 c＝√(gh) 沿波向線逐步積分；海岸線變遷用單線模型 ∂y/∂t＝−∂Q/∂x 算。
"""
from ._base import *

GR = 9.8; FOAM = 'var(--moon)'


def wnum(t, h):
    """週期 t 秒、水深 h 公尺的波數 k（牛頓法解 ω²＝gk·tanh(kh)）"""
    w2 = (2 * pi / t) ** 2; k = max(w2 / GR, 2 * pi / t / sqrt(GR * h))
    for _ in range(40):
        q = math.tanh(k * h); k -= (GR * k * q - w2) / (GR * (q + k * h * (1 - q * q)))
    return k


def ks(t, h):
    """波高是外海的幾倍"""
    k = wnum(t, h); c = 2 * pi / t / k; x = 2 * k * h; cg = c / 2 * (1 + (x / math.sinh(x) if x < 300 else 0)); return sqrt(GR * t / (4 * pi) / cg)


def dim(x1, y1, x2, y2, c=INK, w=1.3, s=6): return A((x1 + x2) / 2, (y1 + y2) / 2, x1, y1, c, w, None, s) + A((x1 + x2) / 2, (y1 + y2) / 2, x2, y2, c, w, None, s)


def rect(x, y, w, h, f, s=None, r=0, sw=1.2): return f'<rect x="{n(x)}" y="{n(y)}" width="{n(w)}" height="{n(h)}" fill="{f}"' + (f' rx="{r}"' if r else '') + (f' stroke="{s}" stroke-width="{sw}"' if s else '') + '/>'


def clip(x, y, w, h, body): g = uid('wv'); return f'<clipPath id="{g}">{rect(x, y, w, h, "#000")}</clipPath><g clip-path="url(#{g})">{body}</g>'


def opt(x, y, k): return T(x, y, f'({k})', INK, 14, 'start', True)


# ---------------------------------------------------------------- 6 波浪
def f_orbit():
    """深水波：水分子在原地繞圈，半徑 a·e^(kz)。向右傳：位移 ξ＝−a sinφ、ζ＝a cosφ"""
    y0, a, Ln, xc = 96, 22, 232, 62; k = 2 * pi / Ln
    pos = lambda x, d: (x - a * exp(-k * d) * sin(k * (x - xc)), y0 + d - a * exp(-k * d) * cos(k * (x - xc)))
    top = [pos(x, 0) for x in range(-30, 452, 4)]
    s = clip(0, 0, 420, 292, area(top + [(450, 292), (-30, 292)], W1) + P(top, SEA, 2.4))
    s += rect(0, y0 + Ln / 2, 420, 292 - y0 - Ln / 2, W2)
    s += L(0, y0 + Ln / 2, 420, y0 + Ln / 2, INK2, 1.3, '6 4')
    for i in range(5):
        x = xc + i * Ln / 4
        for j, d in enumerate((0, 32, 62, 90, 112)):
            r = a * exp(-k * d); X, Y = pos(x, d)
            s += C(x, y0 + d, max(r, 1), 'none', PATH, 1.2, None, .75) + (C(X, Y, 3.4 if j == 0 else 2.2, PATH) if r > 2 else '')
    s += PA(arc(xc + Ln / 4, y0, a, 150, 20), PATH, 2.2, None, 7)
    s += T(xc, y0 - a - 10, '波峰', INK, 14, 'middle', True) + T(xc + Ln, y0 - a - 10, '波峰', INK, 14, 'middle', True)
    s += dim(xc, 46, xc + Ln, 46) + L(xc, 40, xc, 52) + L(xc + Ln, 40, xc + Ln, 52) + T(xc + Ln / 2, 40, '波長', INK, 14, 'middle', True)
    xt = xc + Ln / 2; s += T(xt - 31, y0 + a + 17, '波谷', INK, 14, 'middle', True, W1)
    X = xc + 1.5 * Ln - 9; s += L(xc + Ln + 8, y0 - a, 412, y0 - a, INK2, 1, '3 3') + dim(X, y0 - a, X, y0 + a) + T(X - 7, y0 - 5, '波高', INK, 14, 'end', True)
    s += A(250, 18, 330, 18, SEA, 2.4, None, 10) + T(242, 23, '波形前進', SEA, 14, 'end', True)
    s += T(210, y0 + Ln / 2 + 24, '深度超過半個波長，水分子幾乎不動', INK, 14) + T(210, y0 + Ln / 2 + 47, '波浪碰不到海底，海底也影響不了它', INK2, 13)
    return svg(420, 278, s, '波浪各部位的名稱，與不同深度水分子的圓形軌跡')
exp = math.exp
F['wv_orbit'] = (f_orbit, '波浪的各部位與水分子的軌跡。紅圈是水分子繞的路線，愈深圈愈小，到半個波長深只剩海面的約 4%。')


def f_fetch():
    """把許多不同波長的正弦波疊起來。短波在離開風域後很快消失，剩下長波"""
    rn = random.Random(11); y0, xa, xb = 112, 20, 178
    comp = [(ln, amp, rn.uniform(0, 6.28)) for ln, amp in ((6, .8), (9, 1.3), (13, 1.9), (18, 2.5), (25, 3), (34, 3.2))]
    def eta(x):
        gr = min(1, max(0, (x - xa) / (xb - xa))) ** .8; e = 0
        for ln, amp, ph in comp:
            e += amp * (min(1, gr * 1.6 + (.35 if ln < 10 else 0)) if x < xb else 1) * (gr if ln > 10 else min(1, gr * 3 + .2)) * exp(-max(0, x - xb) / (ln * 1.5)) * sin(2 * pi * x / ln + ph)
        e += 9 * gr ** 2 * sin(2 * pi * x / 54 + 1.1); return e
    top = [(x / 2, y0 - eta(x / 2) * (1 if x < 640 else 1 + (x - 640) / 160)) for x in range(0, 711)] + [(371, y0)]
    s = area(top + [(326, 170), (0, 170)], W1) + area([(326, 170), (371, y0), (420, 82), (420, 170)], SAND) + P(top[:-1], SEA, 2.2)
    s += P([(356, 113), (360, 103), (368, 98), (374, 101), (376, 107)], SEA, 2.2) + P([(364, 112), (368, 106), (373, 110), (378, 105), (383, 107)], SEA, 2)
    s += rect(xa - 8, 30, xb - xa + 16, 112, 'none', PATH, 6, 1.4).replace('/>', ' stroke-dasharray="5 4"/>')
    for x in (34, 78, 122): s += A(x, 62, x + 34, 78, WARM, 2.6, None, 9)
    s += T(99, 49, '風吹的區域（風域）', INK, 14, 'middle', True) + A(204, 72, 318, 72, SEA, 2.4, None, 10) + T(263, 60, '離開風域，繼續往外傳', INK, 13.5)
    s += T(38, 166, '漣漪', INK, 14, 'middle', True, W1) + T(126, 166, '風浪', INK, 14, 'middle', True, W1) + T(262, 166, '湧浪', INK, 14, 'middle', True, W1) + T(396, 164, '碎浪', INK, 14, 'middle', True, SAND)
    s += T(99, 192, '波長短、長短不齊', INK2, 13) + T(262, 192, '波長長、排列整齊', INK2, 13)
    return svg(420, 202, s, '風域裡的風浪離開風域後成為湧浪，最後在岸邊形成碎浪')
F['wv_fetch'] = (f_fetch, '從風浪到湧浪。短波很快消耗掉，長波走得又快又遠，所以離開風域後只剩下長而整齊的湧浪。')


def f_tsu():
    s = ''; W = 420
    def row(y, no, title): return T(8, y + 17, no, SEA, 15, 'start', True) + T(28, y + 17, title, INK, 14, 'start', True)
    # 一、海底錯動
    y = 0; s += row(y, '1', '海底上下錯動，把整層海水抬起來')
    sf = [(x, y + 62 - 17 * exp(-((x - 224) / 62) ** 2)) for x in range(0, 421, 6)]
    s += area(sf + [(420, y + 134), (0, y + 134)], W2) + P(sf, SEA, 2.2) + L(0, y + 62, 420, y + 62, INK2, 1, '3 4')
    s += area([(0, 112), (176, 112), (208, 146), (0, 146)], SAND) + area([(163, 98), (420, 98), (420, 146), (208, 146)], SAND) + P([(0, 112), (176, 112)], INK2, 1.2) + P([(176, 112), (163, 98), (420, 98)], INK2, 1.2) + P([(163, 98), (208, 146)], PATH, 2.4)
    s += A(236, 134, 218, 112, PATH, 2.6, None, 9) + A(158, 120, 174, 138, PATH, 2.6, None, 9) + T(252, 130, '斷層', PATH, 13.5, 'start', True)
    for x in (206, 236, 266): s += A(x, 92, x, 72, SEA, 2.2, None, 8)
    s += T(60, y + 90, '海水', INK, 13, 'middle', False, W2)
    # 二、外海
    y = 158; s += row(y, '2', '外海：很快、很長，但不高')
    sf = [(x, y + 52 - 4 * sin(2 * pi * x / 420 + .6)) for x in range(0, 421, 6)]; s += area(sf + [(420, y + 104), (0, y + 104)], W2) + P(sf, SEA, 2.2) + area([(0, y + 94), (420, y + 94), (420, y + 104), (0, y + 104)], SAND)
    b = 300, sf[50][1]; s += f'<path d="M{b[0] - 15} {n(b[1] - 6)}h30l-6 8h-18z" fill="{INK}"/>' + L(b[0], b[1] - 6, b[0], b[1] - 18, INK, 2) + T(b[0] + 22, b[1] - 10, '船上幾乎沒感覺', INK2, 12.5, 'start')
    s += A(20, y + 40, 92, y + 40, SEA, 2.4, None, 10)
    s += T(210, y + 80, '水深 4000 m：時速約 713 km，波長約 213 km', INK, 13.5, 'middle', False, W2)
    # 三、近岸
    y = 274; s += row(y, '3', '近岸：變慢、變短、變高')
    sf = [(x, y + 72 - (4 + 26 * (x / 300) ** 3) * (((1 + cos(2 * pi * ((x / 300) ** 1.7 * 2.6 - .57))) / 2) ** 1.6 * 1.5 - .4)) for x in range(0, 322, 3)]
    s += area(sf + [(338, y + 72), (322, y + 90), (0, y + 118)], W2) + area([(0, y + 112), (180, y + 100), (318, y + 80), (372, y + 58), (420, y + 54), (420, y + 118), (0, y + 118)], SAND) + P(sf, SEA, 2.2)
    s += rect(384, y + 32, 24, 23, INK2) + area([(380, y + 33), (396, y + 20), (412, y + 33)], INK)
    s += T(8, y + 40, '水深 10 m：時速約 36 km，波長約 11 km', INK, 13.5, 'start')
    return svg(420, 394, s, '海嘯的形成：海底錯動、外海傳遞、近岸變高')
F['wv_tsu'] = (f_tsu, '海嘯從產生到靠岸（示意，未按比例）。速度用 √(gh) 計算，週期取約 18 分鐘。')


def f_vs():
    """直向 1 公尺＝24 px；人高 1.7 公尺。水平方向沒有按比例"""
    m = 24; s = ''
    def man(x, y): h = 1.7 * m; return C(x, y - h + 5, 5, PATH) + L(x, y - h + 10, x, y - 15, PATH, 4.4) + L(x, y - 15, x - 5, y, PATH, 3.4) + L(x, y - 15, x + 5, y, PATH, 3.4) + L(x - 8, y - 24, x + 8, y - 24, PATH, 3)
    for y, t in ((74, 0), (208, 1)):
        s += area([(0, y), (128, y), (150, y + 52), (0, y + 52)], SAND)
        if t == 0:
            sf = [(x, y + 20 - m * (((1 + cos(2 * pi * (x - 196) / 76)) / 2) ** 1.7 - .4)) for x in range(142, 421, 2)]
            s += area([(136, y + 20), *sf, (420, y + 52), (150, y + 52)], W2) + P(sf, SEA, 2.2) + dim(310, y + 20 - .6 * m, 310, y + 20 + .4 * m, INK) + L(272, y + 20 - .6 * m, 348, y + 20 - .6 * m, INK2, 1, '3 3')
            s += T(310, y + 45, '1 m', INK, 14, 'middle', True) + T(8, 20, '1 公尺的海浪', INK, 15, 'start', True) + T(412, 20, '一波只推幾秒，過了就退', INK2, 13, 'end')
        else:
            sf = [(58, y - 3), (62, y - m + 8), (72, y - m), *[(x, y - m - 1.5 * sin(x / 9)) for x in range(80, 421, 3)]]
            s += area([(50, y), *sf, (420, y + 52), (150, y + 52), (128, y)], W2) + P([(50, y), *sf], SEA, 2.2) + L(128, y, 420, y, INK2, 1, '3 3') + dim(320, y - m, 320, y, INK) + T(334, y - 7, '1 m', INK, 14, 'start', True, W2)
            s += T(8, 148, '1 公尺的海嘯', INK, 15, 'start', True) + T(412, 148, '整片海抬高，連續推好幾分鐘', INK2, 13, 'end') + A(400, y + 20, 340, y + 20, SEA, 2.4, None, 10) + A(250, y + 20, 190, y + 20, SEA, 2.4, None, 10)
        s += man(98, y)
    return svg(420, 262, s, '同樣高一公尺，海浪只是一道浪，海嘯是整片海面抬高')
F['wv_vs'] = (f_vs, '同樣是 1 公尺，海浪和海嘯完全不同。海嘯後面跟著好幾公里長的水，水深及腰就足以把人沖倒。')


# ---------------------------------------------------------------- 7 靠岸
def f_shoal():
    """週期 14 秒的湧浪。畫面上水深取平方根壓縮：深度像素＝D·√(h/hm)，海底剖面 h＝hm(1−u)²"""
    TT, hm, y0, Xs, D = 14, 300, 96, 398, 150; L0 = GR * TT * TT / (2 * pi); S = L0 / 112
    dep = lambda x: max(.2, hm * (1 - x / Xs) ** 2); bed = lambda x: y0 + D * (1 - x / Xs)
    xs = [i / 2 for i in range(0, 736)]; ph = [0.]
    for x in xs[1:]: ph.append(ph[-1] + wnum(TT, dep(x)) * S * .5)
    xb = 346; off = ph[int(xb * 2)] % (2 * pi); pts = []; hh = {}
    for x, p in zip(xs, ph):
        r = ks(TT, dep(x)); H = 19 * r ** 1.9; m = 1 + max(0, r - .95) * 5; e = ((1 + cos(p - off)) / 2) ** m; mean = .5 if m <= 1 else .5 / m ** .62
        sk = max(0, r - 1) * 48; hh[x] = H
        if x <= xb + 15: pts.append((x + sk * e * e, y0 - H * (e - mean)))
    peaks = [xs[i] for i in range(1, len(xs) - 1) if (ph[i] - off + 2 * pi) // (2 * pi) != (ph[i - 1] - off + 2 * pi) // (2 * pi)]
    s = area([(0, y0 + 2), *pts, (Xs, y0), (0, y0 + D)], W2) + area([(0, y0 + D), (Xs, y0), (420, y0 - 9), (420, 268), (0, 268)], SAND) + P(pts, SEA, 2.3)
    xd = Xs * (1 - sqrt(L0 / 2 / hm)); s += L(xd, y0 + 14, xd, bed(xd), INK2, 1.3, '5 4')
    s += P([(362, y0 - 2), (367, y0 - 9), (373, y0 - 5), (378, y0 - 10), (384, y0 - 4), (390, y0 - 5), (394, y0)], SEA, 2)
    # 軌跡：ξ＝a cosh k(z+h)/sinh kh、ζ＝a sinh k(z+h)/sinh kh
    for x in peaks[:3]:
        h = dep(x); k = wnum(TT, h); a = hh[x] / 2; B = bed(x) - y0
        for f in ((.0, .2, .36, .5, .62) if x < xd else (0, .24, .45, .64, .8, .94) if x < 250 else (0, .52, .92)):
            z = h * f * f; q = k * h; big = q > 20; rx = a * (exp(-k * z) if big else math.cosh(k * (h - z)) / math.sinh(q)); ry = a * (exp(-k * z) if big else math.sinh(k * (h - z)) / math.sinh(q)); rx = min(rx, 17)
            if rx > .7: s += f'<ellipse cx="{n(x)}" cy="{n(y0 + f * B)}" rx="{n(rx)}" ry="{n(max(ry, .8))}" fill="none" stroke="{PATH}" stroke-width="1.5"/>'
    s += dim(peaks[0], 58, peaks[1], 58) + T((peaks[0] + peaks[1]) / 2, 51, '波長長', INK, 13.5, 'middle', True) + dim(peaks[2], 58, peaks[3], 58) + T((peaks[2] + peaks[3]) / 2, 51, '波長短', INK, 13.5, 'middle', True)
    s += T(xb + 34, 58, '波高變高', INK, 13.5, 'middle', True) + T(392, 80, '碎浪', PATH, 13.5, 'middle', True)
    s += A(14, 24, 74, 24, SEA, 2.4, None, 10) + T(82, 29, '波浪前進', SEA, 13.5, 'start', True)
    s += T(10, 262, '深水波：碰不到海底', INK, 13.5, 'start', True) + T(xd + 48, 262, '淺水波：受海底影響，軌跡壓扁', INK, 13.5, 'start', True)
    s += A(xd - 6, 244, 60, 244, INK, 1.6, None, 8) + A(xd + 6, 244, 210, 244, INK, 1.6, None, 8) + L(xd, bed(xd), xd, 250, INK, 1.3, '5 4') + T(xd + 9, 233, '水深＝半個波長', INK, 13, 'start')
    return svg(420, 272, s, '波浪由深水區傳到淺水區，波長變短、波高變高，最後形成碎浪')
F['wv_shoal'] = (f_shoal, '湧浪靠岸的變化。紅圈是水分子的軌跡，靠岸後由圓形被壓成橢圓形。（水深與波高的比例經過調整）')


def crest(xc, y0, H, w, sk, x0, x1, m=2.):
    """一個前傾的波峰：sk 是波峰往前多跑的距離"""
    out = []
    for i in range(int((x1 - x0) * 2) + 1):
        x = x0 + i / 2; e = ((1 + cos(max(-pi, min(pi, 2 * pi * (x - xc) / w)))) / 2) ** m; out.append((x + sk * e ** 1.6, y0 - H * e))
    return out


def f_ab(q=False):
    y0 = 118; bed = lambda x: 196 - (x - 20) * .2; pts = crest(158, y0, 62, 230, 34, 10, 330)
    s = area(pts + [(410, y0), (410, bed(410)), (10, bed(10))], W2) + P(pts + [(410, y0)], SEA, 2.4) + area([(10, bed(10)), (410, bed(410)), (410, 212), (10, 212)], SAND)
    a = (192, y0 - 62); b = min(pts[330:], key=lambda p: abs(p[1] - (y0 - 14)))
    for p, k, h in ((a, 'A', 'h₁'), (b, 'B', 'h₂')):
        s += L(p[0], p[1], p[0], bed(p[0]), INK2, 1.3, '4 4') + C(p[0], p[1], 5, PATH, PAPER, 1.5) + T(p[0] + (-8 if k == 'A' else 8), 150 if k == 'A' else 148, h, INK, 14, 'end' if k == 'A' else 'start')
    s += T(a[0] - 4, a[1] - 11, 'A', INK, 16, 'middle', True) + T(b[0] + 12, b[1] - 9, 'B', INK, 16, 'middle', True)
    s += T(20, 24, 'h₁ ＞ h₂', INK, 14, 'start') + T(210, 207, '海底', INK, 13) + T(402, 106, '往岸邊', INK2, 13, 'end') + A(330, 84, 400, 84, SEA, 2.2, None, 9) + T(326, 89, '波浪前進', SEA, 13, 'end', False, PAPER)
    return svg(420, 216, s, '波浪靠岸的側面圖，A 點在波峰，B 點在波峰前方較低處')
F['wv_abq'] = (f_ab, '')


# ---- 折射：淺水波 c＝√(gh)。陸地在上方，波浪由下往上傳
def coast(x, kind='cape', amp=36): return 74 + (amp * cos(2 * pi * (x - 210) / 260) if kind == 'cape' else 0)


def depth(x, y, kind='cape', amp=36):
    """水深（任意單位）＝離岸距離；離岸愈遠，等深線愈平直"""
    b = 74 + (amp * cos(2 * pi * (x - 210) / 260) * exp(-max(0, y - 74) / 95) if kind == 'cape' else 0); return max(.8, y - b)


def ray(x, y, th, kind='cape', dt=.25, hx=230.):
    """th：與正上方（向岸）的夾角，向右為正。回傳 [(t, x, y, th)]"""
    c = lambda X, Y: sqrt(min(hx, depth(X, Y, kind))); out = [(0, x, y, th)]; t = 0
    while t < 200 and depth(x, y, kind) > 1.6 and -480 < x < 700:
        v = c(x, y); cx = (c(x + 1, y) - c(x - 1, y)) / 2; cy = (c(x, y + 1) - c(x, y - 1)) / 2
        x += dt * v * sin(th); y -= dt * v * cos(th); th += dt * (-(cx * cos(th) + cy * sin(th))); t += dt; out.append((t, x, y, th))
    return out


def f_refr():
    H = 300; xs = [210 + (i - 10) * 26 for i in range(21)]; rs = [ray(x, 290, 0) for x in xs]; g = [(x, coast(x)) for x in range(0, 421, 6)]
    s = rect(0, 0, 420, H, W1)
    for d, w in ((110, W2),): s += area([(x, next(y for y in range(40, 299) if depth(x, y) >= 62)) for x in range(0, 421, 6)] + [(420, 0), (0, 0)], w)
    for tm in range(3, 60, 3):
        line = []
        for r in rs:
            i = int(tm / .25)
            if i < len(r): line.append((r[i][1], r[i][2]))
            else:
                if len(line) > 1: s += P(smooth(line, 6), SEA, 1.3, o=.75)
                line = []
        if len(line) > 1: s += P(smooth(line, 6), SEA, 1.3, o=.75)
    s += area(g + [(420, 0), (0, 0)], LAND) + P(g, INK, 1.8)
    for r in rs: s += PA([(p[1], p[2]) for p in r[::4]] + [(r[-1][1], r[-1][2])], PATH, 1.7, None, 8)
    s = clip(0, 0, 420, H, s)
    s += T(210, 60, '岬角', INK, 15, 'middle', True) + T(80, 22, '海灣', INK, 15, 'middle', True, LAND) + T(340, 22, '海灣', INK, 15, 'middle', True, LAND)
    s += T(210, 84, '能量集中', PATH, 14, 'middle', True, LAND) + T(80, 104, '能量分散', SEA, 14, 'middle', True, W2) + T(340, 104, '能量分散', SEA, 14, 'middle', True, W2)
    s += T(10, 290, '藍線：波峰線', SEA, 13, 'start', True, W1) + T(410, 290, '紅線：波浪前進方向', PATH, 13, 'end', True, W1)
    return svg(420, H, s, '波浪向海岸傳播，波向線往岬角集中、在海灣散開')
F['wv_refr'] = (f_refr, '外海的能量平均分布，靠岸後往岬角集中、在海灣散開。淺水區波速慢，波峰線跟著彎成海岸的形狀。')


# ---------------------------------------------------------------- 8 海岸
def cave(pts):
    """還沒打穿的洞：把岩石的顏色壓暗，日夜兩種配色都比岩石深，也不會被看成打穿的門"""
    return area(pts, 'var(--night)', .66) + P(pts, INK2, 1.3)


def rock(x, y, kind, w=118, h=74, z=20):
    """海蝕地形的側面：陸地在左，岬角往右伸進海裡。(x, y) 是海面左端"""
    s = rect(x, y, w, z, W2) + L(x, y, x + w, y, SEA, 1.6); p = lambda pts: [(x + a, y - b) for a, b in pts]
    r = lambda pts: area(p(pts), SAND) + P(p(pts), INK2, 1.3); gr = lambda a, b: L(x + a, y - h, x + b, y - h, GROUND, 4)
    if kind == '崖': return s + r([(0, -z), (0, h), (92, h), (96, 40), (88, 16), (88, 4), (95, -z)]) + gr(0, 92)
    if kind == '洞': return s + r([(0, -z), (0, h), (92, h), (96, 40), (92, -z)]) + gr(0, 92) + cave(p([(46, -5), (46, 14), *[(57 + 11 * cos(R(a)), 14 + 15 * sin(R(a))) for a in range(180, -1, -15)], (68, -5), (46, -5)]))
    if kind == '門': return s + r([(0, -z), (0, h), (98, h), (101, 40), (97, -z), (82, -z), (82, 20), *[(65 + 17 * cos(R(a)), 22 + 22 * sin(R(a))) for a in range(0, 181, 15)], (48, -z)]) + gr(0, 98)
    if kind == '柱': return s + r([(0, -z), (0, h), (46, h), (50, 40), (46, 16), (49, -z)]) + gr(0, 46) + r([(78, -z), (83, 20), (80, 44), (83, 64), (96, 67), (100, 42), (96, 18), (101, -z)])
    return s + r([(0, -z), (0, h), (24, h), (28, 40), (22, 14), (26, 5), (104, 2), (108, -z)]) + gr(0, 24) + r([(70, 4), (72, 12), (81, 13), (84, 3)])


def f_cliff():
    s = ''; N = (('崖', '海蝕崖', '浪掏空崖腳，上方崩落'), ('洞', '海蝕洞', '弱處被挖深成洞'), ('門', '海蝕門', '洞被打穿'), ('柱', '海蝕柱', '拱頂塌下，剩下石柱'), ('臺', '海蝕平臺', '崖持續後退，留下平臺'))
    pos = ((12, 84), (151, 84), (290, 84), (66, 228), (236, 228))
    for i, ((k, nm, t), (x, y)) in enumerate(zip(N, pos)): s += rock(x, y, k) + T(x + 59, y + 40, f'{i + 1}　{nm}', INK, 14.5, 'middle', True) + T(x + 59, y + 58, t, INK2, 12)
    for x, y in ((140.5, 46), (279.5, 46), (210, 190)): s += A(x - 7, y, x + 7, y, PATH, 2.4, None, 8)
    return svg(420, 294, s, '海蝕地形依序是海蝕崖、海蝕洞、海蝕門、海蝕柱、海蝕平臺')
F['wv_cliff'] = (f_cliff, '岬角被侵蝕的順序（側面示意，陸地在左、海在右）。')


def f_seaq():
    x, y = 14, 128; h = 88; p = lambda pts: [(x + a, y - b) for a, b in pts]; z = 26
    r = lambda pts: area(p(pts), SAND) + P(p(pts), INK2, 1.3)
    s = rect(x, y, 392, z, W2) + L(x, y, x + 392, y, SEA, 1.6)
    s += r([(0, -z), (0, h), (120, h + 2), (236, h - 4), (240, 50), (236, -z), (212, -z), (212, 26), *[(190 + 22 * cos(R(a)), 28 + 27 * sin(R(a))) for a in range(0, 181, 12)], (168, -z)])
    s += P(p([(0, h), (120, h + 2), (236, h - 4)]), GROUND, 4.4) + cave(p([(66, -6), (66, 18), *[(82 + 16 * cos(R(a)), 18 + 20 * sin(R(a))) for a in range(180, -1, -15)], (98, -6), (66, -6)]))
    s += r([(284, -z), (290, 24), (287, 52), (291, 72), (308, 74), (313, 48), (308, 20), (315, -z)]) + r([(344, -z), (349, 18), (347, 38), (351, 52), (363, 53), (367, 34), (363, 14), (369, -z)])
    s += T(x + 82, y - 48, '甲', INK, 17, 'middle', True) + T(x + 190, y - 64, '乙', INK, 17, 'middle', True) + T(x + 326, y - 74, '丙', INK, 17, 'middle', True) + L(x + 316, y - 72, x + 304, y - 62, INK, 1.2) + L(x + 336, y - 72, x + 352, y - 56, INK, 1.2)
    s += T(x + 262, y + 18, '海面', INK, 13)
    return svg(420, 160, s, '岩岸側面圖：甲是崖壁上的凹洞，乙是貫穿的拱門，丙是海中孤立的石柱')
F['wv_seaq'] = (f_seaq, '')


def oblique(y0, y1, ys, th0, dmax=230., dy=2.):
    """平直海岸：司乃耳定律 sinθ＝c/c₀·sinθ₀。回傳由外海 y1 到近岸 y0 的波向線、波峰線（x 從 0 起算）"""
    c = lambda y: sqrt(min(1, max(1.5, y - ys) / dmax)); x = u = 0.; rays, crs = [(0, y1)], [(0, y1)]; y = y1
    while y > y0: a = asin(c(y) * sin(th0)); x += dy * tan(a); u -= dy * cos(a) / c(y) / sin(th0); y -= dy; rays.append((x, y)); crs.append((u, y))
    return rays, crs


def f_long():
    H = 292; ys = 74; s = rect(0, 0, 420, H, W1); ry, cr = oblique(ys + 2, 296, ys, R(52))
    for k in range(0, 24): s += P([(x + k * 52 - 60, y) for x, y in cr[::3]], SEA, 1.4, o=.75)
    s += area([(0, 0), (420, 0), (420, ys), (0, ys)], SAND) + rect(0, 0, 420, 14, LAND) + L(0, ys, 420, ys, INK, 1.8)
    for x0 in (-70, 40, 150): s += PA([(x + x0, y) for x, y in ry if 146 < y < 268][::4], PATH, 2.4, None, 10)
    for i in range(6): a = 60 + i * 46; s += A(a, ys + 9, a + 34, ys - 27, PATH, 1.8, None, 7) + A(a + 36, ys - 26, a + 44, ys + 9, INK2, 1.6, '4 3', 7)
    s += T(210, 34, '浪斜著沖上沙灘，水順著坡直直退回', INK, 13.5, 'middle', False, SAND)
    s += A(60, 112, 350, 112, WARM, 7, None, 20) + T(205, 138, '沿岸流（帶著沙往前走）', WARM, 15, 'middle', True, W1)
    s += T(14, 282, '藍線：波峰線', SEA, 13, 'start', True, W1) + T(406, 282, '紅線：波浪前進方向', PATH, 13, 'end', True, W1)
    return svg(420, H, clip(0, 0, 420, H, s), '波浪斜向靠岸，在岸邊推動一股平行海岸的沿岸流')
F['wv_long'] = (f_long, '波浪折射後仍然沒有完全垂直海岸，剩下的那一點斜，就推動沿岸流。水和沙的路線呈鋸齒狀，整體沿著海岸前進。')


def shore(walls=(), a0=.6, t=900, lee=None, N=211):
    """單線模型。x 每格 2 px，y 向海為正。沿岸輸沙 Q＝E(x)·(a0＋繞射角−∂y/∂x)，沿岸流往 +x；堤的位置（兩道堤之間是河口）Q＝0"""
    dx, dt = 2., 1.6; y = [0.] * N; W = range(round(min(walls) / dx), round(max(walls) / dx) + 1) if walls else (); E = [1.] * N; al = [0.] * N
    if lee:
        for i in range(N): u = (i * dx + 1 - lee[0]) / lee[1]; E[i] = 1 - .8 * exp(-u ** 4); al[i] = -.9 * u * exp(-u * u)
    for _ in range(int(t / dt)):
        q = [0 if i in W else E[i] * (a0 + al[i] - (y[i + 1] - y[i]) / dx) for i in range(N - 1)]
        for i in range(1, N - 1): y[i] -= dt * (q[i] - q[i - 1]) / dx
    return [(i * dx, v) for i, v in enumerate(y)]


def plan(x, y, w, h, base, prof, land=14, old=True, walls='', mk=True):
    """平面圖：上方是陸地、下方是海。prof：[(x, 向海推進的像素)]"""
    ln = [(x + a, y + base + b) for a, b in prof]; o = rect(x, y, w, h, W1) + area([(x, y), (x + w, y), *reversed(ln)], SAND)
    if old and mk:
        for sg, col in ((1, SUN), (-1, W3)):
            seg = []
            for (a, b), q in [*zip(prof, ln), ((0, 0), (0, 0))]:
                if b * sg > .5: seg.append(q)
                elif len(seg) > 2: o += area([(seg[0][0], y + base), *seg, (seg[-1][0], y + base)], col); seg = []
                else: seg = []
    o += rect(x, y, w, land, LAND) + P(ln, INK, 1.7)
    if old: o += L(x, y + base, x + w, y + base, INK2, 1.3, '5 4')
    return o + walls


def bars(*ls, w=7): return ''.join(P(l, INK, w, cap='butt') for l in ls)


def f_dikes():
    s = ''; H = 118; base = 50
    for j, (nm, prof, wall) in enumerate((
            ('連岸堤', shore((190,)), lambda y: bars([(191, y + 14), (191, y + 86), (250, y + 92)])),
            ('河口堤', shore((176, 214), t=800), lambda y: rect(180, y, 32, base + 34, W2) + bars([(177, y + 30), (177, y + 84)], [(215, y + 30), (215, y + 84)])),
            ('離岸堤', shore((), a0=.32, t=1500, lee=(200, 52)), lambda y: bars([(152, y + 94), (248, y + 94)])))):
        y = j * (H + 10); s += clip(0, y, 420, H, plan(0, y, 420, H, base, prof, walls=wall(y)) + ''.join(L(92 + k * 20, y + 84, 122 + k * 20, y + 118, SEA, 1.3, None, .7) for k in range(3)))
        s += A(14, y + 84 - 12, 84, y + 84 - 12, WARM, 4.5, None, 13) + T(14, y + 98, '沿岸流', WARM, 13.5, 'start', True, W1)
        mx = 140 if j == 0 else 128 if j == 1 else 200; s += T(mx, y + (44 if j < 2 else 46), '堆積', INK, 14, 'middle', True, SAND)
        ex = 238 if j == 0 else 262 if j == 1 else 300; s += T(ex + 14, y + 74 if j < 2 else y + 74, '侵蝕', PATH, 14, 'middle', True, W1) + L(ex + 8, y + 60, ex + 2, y + 45, PATH, 1.2)
        s += T(410, y + 108, nm, INK, 15, 'end', True, W1)
    return svg(420, 3 * H + 20, s, '三種堤建好數年後的海岸線，來向堆積、去向侵蝕')
F['wv_dikes'] = (f_dikes, '三種堤蓋好數年後（虛線是原來的海岸線）。黃色是新堆積的沙，深色是被侵蝕掉的沙灘。依單線模型計算，示意用。')


def f_wall():
    s = ''
    for i, x in enumerate((0, 216)):
        hi, lo = 62, 88; w = 204
        s += rect(x, hi, w, 100, W1) + rect(x, lo, w, 74, W2)
        bed = [(x, 152), (x + 80, 108), (x + 176, 50), (x + 204, 44)] if i == 0 else [(x, 158), (x + 70, 126), (x + 140, 104), (x + 140, 44), (x + 204, 44)]
        s += area(bed + [(x + w, 172), (x, 172)], SAND) + P(bed, INK2, 1.4)
        s += L(x, hi, x + (156 if i == 0 else 140), hi, SEA, 1.6) + L(x, lo, x + (113 if i == 0 else 140), lo, SEA, 1.6, '5 3') + T(x + 4, hi - 5, '滿潮水位', SEA, 12.5, 'start') + T(x + 4, lo - 5, '乾潮水位', SEA, 12.5, 'start')
        if i == 0: s += P([(x + 113, 88), (x + 156, 62)], PATH, 5) + T(x + 134, 112, '潮間帶', PATH, 14, 'start', True) + L(x + 146, 99, x + 138, 78, PATH, 1.2)
        else: s += rect(x + 137, 34, 8, 96, INK) + T(x + 154, 66, '海堤', INK, 14, 'start', True) + A(x + 124, 74, x + 124, 101, PATH, 2.2, None, 8) + T(x + 118, 122, '堤腳被掏深', PATH, 13, 'end', True, W2)
        s += rect(x + 174, 26 if i == 0 else 22, 20, 22, INK2) + area([(x + 170, 27 - 4 * i), (x + 184, 14 - 4 * i), (x + 198, 27 - 4 * i)], INK)
        s += T(x + w / 2, 194, ('原來的沙灘', '蓋海堤多年後')[i], INK, 14.5, 'middle', True) + T(x + w / 2, 213, ('坡緩，漲退之間露出潮間帶', '乾潮時水仍淹到堤腳')[i], INK2, 13)
    return svg(420, 222, s, '海堤蓋好後堤腳被掏深，潮間帶消失')
F['wv_wall'] = (f_wall, '海堤擋住了浪，也讓浪的能量往下掏，沙灘變低，潮間帶跟著流失。')


def f_rip(q=False):
    H = 330; yb = 286; s = rect(0, 0, 420, H, W2) + area([(0, 148), (150, 152), (166, 196), (150, 236), (0, 236)], W1) + area([(420, 148), (268, 152), (252, 196), (268, 236), (420, 236)], W1)
    cs = [(x, yb + 6 * cos(2 * pi * (x - 210) / 300)) for x in range(0, 421, 10)]; s += area(cs + [(420, H), (0, H)], SAND) + P(cs, INK, 1.6)
    def foam(x0, x1, y): return P([(x0 + i * 5, y + (-5 if i % 2 else 0) + 2 * sin(i)) for i in range(int((x1 - x0) / 5) + 1)], SEA, 2.2)
    for y in (166, 192, 218):
        if q or y != 192: s += foam(10, 142, y) + foam(278, 412, y)
    if q:
        for x, y, t in ((76, 134, '甲'), (209, 196, '乙'), (344, 134, '丙'), (76, 264, '丁')): s += C(x, y, 13, PAPER, INK, 1.5) + T(x, y + 5.5, t, INK, 15, 'middle', True)
        s += T(210, 24, '外海', INK, 14, 'middle', True) + T(210, 318, '沙灘', INK, 14, 'middle', True) + T(344, 252, '白色浪花', SEA, 13, 'middle', True, W2) + T(209, 232, '水色較深', INK, 13) + T(209, 250, '沒有浪花', INK, 13)
        return svg(420, H, s, '沙灘外側的俯視圖：兩側有成排的白色浪花，中間一條水色較深、沒有浪花的缺口')
    for x in (30, 86, 350, 398): s += A(x, 88, x, 138, SEA, 2.6, None, 9)
    s += T(58, 78, '向岸流', SEA, 14.5, 'middle', True) + T(374, 78, '向岸流', SEA, 14.5, 'middle', True)
    s += A(30, 262, 160, 262, WARM, 3.4, None, 11) + A(390, 262, 260, 262, WARM, 3.4, None, 11) + T(80, 252, '沿岸流', WARM, 14.5, 'middle', True, W2) + T(342, 252, '沿岸流', WARM, 14.5, 'middle', True, W2)
    s += flow([(176, 258), (199, 240), (203, 196), (203, 120)], PATH, 4, 12) + flow([(244, 258), (221, 240), (217, 196), (217, 120)], PATH, 4, 12) + flow([(200, 104), (190, 78), (166, 62)], PATH, 3, 10) + flow([(220, 104), (230, 78), (254, 62)], PATH, 3, 10)
    s += T(210, 48, '離岸流', PATH, 16, 'middle', True)
    # 自救
    s += C(210, 142, 5, INK) + L(203, 151, 217, 151, INK, 3) + PA(smooth([(222, 146), (262, 140), (298, 146)]), AXIS, 3.6, None, 12) + PA(smooth([(304, 152), (300, 200), (292, 246)]), AXIS, 3.6, '7 4', 12)
    s += T(282, 126, '1 平行海岸游開', AXIS, 14, 'middle', True, W2) + T(310, 197, '2 再游回岸', AXIS, 14, 'start', True, W1)
    s += T(76, 197, '沙洲上的碎浪', SEA, 13, 'middle', False, W1) + T(210, 318, '沙灘', INK, 14, 'middle', True)
    return svg(420, H, s, '向岸流帶水上岸，沿岸流匯集到缺口，再由離岸流衝向外海；被帶走時平行海岸游開')
F['wv_rip'] = (f_rip, '由海面往下看的近岸流。綠色是逃生路線：先平行海岸游出離岸流，再游回岸邊。')
F['wv_ripq'] = (lambda: f_rip(True), '')


# ---------------------------------------------------------------- 題目附圖
def f_113():
    g = Geo('taiwan', (118.6, 21.4, 122.9, 25.9), 6, 8, 214); s = g.draw() + rect(g.l, g.t, g.w, g.h, 'none', INK2)
    for lon, lat, a, b, side in ((121.67, 23.77, '花蓮地震', '113 年', 1), (120.82, 23.85, '921 地震', '88 年', -1)):
        x, y = g(lon, lat); s += star(x, y, 8, PATH) + (T(x - 4, y + 22, a, INK, 12.5, 'middle', True, W1).replace('text-anchor="middle"', 'text-anchor="start"') + T(x - 4, y + 37, b, INK, 12, 'start', False, W1) if side > 0 else T(x - 2, y + 22, a, INK, 12.5, 'middle', True, LAND) + T(x - 2, y + 37, b, INK, 12, 'middle', False, LAND))
    x = 236; s += T(x, 26, '海嘯警報（4 月 3 日）', INK, 14, 'start', True) + T(x, 48, '07:58 發生地震', INK2, 13, 'start') + T(x, 74, '預估海嘯到達時間', INK, 13, 'start')
    for i, (a, b) in enumerate((('東部', '07:59'), ('東南', '08:10'), ('東北', '08:13'), ('北部', '08:39'), ('西南', '08:54'), ('海峽', '09:58'))): s += T(x, 98 + i * 21, a + '沿海', INK, 13, 'start') + T(x + 104, 98 + i * 21, b, INK, 13, 'end')
    s += T(x, 230, '波高預估都小於 1 公尺', PATH, 13.5, 'start')
    return svg(420, max(g.t + g.h, 240) + 8, s, '臺灣地圖標出兩次地震的震央，花蓮地震在東部海域，921 地震在南投陸地；右邊是各地海嘯預估到達時間')
F['wv_113q'] = (f_113, '')


def f_108():
    """每格由下往上：波前與等深線。角度是行進方向與正上方的夾角，向右為正"""
    s = ''; P5 = {'A': ((24, 100, 36), (56, 84, 52), (92, 70, 66), (126, 62, 80)), 'B': ((24, 100, 38), (45, 78, 27), (60, 56, 15), (66, 34, 4)), 'C': ((22, 66, 90), (56, 66, 90), (90, 66, 90), (124, 66, 90)), 'D': ((88, 104, 0), (86, 82, -15), (78, 60, -31), (58, 36, -50)), 'E': ((52, 104, 0), (54, 82, 15), (62, 60, 31), (82, 36, 50))}
    for i, (k, v) in enumerate(P5.items()):
        x, y = i % 2 * 212 + 4, i // 2 * 134 + 4; s += L(x + 22, y + 14, x + 150, y + 14, INK, 2) + opt(x - 2, y + 19, k) + T(x + 156, y + 19, '海岸', INK, 12.5, 'start')
        for j, yy in enumerate((40, 62, 84)): s += L(x + 6, y + yy, x + 150, y + yy, BLUE, 1.4, '9 7') + (T(x + 156, y + yy + 5, ('等深線 淺', '', '等深線 深')[j], BLUE, 11.5, 'start') if j != 1 else '')
        for j, (a, b, th) in enumerate(v):
            dx, dy = 21 * cos(R(th)), 21 * sin(R(th)); s += P([(x + a - dx, y + b - dy), (x + a + dx, y + b + dy)], INK2, 4.4)
        for j in (0, 2): a, b, th = v[j]; u, w = sin(R(th)), -cos(R(th)); s += A(x + a - 12 * u, y + b - 12 * w, x + a + 15 * u, y + b + 15 * w, PATH, 2.2, None, 8)
    x, y = 216, 272; s += P([(x + 12, y + 40), (x + 54, y + 40)], INK2, 4.4) + T(x + 66, y + 45, '波前', INK, 13, 'start') + A(x + 12, y + 66, x + 54, y + 66, PATH, 2.2) + T(x + 66, y + 71, '行進方向', INK, 13, 'start') + L(x + 12, y + 92, x + 54, y + 92, BLUE, 1.4, '9 7') + T(x + 66, y + 97, '等深線', INK, 13, 'start')
    return svg(420, 400, s, '五個選項的波浪傳播路徑：A 愈走愈偏向平行海岸，B 愈走愈接近垂直海岸，C 一直平行海岸前進，D 原本垂直後來偏左，E 原本垂直後來偏右')
F['wv_108q'] = (f_108, '')


def f_head():
    s = ''; cape = lambda u: exp(-(u / 27) ** 2)
    for i, (k, am) in enumerate((('A', 9), ('B', -11), ('C', 0))):
        x, y = i * 140 + 4, 6; xs = [j * 2 for j in range(0, 65)]; g = [(x + a, y + 134 - 34 * cape(a - 64)) for a in xs]
        s += rect(x, y + 20, 128, 126, W1) + area(g + [(x + 128, y + 146), (x, y + 146)], LAND) + P(g, INK, 1.7) + opt(x, y + 13, k) + T(x + 64, y + 139, '岬角', INK, 13)
        for j, yy in enumerate((34, 54, 76)):
            m = am * (j / 2) ** 1.0; w = 34; f = lambda a: yy + m * exp(-((a - 64) / w) ** 2)
            s += P([(x + a, y + f(a)) for a in xs], SEA, 1.4)
            for a in (24, 64, 104):
                sl = -2 * m * (a - 64) / w ** 2 * exp(-((a - 64) / w) ** 2) * 1.6; q = sqrt(1 + sl * sl); s += A(x + a, y + f(a) - 1, x + a - 15 * sl / q, y + f(a) + 15 / q, PATH, 2.2, None, 7)
    for i, (k, h, w) in enumerate((('D', 17, 42), ('E', 54, 21))):
        x, y = i * 210 + 30, 166; xs = [j * 2 for j in range(0, 76)]; o = 134 if k == 'D' else 134
        g = [(x + a, y + 82 - 36 * cape((a - 75) * .95)) for a in xs]; f = [(x + a, y + (74 if k == 'D' else 90) - h * exp(-((a - 75) / w) ** 2)) for a in xs]
        s += rect(x, y + 14, 150, 82, W1) + area(g + [(x + 150, y + 96), (x, y + 96)], LAND) + P(g, INK, 1.9) + P(f, PATH, 2, 'none', '6 4') + opt(x - 24, y + 28, k)
    s += L(118, 280, 152, 280, INK, 1.9) + T(158, 285, '現在', INK, 13, 'start') + P([(214, 280), (248, 280)], PATH, 2, 'none', '6 4') + T(254, 285, '未來的海岸線', INK, 13, 'start')
    return svg(420, 294, s, 'A 到 C 是波浪傳向岬角的俯視圖：A 往兩側散開，B 往岬角靠攏，C 方向不變；D 是岬角變平、兩側淤積，E 是岬角更突出、兩側後退')
F['wv_headq'] = (f_head, '')


def f_bay():
    co = smooth([(0, 88), (45, 89), (86, 85), (122, 68), (155, 56), (188, 68), (210, 110), (222, 158), (240, 184), (258, 158), (270, 110), (296, 76), (340, 60), (380, 68), (420, 80)], 8)
    s = rect(0, 0, 420, 270, W1) + area(co + [(420, 0), (0, 0)], LAND) + P(co, INK, 1.8)
    far = lambda x, y: min(math.hypot(x - a, y - b) for a, b in co)
    for d in (24, 50): s += P(smooth([(x, next((y for y in range(268, 0, -2) if far(x, y) < d), 0)) for x in range(-10, 431, 12)], 4), INK2, 1.1, 'none', '4 4')
    for x, y, a, b, k in ((45, 89, 0, -14, '甲'), (155, 56, 0, -14, '乙'), (240, 184, 0, -20, '丙'), (270, 110, -15, 0, '丁'), (340, 60, 0, -14, '戊')): s += C(x, y, 4.5, PATH) + T(x + a, y + b, k, INK, 17, 'middle', True)
    for x in (80, 180, 280, 380): s += A(x, 262, x, 236, SEA, 2.6, None, 9)
    s += T(20, 232, '海洋', INK, 14, 'start', True) + T(400, 24, '陸地', INK, 14, 'end', True) + T(130, 254, '波浪', SEA, 13) + T(20, 176, '虛線：等深線', INK2, 12.5, 'start')
    return svg(420, 270, clip(0, 0, 420, 270, s), '海岸俯視圖：丙在向海突出的岬角前端，乙和戊在海灣最內側，甲在平直的海岸，丁在岬角側面')
F['wv_bayq'] = (f_bay, '')


def f_ball():
    s = rect(0, 0, 420, 250, W1) + rect(0, 0, 120, 250, SAND) + L(120, 0, 120, 250, INK, 1.8)
    for x in (128, 186, 244, 302): s += L(x, 0, x + 112, 250, SEA, 1.8)
    bx, by = 214, 128; s += T(58, 130, '海岸', INK, 15, 'middle', True)
    dx, dy = 250, -112; q = math.hypot(dx, dy); dx /= q; dy /= q
    for k, (u, v) in dict(A=(0, -1), B=(dx, dy), C=(0, 1), D=(-dx, -dy)).items():
        s += A(bx + 15 * u, by + 15 * v, bx + 70 * u, by + 70 * v, PATH, 3.4, None, 12) + T(bx + 86 * u, by + 86 * v + 6, k, INK, 17, 'middle', True, W1)
    s += C(bx, by, 12, SUN, INK, 1.5) + T(bx, by + 4.5, '球', '#1b2225', 12.5) + T(404, 240, '斜線：波峰線', SEA, 13, 'end', True, W1)
    return svg(420, 250, s, '海岸在左側、呈南北直線。波峰線由左上往右下傾斜。A 往上、B 往右上離岸、C 往下、D 往左下向岸')
F['wv_ballq'] = (f_ball, '')


def f_98():
    s = ''
    def cell(i, k, lf, rt):
        x, y = i % 3 * 141 + 3, i // 3 * 132 + 4; w = 132; b = 58
        prof = [(a, lf * exp(-(66 - a) / 30)) for a in range(0, 65, 2)] + [(66, lf), (66.01, rt)] + [(a, rt * exp(-(a - 66) / 30)) for a in range(68, 133, 2)]
        o = plan(x, y + 20, w, 100, 38, prof, old=k != '', mk=False, walls=bars([(x + 66, y + 32), (x + 66, y + b + 36)], w=5))
        cs = ''.join(P([(x + 14 + j * 30, y + 120), (x + 40 + j * 30, y + 100)], SEA, 1.3, o=.7) for j in range(4))
        return o + cs + (opt(x, y + 14, k) if k else T(x + 2, y + 14, '剛建好時', INK, 13.5, 'start', True))
    s += cell(0, '', 0, 0) + A(112, 116, 84, 90, PATH, 5, None, 14) + T(30, 42, '沙灘', INK, 12.5) + T(98, 42, '海岸', INK, 12.5) + T(40, 100, '海', INK, 13)
    for i, (k, a, b) in enumerate((('A', 0, 0), ('B', 17, 17), ('C', -14, 17), ('D', 17, -14), ('E', -14, -14))): s += cell(i + 1, k, a, b)
    return svg(420, 262, s, '海岸在上、海在下，突堤由海岸往下伸，波浪由右下往左上傳。A 兩側不變，B 兩側沙灘都變寬，C 左窄右寬，D 左寬右窄，E 兩側都變窄')
F['wv_98q'] = (f_98, '')


def f_tp():
    s = ''; W = 132; H = 150
    def cell(i, k):
        x, y = i % 3 * 141 + 3, i // 3 * 176 + 22; p = lambda *q: [(x + a, y + b) for a, b in q]
        co = p((36, 0), (40, 18), (44, 34)); c2 = p((46, 50), (50, 62), (56, 80), (62, 104), (68, 124), (74, H))
        o = rect(x, y, W, H, W1) + area(co + p((62, 30), (100, 28), (W, 27), (W, 0)), SAND) + area(c2 + p((W, H), (W, 44), (100, 44), (64, 47)), SAND) + P(co + p((62, 30), (100, 28), (W, 27)), INK, 1.4) + P(p((W, 44), (100, 44), (64, 47)) + c2, INK, 1.4)
        dep = lambda q, tx, ty: area(smooth(q, 6), SUN) + P(smooth(q, 6), INK2, 1) + T(x + tx, y + ty, '堆積', INK, 13, 'middle', True)
        ero = lambda q, tx, ty, hl=W1: area(smooth(q, 6), W3) + P(smooth(q, 6), INK, 1.3, 'none', '4 3') + T(x + tx, y + ty, '侵蝕', PATH, 13, 'middle', True, hl)
        Nd = lambda: dep(p((36, 0), (24, 8), (26, 24), (44, 34), (40, 18), (36, 0)), 66, 17) + dep(p((46, 50), (32, 54), (38, 72), (53, 72), (50, 62), (46, 50)), 18, 48)
        Ne = lambda: ero(p((36, 0), (46, 6), (52, 20), (44, 34), (40, 18), (36, 0)), 18, 22)
        if k == 'A': o += Ne() + dep(p((64, 113), (46, 124), (52, 142), (73, H - 2), (68, 124), (64, 113)), 96, 140)
        if k == 'B': o += Nd() + ero(p((64, 113), (80, 122), (86, 138), (75, H - 1), (68, 124), (64, 113)), 104, 134, SAND)
        if k == 'C': o += dep(p((24, 78), (8, 88), (8, 108), (25, 116), (24, 78)), 20, 136) + ero(p((53, 70), (72, 76), (74, 96), (63, 106), (56, 80), (53, 70)), 102, 92, SAND)
        if k == 'D': o += Ne() + dep(p((53, 72), (42, 82), (48, 100), (61, 102), (56, 80), (53, 72)), 88, 96) + ero(p((64, 113), (80, 122), (86, 138), (75, H - 1), (68, 124), (64, 113)), 104, 140, SAND)
        o += bars(p((50, 63), (27, 78), (30, 114)), p((65, 112), (46, 115)), w=5) + T(x + 96, y + 40, '淡水河', INK, 11.5)
        return clip(x, y, W, H, o) + rect(x, y, W, H, 'none', INK2, 0, 1) + (opt(x, y - 6, k) if k else T(x, y - 6, '原來的海岸', INK, 13.5, 'start', True))
    s += cell(0, '') + A(16, 46, 16, 26, INK, 1.8, None, 7) + T(16, 60, '北', INK, 13, 'middle', True) + T(98, 118, '臺北港', INK, 13) + L(76, 114, 52, 112, INK, 1.1)
    for i, k in enumerate('ABCD'): s += cell(i + 1, k)
    x = 285; y = 198; s += T(x + 4, y + 30, '粗線：防波堤', INK, 13, 'start') + rect(x + 4, y + 48, 18, 13, SUN) + T(x + 28, y + 60, '新堆積的沙', INK, 13, 'start') + rect(x + 4, y + 72, 18, 13, W3) + T(x + 28, y + 84, '被侵蝕的地', INK, 13, 'start') + T(x + 4, y + 110, '左邊是海', INK2, 13, 'start') + T(x + 4, y + 130, '右邊是陸地', INK2, 13, 'start')
    return svg(420, 354, s, '臺北港與淡水河口的平面圖與四個選項：A 北側侵蝕南側堆積，B 北側堆積南側侵蝕，C 防波堤外側堆積、港內侵蝕，D 港內堆積、南北兩側侵蝕')
F['wv_tpq'] = (f_tp, '')
