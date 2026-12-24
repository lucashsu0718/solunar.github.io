"""第 16～18 節：海氣交互作用、聖嬰與反聖嬰、監測與影響。

赤道太平洋剖面共用 cell()。數值以 NOAA／PMEL 對平常年的描述定錨：海面西邊比東邊高約 0.46 公尺、
斜溫層西邊約 150 公尺深、東邊約 30 公尺深、海面水溫西邊比東邊高約 8°C。
海面傾斜與斜溫層傾斜都設成和東風的強度成正比（穩定狀態下，風的推力和海面傾斜造成的壓力差互相抵銷）。
v 是這一年的狀態：−1 強反聖嬰、0 正常年、+1 強聖嬰。中間的數值是線性內插，屬於簡化示意。
"""
from ._base import *

lin = lambda v, a, b, c: b + (c - b) * v if v >= 0 else b + (b - a) * v          # v=−1, 0, 1 時的三個值，中間直線內插
wind = lambda v: lin(v, 1.3, 1, .2)                      # 東風相對於正常年的強度
eta = lambda lon, v: .46 * wind(v) * (200 - lon) / 160       # 海面高（公尺），相對於平均
depth = lambda lon, v: 90 + 120 * wind(v) * (200 - lon) / 160   # 斜溫層深（公尺）
center = lambda v: lin(v, 137, 145, 190)                    # 上升氣流（雨雲）的經度
sst_w = lambda v: lin(v, 29.6, 29, 28.2)
sst_e = lambda v: lin(v, 19.3, 21, 25.5)
def sst(lon, v):
    e = lin(v, 175, 190, 225); g = lambda x: 1 / (1 + math.exp(-(e - x) / 16)); a, b = g(120), g(280)
    return sst_e(v) + (sst_w(v) - sst_e(v)) * (g(lon) - b) / (a - b)
def num(x, y, k, c=INK): return C(x, y, 9, c) + T(x, y + 4.6, k, PAPER, 13, 'middle', True)

def cloud(x, y, k=1., rain=True, h=1.):
    """積雨雲：下平上高，底下是雨"""
    s = ''.join(L(x + a * k, y + 8 * k, x + (a - 5) * k, y + 22 * k, BLUE, 1.5) for a in (-16, -8, 0, 8, 16)) if rain else ''
    b = [(-17, 0, 10), (-6, -2, 12), (7, -2, 12), (18, 0, 10), (-9, -15 * h, 12), (6, -17 * h, 13), (-3, -29 * h, 12), (9, -32 * h, 10)]
    return s + ''.join(C(x + a * k, y + c * k, r * k, PAPER, INK2, 2.4) for a, c, r in b) + ''.join(C(x + a * k, y + c * k, r * k - 1, PAPER) for a, c, r in b)

def cell(v, x0, x1, ya, ys, m=1., tilt=40, bottom=190, up=True, lab=True, cl=1.):
    """赤道剖面。x0–x1 海盆左右、ya 高空、ys 平均海面、m 每公尺幾個像素（深度）、tilt 每公尺海面高畫幾個像素"""
    X = lambda lon: x0 + (lon - 120) / 160 * (x1 - x0); Y = lambda lon: ys - tilt * eta(lon, v); D = lambda lon: Y(lon) + m * depth(lon, v); yb = ys + m * bottom
    lon = [120 + 4 * i for i in range(41)]; top = [(X(a), Y(a)) for a in lon]; th = [(X(a), D(a)) for a in lon]; g = uid('w')
    st = ''.join(f'<stop offset="{i / 10}" stop-color="{WARM}" stop-opacity="{max(.04, min(.85, (sst(120 + 16 * i, v) - 18.5) / 13)):.2f}"/>' for i in range(11))
    s = f'<defs><linearGradient id="{g}">{st}</linearGradient></defs>'
    s += area(top + [(x1, yb), (x0, yb)], W2) + area(th + [(x1, yb), (x0, yb)], W3) + area(top + th[::-1], W1) + area(top + th[::-1], f'url(#{g})')
    s += P(top, SEA, 2) + P(th, INK, 1.8, d='6 4')
    s += area([(x0 - 34, ys - 20), (x0 - 8, ys - 20), (x0, Y(120)), (x0 + 7, yb), (x0 - 34, yb)], LAND) + area([(x1 + 34, ys - 26), (x1 + 10, ys - 26), (x1, Y(280)), (x1 - 7, yb), (x1 + 34, yb)], LAND)
    w = wind(v); cx = X(center(v)); ylow = ys - 25 if not lab else ys - 27
    # 近海面的風：雨雲東邊吹東風，聖嬰時雨雲西邊吹西風
    n0 = 3 if v < .5 else 2; a0, a1 = cx + 34 * cl, x1 - 16; seg = (a1 - a0) / n0; ln = seg * .8 * min(1, .45 + .42 * w)
    for i in range(n0): q = a0 + seg * (i + .5); s += A(q + ln / 2, ylow, q - ln / 2, ylow, AXIS, 1.4 + 2 * w, None, 7 + 3 * w)
    if v > .5: s += A(x0 + 6, ylow, cx - 34 * cl, ylow, AXIS, 2, None, 8)
    # 高空回流與下沉
    s += PA([(cx + 10, ya + 6), (cx + 26, ya), (x1 - 34, ya), (x1 - 20, ya + 8), (x1 - 16, ys - 44 if lab else ys - 36)], PATH, 1.4 + 1. * min(1.2, w + .15), None, 8)
    if v > .5: s += PA([(cx - 10, ya + 6), (cx - 26, ya), (x0 + 26, ya), (x0 + 14, ya + 8), (x0 + 10, ys - 36)], PATH, 1.6, None, 8)
    s += cloud(cx, ys - 38 * cl, cl)
    s += A(cx, ys - 34 * cl, cx, ys - 66 * cl, PATH, 2.2, None, 8)
    if up:       # 東邊的湧升流
        yy = D(280); k = .55 + .5 * w; s += PA(smooth([(x1 - 92, yb - 8), (x1 - 48, yb - 12), (x1 - 24, yb - 34 * m - 6), (x1 - 17, yy + (yb - yy) * (.12 if w > .5 else .45))]), COLD, 1. + 2.6 * w, None, 6 + 5 * min(1, w))
    return s, X, Y, D

# ------------------------------------------------------------------ 16 海氣交互作用
def f_loop():
    ys = 142; s = area(wave(0, 420, ys, 3, 60) + [(420, 220), (0, 220)], W1) + P(wave(0, 420, ys, 3, 60), SEA, 2)
    s += T(210, 24, '大氣', INK, 17, 'middle', True) + T(210, 210, '海洋', INK, 17, 'middle', True)
    s += A(52, 52, 52, 134, AXIS, 4, None, 12) + T(52, 44, '風的推力', AXIS, 14, 'middle', True) + T(52, 182, '海流、波浪', INK, 13)
    s += A(150, 162, 150, 78, WARM, 4, None, 12) + T(150, 68, '熱', WARM, 14, 'middle', True) + T(150, 182, '暖海加熱空氣', INK, 13)
    s += A(243, 162, 243, 78, BLUE, 3, None, 11) + A(272, 78, 272, 134, BLUE, 3, None, 11) + T(258, 68, '水氣與雨', BLUE, 14, 'middle', True) + T(258, 182, '蒸發、降雨', INK, 13)
    s += A(349, 162, 349, 78, EQ, 3, None, 11) + A(378, 78, 378, 134, EQ, 3, None, 11) + T(364, 68, '氣體', EQ, 14, 'middle', True) + T(364, 182, '二氧化碳、氧', INK, 13)
    return svg(420, 220, s, '大氣用風推動海水，海洋把熱和水氣交給大氣，雨水和氣體在兩者之間來回交換')
F['en_loop'] = (f_loop, '海洋和大氣交換的四樣東西。風把動量交給海水，海水把熱和水氣交給空氣，雨水和二氧化碳來回跑。')

def f_flux():
    g = Geo('world', (-100, -58, 260, 66), 0, 0, 420, 1.12); s = g.draw(); 
    def box(a, b, c, d, t, tx, ty, an='middle'):
        (x, y), (u, w) = g(a, d), g(c, b); X, Y = g(tx, ty)
        return f'<rect x="{n(x)}" y="{n(y)}" width="{n(u - x)}" height="{n(w - y)}" fill="{WARM}" fill-opacity=".45" stroke="{WARM}" stroke-width="2"/>' + A((x + u) / 2, (y + w) / 2 + 9, (x + u) / 2, (y + w) / 2 - 11, INK, 2.4, None, 8) + T(X, Y, t, INK, 13, an, True, PAPER)
    s += box(124, 26, 168, 44, '黑潮', 178, 32, 'start') + box(-80, 27, -42, 46, '灣流', -61, 14) + box(18, -42, 48, -28, '阿古拉斯海流', 34, -54) + box(150, -42, 174, -24, '東澳海流', 162, -54) + box(-58, -42, -34, -26, '巴西海流', -52, -54)
    for a, b in ((214, 260), (-100, -84)):
        (x, y), (u, w) = g(a, 5), g(b, -6); s += f'<rect x="{n(x)}" y="{n(y)}" width="{n(u - x)}" height="{n(w - y)}" fill="{COLD}" fill-opacity=".5" stroke="{COLD}" stroke-width="1.6"/>'
    x, y = g(237, 0); s += A(x, y - 11, x, y + 9, INK, 2.4, None, 8) + T(x - 2, y - 17, '赤道冷水', INK, 13, 'middle', True, PAPER)
    return svg(420, round(g.h), s, '世界地圖上五個暖流釋放熱量的區域，以及赤道東太平洋吸收熱量的區域')
F['en_flux'] = (f_flux, '箭頭朝上：海洋把熱交給大氣。五個橘框都在大洋西側的暖流上。箭頭朝下：大氣把熱交給海洋，最明顯的是赤道東太平洋的冷水區。位置參考課本的熱流量圖重畫。')

def f_typhoon():
    ys, yb = 150, 268; th = lambda x: 205 - 46 * math.exp(-((x - 175) / 42) ** 2) - (8 if x > 215 else 8 * max(0, (x - 175) / 40))
    xs = [i * 6 for i in range(71)]; s = area([(0, ys), (420, ys), (420, yb), (0, yb)], W3) + area([(0, ys), (420, ys)] + [(x, th(x)) for x in xs[::-1]], W1)
    s += area([(0, ys), (150, ys)] + [(x, th(x)) for x in xs[:26][::-1]], WARM, .5) + P([(x, th(x)) for x in xs], INK, 1.8, d='6 4') + L(0, ys, 420, ys, SEA, 2)
    s += area([(200, ys), (420, ys)] + [(x, th(x)) for x in xs[::-1] if x >= 200], COLD, .45)
    for sd in (-1, 1):                               # 眼牆兩側的雲
        for a, b, r in ((24, 60, 20), (22, 90, 18), (44, 52, 20), (66, 50, 17), (48, 74, 17), (90, 48, 14)): s += C(175 + sd * a, ys - b * .9 - 14, r, PAPER, INK2, 2.2)
        for a, b, r in ((24, 60, 20), (22, 90, 18), (44, 52, 20), (66, 50, 17), (48, 74, 17), (90, 48, 14)): s += C(175 + sd * a, ys - b * .9 - 14, r - 1, PAPER)
    s += ''.join(L(175 + a, ys - 34, 175 + a - 5, ys - 6, BLUE, 1.6) for a in (-66, -52, -38, -24, 26, 40, 54, 68)) + T(175, 44, '颱風眼', INK, 13, 'middle', False, PAPER)
    s += A(66, 40, 16, 40, INK, 3, None, 11) + T(42, 26, '前進方向', INK, 13)
    s += PA(smooth([(30, ys - 8), (60, ys - 12), (84, ys - 28), (96, ys - 50)]), WARM, 3, None, 10) + T(4, ys - 22, '熱、水氣', WARM, 13.5, 'start', True, PAPER)
    s += A(165, 246, 165, 172, COLD, 3.4, None, 11) + A(185, 246, 185, 172, COLD, 3.4, None, 11) + T(175, 262, '強風和低壓把冷水帶上來', INK, 13, 'middle', False, W3)
    s += T(60, 180, '暖海水', INK, 14, 'middle', True) + T(318, 179, '留下一條冷海水', INK, 14, 'middle', True) + T(60, 232, '斜溫層以下的冷水', INK, 13, 'middle')
    return svg(420, yb, s, '颱風由右往左經過海面，前方是暖海水提供熱和水氣，下方冷水被攪上來，後方留下冷海水')
F['en_typhoon'] = (f_typhoon, '颱風從暖海水拿走熱和水氣，同時把底下的冷水翻上來。它走過的地方，海面會留下一條冷海水。（示意，海水深度放大畫）')

def f_scale():
    s = ''; X = lambda t: 20 + (math.log10(t)) / 11.2 * 384; y = 128; d, yr = 86400, 3.156e7
    s += L(14, y, 410, y, INK, 1.5)
    for t, a in ((1, '1 秒'), (60, '1 分'), (3600, '1 時'), (d, '1 天'), (30 * d, '1 月'), (yr, '1 年'), (100 * yr, '百年'), (1000 * yr, '千年')): s += L(X(t), y, X(t), y + 6, INK, 1.2) + T(X(t), y + 21, a, INK2, 12)
    def bar(a, b, t, yy, c, an='middle', tx=None): x, u = X(a), X(b); u = max(u, x + 7); return f'<rect x="{n(x)}" y="{y - 10}" width="{n(u - x)}" height="10" fill="{c}"/>' + L((x + u) / 2, y - 12, (x + u) / 2, yy + 6, c, 1.2) + T(tx if tx else (x + u) / 2, yy, t, INK, 13.5, an, True)
    s += bar(1, 10, '風浪', 92, AXIS) + bar(10, 25, '湧浪', 58, BLUE) + bar(12.42 * 3600, 24.84 * 3600, '潮汐', 58, EQ) + bar(3 * d, 12 * d, '颱風', 92, INK2) + bar(60 * d, 250 * d, '表層洋流', 24, SUN) + bar(2 * yr, 7 * yr, '聖嬰', 58, WARM) + bar(1000 * yr, 2000 * yr, '溫鹽環流', 92, COLD, 'middle', 384)
    return svg(420, 158, s, '各種海洋與大氣現象的時間尺度，由短到長：風浪、湧浪、潮汐、颱風、表層洋流、聖嬰、溫鹽環流')
F['en_scale'] = (f_scale, '時間尺度。橫軸每一格代表的時間不一樣長，愈往右愈長。波浪以秒計，溫鹽環流以千年計，相差十億倍以上。')

# ------------------------------------------------------------------ 17 聖嬰
def f_normal():
    s, X, Y, D = cell(0, 34, 386, 36, 176, .92, 44, 200)
    s += T(210, 24, '高空往東流回去', PATH, 13) + num(238, 126, '1') + T(252, 131, '東風', AXIS, 15, 'start', True, PAPER)
    s += num(56, 210, '2') + T(68, 215, '暖水堆得厚', INK, 14, 'start', True, None)
    s += num(132, 60, '3') + T(145, 65, '低壓、上升、多雨', INK, 14, 'start', True, PAPER)
    s += num(268, 330, '4') + T(280, 335, '湧升流', INK, 14, 'start', True, W3)
    s += num(238, 93, '5') + T(251, 98, '高壓、下沉、少雨', INK, 14, 'start', True, PAPER)
    s += T(148, 300, '斜溫層', INK, 13.5, 'middle', True, W3) + T(190, 345, '冷的深水', INK, 13)
    s += T(16, 150, '印尼', INK, 12.5) + T(403, 144, '南美', INK, 12.5) + T(17, 355, '西', INK, 15, 'middle', True) + T(403, 355, '東', INK, 15, 'middle', True)
    return svg(420, 362, s, '正常年的赤道太平洋剖面：東風把暖水推到西邊，西邊低壓多雨，東邊湧升流強、高壓少雨')
F['en_normal'] = (f_normal, '正常年的赤道太平洋，由南往北看。①到⑤依序讀，就是一個完整的循環。海面與斜溫層的傾斜都放大畫了：實際上海面西邊只比東邊高約 0.5 公尺，斜溫層西邊深約 150 公尺、東邊約 30 公尺。')

def f_three():
    s = ''; h = 176
    for i, (v, t, e) in enumerate(((0, '正常年', '東風強'), (1, '聖嬰年', '東風弱，西邊吹西風'), (-1, '反聖嬰年', '東風更強'))):
        q, X, Y, D = cell(v, 34, 386, 18, 88, .42, 26, 190, True, False, .72); w = ('厚', '薄') if v == 0 else ('變薄', '變厚') if v > 0 else ('更厚', '更薄')
        q += T(17, 62, '西', INK, 13, 'middle', True) + T(403, 56, '東', INK, 13, 'middle', True) + T(52, 104, '暖水' + w[0], INK, 13, 'start', True) + T(288, 160, '湧升流' + ('強' if v == 0 else '弱' if v > 0 else '更強'), INK, 13, 'end', True, W3)
        q += T(130, 160, t, INK, 15.5, 'middle', True, W3) + T(228 if v < .5 else 300, 48, e, INK2, 13, 'middle', False, PAPER)
        s += f'<g transform="translate(0 {i * h})">{q}</g>'
    return svg(420, 3 * h - 4, s, '由上到下是正常年、聖嬰年、反聖嬰年的赤道太平洋剖面')
F['en_three'] = (f_three, '三種年份放在一起看。虛線是斜溫層：聖嬰年變平，反聖嬰年變陡。雨雲跟著暖水跑，聖嬰年移到中太平洋。')

def f_lines():
    a = Chart(66, 34, 330, 114, (120, 280), (-.32, .32)); b = Chart(66, 160, 330, 312, (120, 280), (190, 0)); xs = [120, 280]
    s = a.axes([], [(.23, '+23'), (0, '0'), (-.23, '−23')], '', '', False, True) + b.axes([(120, '120°E'), (160, '160°E'), (200, '160°W'), (240, '120°W'), (280, '80°W')], [(0, '0'), (50, '50'), (100, '100'), (150, '150')], '', '', False, True)
    s += T(66, 22, '海面高度（公分，和平均比）', INK, 13, 'start', True) + T(66, 148, '斜溫層的深度（公尺）', INK, 13, 'start', True)
    for v, c, w, d, t, dy1, dy2 in ((-1, COLD, 2.6, '8 4', '反聖嬰：陡', 9, 0), (0, INK, 2.2, None, '正常', 1, 8), (1, WARM, 3, '2.5 4', '聖嬰：平', 4, 5)):
        s += P(a.pts([(x, eta(x, v)) for x in xs]), c, w, d=d, cap='butt') + P(b.pts([(x, depth(x, v)) for x in xs]), c, w, d=d, cap='butt')
        s += T(337, a.y(eta(280, v)) + dy1, t, c, 13, 'start', True) + T(337, b.y(depth(280, v)) + dy2, t, c, 13, 'start', True)
    s += T(74, 304, '西', INK, 14, 'start', True, PAPER) + T(322, 304, '東', INK, 14, 'end', True, PAPER)
    return svg(420, 338, s, '三種年份的海面高度與斜溫層深度由西到東的變化線，反聖嬰最陡，聖嬰最平')
F['en_lines'] = (f_lines, '把東西兩邊連成一條線。海面西高東低、斜溫層西深東淺，三種年份都一樣，差別在線有多陡。正常年用實際的約略值，另外兩條依東風強弱推算（示意）。')

# 11 月到隔年 1 月平均的海洋聖嬰指數（ONI，Niño 3.4 區海溫距平，°C），1950～2025。NOAA 氣候預測中心，ERSSTv6，公有領域
ONI = [-.8, .7, .1, .6, -.4, -1.5, -.4, 1.6, .6, .1, -.1, 0, -.3, 1.1, -.7, 1.6, -.3, -.4, .9, .7, -1.1, -.8, 1.8, -2.0, -.7, -1.6, .8, .8, .1, .6, 0, -.1, 2.1, -.9, -1.1, -.4, 1.2, 1.0, -1.8, 0, .3, 1.4, 0, .2, 1.0, -1.0, -.4, 2.4, -1.5, -1.5, -.8, -.3, 1.1, .3, .7, -.8, .9, -1.7, -.8, 1.5, -1.5, -.9, 0, -.1, .8, 2.6, -.4, -.8, 1.1, .8, -1.1, -.8, -.7, 2.0, -.4, -.6]
def f_oni():
    c = Chart(44, 30, 412, 240, (1949.3, 2025.7), (-2.9, 3.0)); s = ''
    for i, v in enumerate(ONI):
        y = 1950 + i; x = c.x(y); s += f'<rect x="{n(x - 1.9)}" y="{n(c.y(max(v, 0)))}" width="3.8" height="{n(abs(c.y(v) - c.y(0)))}" fill="{(WARM if v > 0 else COLD) if abs(v) >= .5 else INK2}"/>' if v else ''
    s += c.axes([(y, str(y)) for y in range(1950, 2021, 10)], [(2, '+2'), (1, '+1'), (0, '0'), (-1, '−1'), (-2, '−2')]) + L(44, c.y(0), 412, c.y(0), INK, 1)
    s += L(44, c.y(.5), 412, c.y(.5), WARM, 1.2, '4 4') + L(44, c.y(-.5), 412, c.y(-.5), COLD, 1.2, '4 4')
    for y, d in ((1972, 0), (1982, 0), (1997, 0), (2015, 0), (2023, 3)): s += T(c.x(y) + d, c.y(ONI[y - 1950]) - 5, str(y), INK, 12)
    for y in (1973, 1988, 2007): s += T(c.x(y), c.y(ONI[y - 1950]) + 14, str(y), INK, 12)
    s += T(52, 44, '聖嬰（東邊偏暖）', WARM, 13.5, 'start', True) + T(52, 219, '反聖嬰', COLD, 13.5, 'start', True, PAPER) + T(52, 235, '（東邊偏冷）', COLD, 13.5, 'start', True, PAPER) + T(44, 18, '冬季海溫距平（°C）', INK, 13, 'start')
    return svg(420, 264, s, '1950 到 2025 年每年冬季赤道中東太平洋海溫距平長條圖，正負交錯但間隔不固定')
F['en_oni'] = (f_oni, '赤道中東太平洋每年冬季（11 月到隔年 1 月）的海溫距平。超過 +0.5°C 偏聖嬰，低於 −0.5°C 偏反聖嬰。有時隔兩年就來，有時隔五年，沒有固定週期。資料：美國 NOAA 的海洋聖嬰指數（ONI）。')

# ------------------------------------------------------------------ 18 監測與影響
def f_map():
    g = Geo('pacific', (100, -40, 290, 42), 0, 0, 420); s = g.draw(); (x, y), (u, w) = g(190, 5), g(240, -5)
    s += L(*g(100, 0), *g(290, 0), INK2, 1, '3 4')
    s += f'<rect x="{n(x)}" y="{n(y)}" width="{n(u - x)}" height="{n(w - y)}" fill="{WARM}" fill-opacity=".4" stroke="{WARM}" stroke-width="2"/>' + T((x + u) / 2, y - 24, '量海溫：', INK, 13.5, 'middle', True, PAPER) + T((x + u) / 2, y - 8, 'Niño 3.4 區', INK, 13.5, 'middle', True, PAPER)
    d, t = g(130.9, -12.4), g(210.4, -17.6)
    s += C(*d, 6, PATH, PAPER, 2) + C(*t, 6, PATH, PAPER, 2) + T(d[0], d[1] + 24, '達爾文', INK, 14, 'middle', True, PAPER) + T(t[0], t[1] + 24, '大溪地', INK, 14, 'middle', True, PAPER) + T((d[0] + t[0]) / 2, d[1] + 20, '比氣壓', INK, 13, 'middle', False, PAPER) + A((d[0] + t[0]) / 2 - 4, d[1] + 5, d[0] + 11, d[1] + 2, PATH, 2) + A((d[0] + t[0]) / 2 + 4, d[1] + 5, t[0] - 11, t[1] - 1, PATH, 2)
    p = g(277, -9); s += C(p[0], p[1], 6, COLD, PAPER, 2) + T(p[0] - 16, p[1] + 26, '祕魯外海：', INK, 13, 'middle', True, PAPER) + T(p[0] - 16, p[1] + 43, '湧升流、水色', INK, 13, 'middle', True, PAPER)
    tw = g(121, 23.7); s += C(*tw, 4, INK, PAPER, 1.5) + T(tw[0] + 9, tw[1] + 5, '臺灣', INK, 13, 'start', False, PAPER)
    return svg(420, round(g.h), s, '太平洋地圖，標出達爾文、大溪地、Niño 3.4 區和祕魯外海')
F['en_map'] = (f_map, '看哪裡就知道是哪一種年：達爾文和大溪地比氣壓，赤道中東太平洋（Niño 3.4 區，北緯 5° 到南緯 5°、西經 170° 到 120°）量海溫，祕魯外海看湧升流和水色。')

def f_seesaw():
    s = ''
    for i, (t, a, l, r, z) in enumerate((('聖嬰', 14, '偏高', '偏低', 'SOI 為負'), ('正常', 0, '和平均差不多', '', 'SOI 接近 0'), ('反聖嬰', -14, '偏低', '偏高', 'SOI 為正'))):
        x, y = 72 + i * 138, 82; dx, dy = 54 * cos(R(a)), 54 * sin(R(a)); p, q = (x - dx, y - dy), (x + dx, y + dy)
        s += area([(x, y + 3), (x - 13, y + 34), (x + 13, y + 34)], INK2) + L(*p, *q, INK, 5) + C(p[0], p[1] - 10, 9, WARM if a > 0 else COLD if a < 0 else INK2) + C(q[0], q[1] - 10, 9, COLD if a > 0 else WARM if a < 0 else INK2)
        s += T(x, 20, t, INK, 16, 'middle', True) + T(x - 40, y + 52, '達爾文', INK, 13) + T(x + 40, y + 52, '大溪地', INK, 13) + T(x, y + 92, z, PATH, 14, 'middle', True)
        s += T(x - 40, y + 69, l, INK2, 13) + T(x + 40, y + 69, r, INK2, 13) if r else T(x, y + 69, l, INK2, 13)
    return svg(420, 184, s, '達爾文和大溪地的氣壓像蹺蹺板：聖嬰時達爾文偏高、大溪地偏低，反聖嬰時相反')
F['en_seesaw'] = (f_seesaw, '氣壓的蹺蹺板。高低指的是「和平均相比」：一邊升，另一邊就降。')

def f_world():
    g = Geo('pacific', (100, -56, 300, 64), 0, 0, 420, 1.2); s = g.draw()
    def blob(lon, lat, rx, ry, c, t, dx=0, dy=5, o=.42, d=None, a='middle'):
        x, y = g(lon, lat); return f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="{rx}" ry="{ry}" fill="{c}" fill-opacity="{o}" stroke="{c}" stroke-width="1.8"{f" stroke-dasharray=\"{d}\"" if d else ""}/>' + T(x + dx, y + dy, t, INK, 13, a, True, PAPER)
    s += blob(124, -8, 44, 26, SAND, '乾旱、易野火', 6, 5, .85, '5 3') + blob(212, 0, 62, 17, BLUE, '雨變多') + blob(278, -8, 13, 22, BLUE, '多雨、', -34, -2) + T(g(278, -8)[0] - 34, g(278, -8)[1] + 15, '淹水', INK, 13, 'middle', True, PAPER)
    s += blob(238, 56, 46, 20, WARM, '偏暖') + blob(262, 32, 36, 15, BLUE, '偏冷、多雨') + blob(136, 36, 24, 20, WARM, '偏暖') + T(g(222, -42)[0], g(222, -42)[1], '（12 月到隔年 5 月左右）', INK2, 12.5)
    tw = g(121, 23.7); s += C(*tw, 4.5, PATH, PAPER, 1.5) + T(tw[0] + 9, tw[1] + 5, '臺灣：暖冬、春雨多', INK, 13, 'start', True, PAPER)
    return svg(420, round(g.h), s, '聖嬰期間太平洋周邊的氣候變化：西側乾旱、赤道中東太平洋與祕魯多雨、北美北部偏暖、南部偏冷多雨')
F['en_world'] = (f_world, '聖嬰期間常見的變化。暖水搬到哪裡，雨就跟到哪裡；高空氣流的路徑跟著改變，連北美洲都受影響。每一次聖嬰的影響不完全相同。')

def f_taiwan():
    s = ''
    # 冬天到春天
    a = Geo('pacific', (103, 2, 157, 40), 0, 22, 206); s += a.draw(); x, y = a(133, 15); tw = a(121, 23.7)
    s += f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="40" ry="31" fill="{WARM}" fill-opacity=".25"/>' + PA(arc(x, y, 38, 100, -150), WARM, 2.4, None, 9) + PA([(x - 41, y + 14), (x - 45, y - 6), (tw[0] + 4, tw[1] + 12)], WARM, 2.8, None, 9)
    s += T(x + 2, y - 2, '高壓', INK, 13.5, 'middle', True, PAPER) + T(x + 2, y + 14, '（反氣旋）', INK, 12, 'middle', False, PAPER)
    s += A(*a(127.5, 32), *a(122.6, 26.8), COLD, 2.2, '5 3', 9) + T(a(121, 34)[0], a(121, 34)[1], '東北季風變弱', INK, 12.5, 'start', True, PAPER) + C(*tw, 4.5, PATH, PAPER, 1.5) + T(tw[0] + 7, tw[1] + 3, '臺灣', INK, 12.5, 'start', True, PAPER)
    s += T(103, 15, '冬天到春天', INK, 14, 'middle', True) + T(103, 22 + a.h + 18, '暖溼的偏南風變多', INK, 13)
    # 颱風季
    b = Geo('pacific', (108, 2, 186, 57), 214, 22, 206, a.h / 55 / (206 / 78)); s += b.draw(); p, q, tb = b(134, 19), b(157, 10), b(121, 23.7)
    s += f'<ellipse cx="{n(p[0])}" cy="{n(p[1])}" rx="26" ry="13" fill="{INK2}" fill-opacity=".25" stroke="{INK2}" stroke-width="1.6" stroke-dasharray="4 3"/><ellipse cx="{n(q[0])}" cy="{n(q[1])}" rx="28" ry="13" fill="{WARM}" fill-opacity=".45" stroke="{WARM}" stroke-width="1.8"/>'
    s += T(p[0], p[1] + 4.5, '平常', INK, 12.5, 'middle', True, PAPER) + T(q[0] + 2, q[1] + 4.5, '聖嬰年', INK, 12.5, 'middle', True, PAPER) + PA(smooth([(p[0] + 20, p[1] - 14), (p[0] + 42, p[1] - 16), (q[0] + 4, q[1] - 17)]), PATH, 2.4, None, 9) + T(q[0] + 8, p[1] - 22, '往東南移', PATH, 13, 'middle', True, PAPER)
    s += C(*tb, 4.5, PATH, PAPER, 1.5) + T(317, 15, '颱風季', INK, 14, 'middle', True) + T(317, 22 + a.h + 18, '颱風生成的位置', INK, 13)
    return svg(420, round(a.h + 50), s, '左圖：菲律賓東方海面的反氣旋把暖溼空氣送往臺灣，東北季風變弱。右圖：聖嬰年颱風生成位置往東南移')
F['en_taiwan'] = (f_taiwan, '聖嬰怎麼影響臺灣。左：菲律賓東方海面多了一個順時針旋轉的高壓，它的西側吹偏南風，把暖溼空氣送過來。右：颱風生成的位置往東南偏。（示意）')

# ------------------------------------------------------------------ 題目附圖
def ebm(D):
    """南北對稱的能量平衡模型：吸收量 ASR 依日照與反照率算，放出量 OLR = A + BT，熱往高緯擴散。回傳兩個以緯度為變數的函式。
    係數：全球平均 239.3 W/m²；吸收量的 P2、P4 係數由年平均日照 ×（1 − 反照率 0.32 + 0.24 P2 + 0.085 P4）算出，B = 2.09 W/m²/K、D = 0.65 是現在的情況"""
    P2 = lambda x: (3 * x * x - 1) / 2; P4 = lambda x: (35 * x ** 4 - 30 * x * x + 3) / 8; a2, a4, B = -175.7, -14.8, 2.09; r2, r4 = B / (B + 6 * D), B / (B + 20 * D)
    return (lambda f: 239.3 + a2 * P2(sin(R(f))) + a4 * P4(sin(R(f)))), (lambda f: 239.3 + a2 * r2 * P2(sin(R(f))) + a4 * r4 * P4(sin(R(f))))

def f_budgetq():
    c = Chart(58, 18, 404, 206, (-90, 90), (0, 350)); a, o = ebm(.65); xs = range(-90, 91, 3); s = c.axes([(-60, '60°S'), (-37, '37°S'), (0, '0°'), (37, '37°N'), (60, '60°N')], [(0, '0'), (100, '100'), (200, '200'), (300, '300')], '緯度', '瓦特／平方公尺', False, True)
    s += P(c.pts([(x, a(x)) for x in xs]), WARM, 2.8) + P(c.pts([(x, o(x)) for x in xs]), COLD, 2.8, d='7 4')
    s += T(c.x(0), c.y(332), '甲', INK, 17, 'middle', True, PAPER) + T(c.x(74), c.y(212), '乙', INK, 17, 'middle', True, PAPER) + T(c.x(74), c.y(120), '丙區', INK, 15, 'middle', True, PAPER)
    return svg(420, 250, s, '甲、乙兩條曲線隨緯度的變化：甲在低緯高於乙、在高緯低於乙，約在南北緯 37 度相交')
F['en_budgetq'] = (f_budgetq, '')

def f_walkerq():
    s = ''
    for i, (hl, tilt, k) in enumerate((('HL', 1, 'A'), ('LH', -1, 'B'), ('LH', 1, 'C'), ('HL', -1, 'D'))):
        x, y = 8 + (i % 2) * 208, 12 + (i // 2) * 128; l, r = x + 42, x + 164; up = l if hl[0] == 'L' else r; dn = r if up == l else l
        s += T(x + 4, y + 14, f'({k})', INK, 15, 'start', True) + A(up, y + 74, up, y + 26, PATH, 2.4) + A(dn, y + 26, dn, y + 74, PATH, 2.4) + (A(l + 8, y + 16, r - 8, y + 16, PATH, 2.4) if up == l else A(r - 8, y + 16, l + 8, y + 16, PATH, 2.4)) + (A(r - 16, y + 82, l + 16, y + 82, AXIS, 2.6) if up == l else A(l + 16, y + 82, r - 16, y + 82, AXIS, 2.6))
        s += T(l, y + 89, hl[0], INK, 16, 'middle', True) + T(r, y + 89, hl[1], INK, 16, 'middle', True)
        s += area([(x + 22, y + 101 - 5 * tilt), (x + 184, y + 101 + 5 * tilt), (x + 184, y + 116), (x + 22, y + 116)], W2) + L(x + 22, y + 101 - 5 * tilt, x + 184, y + 101 + 5 * tilt, SEA, 2.4) + T(x + 11, y + 112, '西', INK, 13) + T(x + 193, y + 112, '東', INK, 13)
    return svg(420, 262, s, '四張小圖，畫出赤道太平洋東西兩側的氣壓高低、垂直環流方向與海面傾斜')
F['en_walkerq'] = (f_walkerq, '')

def f_anomq():
    g = Geo('pacific', (100, -42, 294, 40), 0, 0, 420); s = g.draw(); f = lambda pts: smooth([g(*q) for q in pts]); s += L(*g(100, 0), *g(294, 0), INK2, 1, '3 4')
    out = f([(278, 3), (262, 9), (230, 10), (198, 6), (186, 0), (198, -6), (232, -10), (262, -13), (281, -14)]); inn = f([(279, 0), (250, 5), (222, 5), (207, 0), (222, -5), (252, -7), (279, -9)])
    s += P(out, COLD, 2, d='6 4') + area(inn, COLD, .35) + P(inn, COLD, 2) + T(*g(244, -2.5), '低 1°C 以上', INK, 13, 'middle', True, PAPER) + T(*g(212, 13), '低 0.5°C', INK, 12.5, 'middle', False, PAPER)
    x, y = g(128, 0); s += f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="48" ry="19" fill="{WARM}" fill-opacity=".4" stroke="{WARM}" stroke-width="1.8"/>' + T(x, y + 5, '低壓增強', INK, 13.5, 'middle', True, PAPER)
    x, y = g(248, -28); s += f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="48" ry="17" fill="{EQ}" fill-opacity=".3" stroke="{EQ}" stroke-width="1.8"/>' + T(x, y + 5, '高壓增強', INK, 13.5, 'middle', True, PAPER) + T(*g(134, -26), '澳洲', INK, 13, 'middle', False) + T(g(283, 0)[0], g(0, 14)[1], '', INK, 12)
    return svg(420, round(g.h), s, '太平洋地圖：赤道東太平洋海溫比平均低，西側低壓增強，東南太平洋高壓增強')
F['en_anomq'] = (f_anomq, '')

def f_cellq():
    s = ''; h = 164
    for i, (v, k) in enumerate(((1, '丁'), (0, '戊'), (-1, '己'))):
        q, X, Y, D = cell(v, 34, 386, 18, 88, .42, 26, 180, True, False, .72); s += f'<g transform="translate(0 {i * h})">{q}{T(17, 24, k, INK, 17, "middle", True)}{T(17, 62, "西", INK, 13, "middle", True)}{T(403, 56, "東", INK, 13, "middle", True)}{T(200, 156, "虛線為斜溫層", INK, 12, "middle", False, W3) if i == 0 else ""}</g>'
    return svg(420, 3 * h - 2, s, '丁、戊、己三個年份的赤道太平洋剖面，斜溫層傾斜程度、雨雲位置、風的箭頭長短都不同')
F['en_cellq'] = (f_cellq, '')

def f_sstq():
    """海溫 28°C 以上（暖池）與 26°C 以下（冷舌）的範圍，示意"""
    s = ''; wd = 400; hh = 0
    for i, (k, wp, ct) in enumerate((('甲', 172, 186), ('乙', 214, 252), ('丙', 188, 212))):
        g = Geo('pacific', (105, -32, 294, 32), 10, 0, wd); hh = g.h + 24; q = g.draw(W2)
        cl = uid('c'); q += f'<clipPath id="{cl}"><rect x="10" y="0" width="{wd}" height="{n(g.h)}"/></clipPath>'
        warm = [g(*p) for p in ((105, 21), (140, 20), (wp - 18, 13), (wp - 4, 7), (wp, 0), (wp - 4, -8), (wp - 16, -14), (150, -17), (105, -16))]
        k1 = 282 - ct; cold = [g(*p) for p in ((284, 1), (ct + .7 * k1, 2.4), (ct + .2 * k1, 2.6), (ct, 0), (ct + .2 * k1, -3.6), (ct + .7 * k1, -8), (278, -22), (292, -31))]
        q += f'<g clip-path="url(#{cl})">' + area(smooth(warm + [warm[0]]), WARM, .55) + area(smooth(cold) + [g(294, 1)], COLD, .75) + '</g>'
        land = Geo('pacific', (105, -32, 294, 32), 10, 0, wd).draw('none'); q += land
        q += T(*g(138, 5), '28°C 以上', INK, 13, 'middle', True, PAPER) + T(g(270, 0)[0], g(0, -6)[1], '24°C 以下', INK, 13, 'middle', True, PAPER) + T(24, g.h - 10, k, INK, 18, 'middle', True, PAPER)
        s += f'<g transform="translate(0 {n(i * (g.h + 8))})">{q}</g>'; tot = (i + 1) * (g.h + 8)
    return svg(420, round(tot - 6), s, '甲、乙、丙三張太平洋海面水溫示意圖，西邊的暖水和東邊的冷水範圍各不相同')
F['en_sstq'] = (f_sstq, '')

def f_slpq():
    c = Chart(56, 16, 408, 206, (0, 20), (-4, 4)); s = c.axes([(i, str(i)) for i in range(0, 21, 2)], [(i, ('+' if i > 0 else '−' if i < 0 else '') + str(abs(i))) for i in (-4, -2, 0, 2, 4)], '年', '氣壓距平（百帕）', False, True)
    ev = ((3.6, .55, 3.0), (8.0, .75, 1.7), (9.9, .7, -1.7), (13.4, 1.0, 1.5), (18.3, .6, 2.3)); rn = random.Random(8)
    base = lambda t, k: k * sum(a * math.exp(-((t - b) / w) ** 2) for b, w, a in ev); xs = [i * .125 for i in range(161)]
    nz = [[.28 * sin(2.1 * t + p) + .2 * sin(5.3 * t + 2 * p) + rn.uniform(-.12, .12) for t in xs] for p in (.4, 2.6)]
    d = [(t, base(t, 1) + nz[0][i]) for i, t in enumerate(xs)]; q = [(t, base(t, -.92) + nz[1][i]) for i, t in enumerate(xs)]
    s += L(56, c.y(0), 408, c.y(0), INK, 1.2) + P(c.pts(d), WARM, 2.4, d='6 3', cap='butt') + P(c.pts(q), COLD, 2.2) + T(c.x(4.5), c.y(2.6), '達爾文（虛線）', WARM, 13.5, 'start', True, PAPER) + T(c.x(4.5), c.y(-2.9), '大溪地（實線）', COLD, 13.5, 'start', True, PAPER)
    return svg(420, 248, s, '某二十年間大溪地與達爾文的氣壓距平，兩條曲線常常一高一低')
F['en_slpq'] = (f_slpq, '')

def f_so104():
    q, X, Y, D = cell(0, 34, 386, 22, 104, .48, 30, 180, True, False, .8)
    s = q + T(17, 76, '西', INK, 13, 'middle', True) + T(403, 70, '東', INK, 13, 'middle', True) + T(70, 148, '暖水', INK, 13, 'middle', True) + T(190, 184, '冷水', INK, 13)
    for x, t, k in ((X(131), '達爾文', 0), (X(210), '大溪地', 0)): s += C(x, Y(131 if x < 90 else 210), 4.5, PATH, PAPER, 1.5)
    s += T(X(131) - 14, Y(131) + 19, '達爾文', INK, 12.5, 'start', True, None) + T(X(210) - 14, Y(210) + 19, '大溪地', INK, 12.5, 'start', True, None)
    a = Chart(52, 222, 408, 290, (0, 20), (1011, 1014)); b = Chart(52, 302, 408, 370, (0, 20), (1006.5, 1009.5)); rn = random.Random(3)
    s += a.axes([], [(v, str(v)) for v in (1011, 1012, 1013, 1014)], '', '', False, True) + b.axes([(0, '0'), (5, '5'), (10, '10'), (15, '15'), (20, '20')], [(v, str(v)) for v in (1007, 1008, 1009)], '', '', False, True)
    f = lambda t: .5 * sin(1.35 * t + .4) + .32 * sin(2.3 * t + 1.2) + .16 * sin(4.7 * t); xs = [i * .125 for i in range(161)]; nz = lambda: rn.uniform(-.07, .07)
    s += P(a.pts([(t, 1012.65 + 1.05 * f(t) + nz()) for t in xs]), COLD, 2.2) + P(b.pts([(t, 1008. - 1.1 * f(t) + nz()) for t in xs]), WARM, 2.2, d='6 3', cap='butt')
    s += T(402, 284, '大溪地', COLD, 13, 'end', True, PAPER) + T(402, 315, '達爾文', WARM, 13, 'end', True, PAPER) + T(52, 212, '氣壓（百帕）', INK, 13, 'middle') + T(230, 406, '年', INK, 13)
    return svg(420, 414, s, '上圖是平常年赤道太平洋剖面，下圖是大溪地與達爾文二十年間的氣壓紀錄，大溪地始終較高，兩者起伏相反')
F['en_so104q'] = (f_so104, '')

def f_chlq():
    s = ''; tot = 0; K = lambda o: f'fill="#0b0f12" fill-opacity="{o}"'      # 題目說愈黑濃度愈高，所以這張圖日夜都用同一組灰階
    for i, (k, w) in enumerate((('甲', 168), ('乙', 236))):
        g = Geo('pacific', (105, -42, 296, 60), 10, 0, 400, 1.1); cl = uid('h');
        r = f'<rect x="10" y="0" width="400" height="{n(g.h)}" fill="#f3f4f2"/>'; q = r + f'<clipPath id="{cl}"><rect x="10" y="0" width="400" height="{n(g.h)}"/></clipPath><g clip-path="url(#{cl})">'
        sh = lambda pts, o: f'<path d="M' + 'L'.join(f'{n(a)} {n(b)}' for a, b in smooth([g(*p) for p in pts + pts[:1]])) + f'Z" {K(o)}/>'
        q += sh([(100, 64), (300, 64), (300, 46), (236, 46), (210, 42), (180, 40), (150, 38), (138, 36), (100, 36)], .16) + sh([(100, 66), (300, 66), (300, 52), (230, 52), (200, 48), (165, 45), (145, 42), (100, 42)], .24)      # 北太平洋高緯
        q += sh([(232, 50), (238, 50), (246, 34), (256, 22), (250, 20), (240, 28), (234, 38)], .42) + sh([(284, 2), (276, -4), (274, -12), (280, -20), (284, -32), (291, -32), (291, 0)], .42)      # 美洲西岸
        q += sh([(284, 3), (284 - .35 * (284 - w), 4), (w + .15 * (284 - w), 3), (w, 0), (w + .15 * (284 - w), -4), (284 - .35 * (284 - w), -5), (284, -4)], .2 if i == 0 else .12) + sh([(284, 1.6), (284 - .35 * (264 - w), 2), (w + 20 + .15 * (264 - w), 1.7), (w + 20, 0), (w + 20 + .15 * (264 - w), -2.2), (284 - .35 * (264 - w), -2.8), (284, -2)], .28 if i == 0 else .12)      # 赤道
        q += sh([(153, -22), (156, -28), (154, -36), (149, -38), (149, -24)], .22) + '</g>'
        q += g.draw('none', '#cfc8a8', '#5a5f5c') + L(*g(105, 0), *g(296, 0), '#5a5f5c', 1, '3 4') + T(30, g.h - 12, k, '#111', 18, 'middle', True, '#f3f4f2') + T(g(152, 0)[0], g(0, 3)[1], '赤道', '#111', 12, 'middle', False, '#f3f4f2') + T(g(256, 0)[0], g(0, 42)[1], '美國', '#111', 12.5)
        s += f'<g transform="translate(0 {n(i * (g.h + 8))})">{q}</g>'; tot = (i + 1) * (g.h + 8)
    return svg(420, round(tot - 6), s, '甲、乙兩個年份的太平洋葉綠素濃度灰階示意圖，愈黑濃度愈高，差別在赤道深色帶向西延伸的長度')
F['en_chlq'] = (f_chlq, '')

def f_profq():
    c = Chart(58, 48, 300, 262, (8, 30), (200, 0)); s = c.axes([(t, str(t)) for t in (10, 15, 20, 25, 30)], [(z, str(z)) for z in (0, 50, 100, 150, 200)], '海水溫度（°C）', '深度（公尺）', True, True)
    # 溫度剖面：混合層以下用雙曲正切降到 12°C，斜溫層中心深度用 depth(280, v)
    for v, k, col, w, d, lx, lz in ((-1, '甲', COLD, 2.6, '8 4', 17.4, 14), (0, '乙', INK, 2.2, None, 20.1, 37), (1, '丙', WARM, 3, '2.5 4', 24, 74)):
        t0, z0 = sst_e(v), depth(280, v); f = lambda z: 11 + (t0 - 11) * (1 - math.tanh((z - z0) / 22)) / (1 - math.tanh(-z0 / 22)); s += P(c.pts([(f(z), z) for z in range(0, 201, 4)]), col, w, d=d, cap='butt')
        z, dx, dy = {-1: (18, -16, 2), 0: (32, 16, 18), 1: (62, 18, 20)}[v]; s += T(c.x(f(z)) + dx, c.y(z) + dy, k, col, 16, 'middle', True, PAPER)
    s += T(314, 120, '祕魯外海', INK, 14, 'start', True) + T(314, 139, '三個年份的', INK2, 13, 'start') + T(314, 157, '12 月水溫', INK2, 13, 'start')
    return svg(420, 272, s, '祕魯外海三個年份的水溫隨深度變化：甲表層最冷、暖水最薄，丙表層最暖、暖水最厚')
F['en_profq'] = (f_profq, '')
