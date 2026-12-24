"""第 18 節：正常、聖嬰、反聖嬰三種年份，逐個地方對照。圖名前綴 ep_。

東西兩側的海溫、氣壓沿用第 17 節剖面的約略值（西 29／28.2／29.6°C、1009／1011／1008 百帕；東 21／25.5／19.3°C、1015／1013／1016 百帕，
順序是正常／聖嬰／反聖嬰）。中太平洋取換日線到西經 150° 一帶的約略值。src/sims4/enso_places.js 的資料表用同一組數字。
"""
from ._base import *

YEARS = ('正常年', '聖嬰年', '反聖嬰年')
P_W, P_E = (1009, 1011, 1008), (1015, 1013, 1016)          # 海面氣壓（百帕）

def ep_cloud(x, y, k=1., rain=4):
    """雨雲：rain 是雨絲的條數，0 就只有雲"""
    s = ''.join(L(x + a * k, y + 8 * k, x + (a - 4) * k, y + 19 * k, BLUE, 1.7) for a in [(-1.5 * (rain - 1) / 2 + 1.5 * i) * 6 for i in range(rain)])
    b = [(-13, 0, 8), (-3, -6, 11), (9, -3, 9), (17, 1, 6)]
    return s + ''.join(C(x + a * k, y + c * k, r * k, PAPER, INK2, 2.4) for a, c, r in b) + ''.join(C(x + a * k, y + c * k, r * k - .9, PAPER) for a, c, r in b)

def ell(x, y, rx, ry, fill, edge, o=.4, d=None):
    return f'<ellipse cx="{n(x)}" cy="{n(y)}" rx="{n(rx)}" ry="{n(ry)}" fill="{fill}" fill-opacity="{o}" stroke="{edge}" stroke-width="1.8"{f" stroke-dasharray=\"{d}\"" if d else ""}/>'

# ------------------------------------------------------------------ 先認地圖
def f_map():
    g = Geo('pacific', (95, -40, 293, 40), 0, 0, 420, 1.22); s = g.draw(); s += L(*g(95, 0), *g(293, 0), INK2, 1, '3 4')
    def zone(a, b, c, d, col):
        (x, y), (u, w) = g(a, d), g(c, b); return f'<rect x="{n(x)}" y="{n(y)}" width="{n(u - x)}" height="{n(w - y)}" rx="8" fill="{col}" fill-opacity=".32" stroke="{col}" stroke-width="2"/>'
    s += zone(98, -14, 152, 8, WARM) + zone(178, -8, 212, 8, EQ) + zone(243, -14, 281, 7, COLD)
    X = lambda lon: g(lon, 0)[0]; Y = lambda lat: g(0, lat)[1]
    s += T(X(128), Y(12.5), '西太平洋', INK, 15, 'middle', True, PAPER) + T(X(195), Y(12.5), '中太平洋', INK, 15, 'middle', True, PAPER) + T(X(258), Y(12.5), '東太平洋', INK, 15, 'middle', True, PAPER)
    s += T(X(120), Y(-1.5), '印尼', INK, 13, 'middle', False, PAPER) + T(X(259), Y(1), '厄瓜多外海', INK, 13, 'middle', False, PAPER) + T(X(260), Y(-9), '祕魯外海', INK, 13, 'middle', False, PAPER) + T(X(134), Y(-27), '澳洲', INK, 13, 'middle')
    d, t, w = g(130.9, -12.4), g(210.4, -17.6), g(121, 23.7)
    s += C(*d, 5.5, PATH, PAPER, 2) + T(d[0] + 9, d[1] + 14, '達爾文', INK, 13.5, 'start', True, PAPER) + C(*t, 5.5, PATH, PAPER, 2) + T(t[0] + 9, t[1] + 5, '大溪地', INK, 13.5, 'start', True, PAPER) + C(*w, 5.5, PATH, PAPER, 2) + T(w[0] + 9, w[1] + 5, '臺灣', INK, 15, 'start', True, PAPER)
    s += L(X(180), Y(40), X(180), Y(20), INK2, 1.2, '2 4') + T(X(182), Y(33), '換日線 180°', INK2, 12, 'start', False, PAPER)
    y = Y(-31); s += A(X(268), y, X(168), y, AXIS, 4, None, 13) + T(X(218), y - 9, '東風：從東邊來，往西邊吹', AXIS, 13.5, 'middle', True, PAPER)
    s += T(14, Y(-37), '西', INK, 16, 'middle', True, PAPER) + T(406, Y(-37), '東', INK, 16, 'middle', True, PAPER)
    return svg(420, round(g.h), s, '太平洋地圖，標出西太平洋、中太平洋、東太平洋三個區域，以及達爾文、大溪地、臺灣的位置，東風由東往西吹')
F['ep_map'] = (f_map, '這一節要比的四個地方。達爾文在澳洲北岸，代表西側。大溪地在換日線以東的南太平洋，離祕魯還很遠，但氣壓的升降和東側同步，所以用它代表東側。')

# ------------------------------------------------------------------ 三種年份的地圖
def f_over():
    s = ''; h = 0; gap = 8
    # 每種年份：28°C 以上的東界、24°C 以下的西界、三地（雲的大小與雨、太陽）、氣壓字母的大小、東風的粗細
    for i, (nm, wp, ct, sub) in enumerate((('正常年', 188, 212, '東風照常'), ('聖嬰年', 214, 252, '東風變弱'), ('反聖嬰年', 172, 186, '東風更強'))):
        g = Geo('pacific', (97, -34, 293, 34), 0, 0, 420, 1.1); X = lambda lon: g(lon, 0)[0]; Y = lambda lat: g(0, lat)[1]; h = g.h; q = g.draw(W2); cl = uid('c')
        warm = [g(*p) for p in ((97, 20), (140, 19), (wp - 18, 13), (wp - 4, 7), (wp, 0), (wp - 4, -8), (wp - 16, -14), (min(150, wp - 34), -17), (97, -16))]
        k1 = 282 - ct; cold = [g(*p) for p in ((284, 1), (ct + .7 * k1, 2.4), (ct + .2 * k1, 2.6), (ct, 0), (ct + .2 * k1, -3.6), (ct + .7 * k1, -8), (278, -22), (292, -31))]
        q += f'<clipPath id="{cl}"><rect width="420" height="{n(h)}"/></clipPath><g clip-path="url(#{cl})">' + area(smooth(warm + [warm[0]]), WARM, .5) + area(smooth(cold) + [g(294, 1)], COLD, .6) + '</g>' + Geo('pacific', (97, -34, 293, 34), 0, 0, 420, 1.1).draw('none')
        w, c, e, eq = X(124), X(194), X(262), Y(0)
        def let(x, t, z, c_): return T(x, eq + z * .36, t, c_, z, 'middle', True, PAPER)
        if i == 0:
            q += ep_cloud(w, eq - 26, 1.05, 4) + let(w, 'L', 24, INK) + sun(e, eq - 31, 9) + let(e, 'H', 24, INK) + A(X(247), eq, X(141), eq, AXIS, 4.5, None, 14)
            lab = (('暖、多雨', '氣壓低'), ('介於兩邊之間', ''), ('冷、少雨', '氣壓高')); tw = '臺灣：平常的樣子'
        elif i == 1:
            q += ep_cloud(w, eq - 26, .7, 1) + let(w, 'L', 15, INK2) + ep_cloud(c, eq - 26, 1.1, 5) + let(c, 'L', 24, INK) + ep_cloud(e, eq - 27, .75, 3) + let(e, 'H', 15, INK2) + A(X(250), eq, X(212), eq, AXIS, 2.2, None, 10) + A(X(138), eq, X(178), eq, AXIS, 2, '5 3', 10)
            lab = (('涼一點、變乾', '氣壓升高'), ('變暖、大雨', '氣壓降低'), ('變暖、變溼', '氣壓降低')); tw = '臺灣：暖冬、春雨多'
        else:
            q += ep_cloud(w, eq - 27, 1.3, 6) + let(w, 'L', 31, INK) + sun(e, eq - 33, 11) + let(e, 'H', 31, INK) + A(X(246), eq, X(143), eq, AXIS, 7.5, None, 19)
            lab = (('更暖、更多雨', '氣壓更低'), ('變冷、更乾', '氣壓升高'), ('更冷、更乾', '氣壓更高')); tw = '臺灣：冬天易偏冷'
        for x, (a, b) in zip((X(128), c, X(258)), lab): q += T(x, Y(-16), a, INK, 13, 'middle', True, PAPER) + (T(x, Y(-23.5), b, INK, 12.5, 'middle', False, PAPER) if b else '')
        t = g(121, 23.7); q += C(*t, 4.5, PATH, PAPER, 1.5) + T(t[0] + 8, t[1] + 4, tw, INK, 12, 'start', False, PAPER) + T(182, 18, nm, PATH, 17, 'start', True, PAPER) + T(182 + 17 * len(nm) + 8, 17.5, sub, AXIS, 13.5, 'start', True, PAPER)
        s += f'<g transform="translate(0 {n(i * (h + gap))})">{q}</g>'
    return svg(420, round(3 * h + 2 * gap), s, '三張太平洋地圖，由上到下是正常年、聖嬰年、反聖嬰年，標出各地的冷暖、晴雨、氣壓高低和風向')
F['ep_over'] = (f_over, '三種年份的赤道太平洋。橘色是 28°C 以上的暖水，藍色是 24°C 以下的冷水。L 是低壓、H 是高壓，字愈大代表愈強。綠色箭頭是低空的風，虛線箭頭是強聖嬰時西側出現的西風。（示意）')

# ------------------------------------------------------------------ 兩種比法
def f_two():
    c = Chart(58, 34, 404, 262, (-.35, 2.62), (1006.4, 1017.4)); x = [c.x(i) for i in (0, 1, 2)]; o = (2, 0, 1)      # 由左到右：反聖嬰、正常、聖嬰
    w, e = [P_W[i] for i in o], [P_E[i] for i in o]; s = c.axes([], [(v, str(v)) for v in range(1008, 1018, 2)], '', '', False, True)
    s += T(58, 20, '海面氣壓（百帕）', INK2, 12.5, 'start') + ''.join(T(x[k], 282, YEARS[i], INK, 14.5, 'middle', True) for k, i in enumerate(o))
    s += P(list(zip(x, map(c.y, e))), COLD, 2.6) + P(list(zip(x, map(c.y, w))), WARM, 2.6)
    s += ''.join(C(x[k], c.y(v[k]), 4.5, col, PAPER, 1.5) + T(x[k] - (6 if k == 2 else 0), c.y(v[k]) + (dy if k < 2 else dz), str(v[k]), INK, 13, 'end' if k == 2 else 'middle', False, PAPER) for v, col, dy, dz in ((e, COLD, -10, 17), (w, WARM, 20, -8)) for k in range(3))
    s += T(x[0] + 20, c.y(e[0]) - 10, '東太平洋', COLD, 14, 'start', True, PAPER) + T(x[0] + 20, c.y(w[0]) + 20, '西太平洋', WARM, 14, 'start', True, PAPER)
    y0, y1, y2 = c.y(1015), c.y(1013), c.y(1011); X = x[2]
    s += L(x[1] + 6, y0, X + 14, y0, COLD, 1.4, '4 4') + A(X + 6, y0 + 1, X + 6, y1 - 6, PATH, 2.6, None, 9) + T(X + 14, y0 - 24, '① 和自己的平常比', PATH, 13.5, 'middle', True, PAPER) + T(X + 14, y0 - 8, '變低了', PATH, 13.5, 'middle', True, PAPER)
    s += L(X + 7, y1, X + 24, y1, AXIS, 1.4) + L(X + 7, y2, X + 24, y2, AXIS, 1.4) + L(X + 20, y1, X + 20, y2, AXIS, 2.6) + T(X + 14, y2 + 24, '② 和西邊比', AXIS, 13.5, 'middle', True, PAPER) + T(X + 14, y2 + 40, '還是比較高', AXIS, 13.5, 'middle', True, PAPER)
    return svg(420, 292, s, '東太平洋與西太平洋在三種年份的氣壓：聖嬰年東太平洋氣壓比自己的平常低，但仍比西太平洋高')
F['ep_two'] = (f_two, '同一個數字，兩種比法。聖嬰年祕魯外海的氣壓比平常低（①），但和同一年的印尼相比，通常還是比較高（②）。數字是約略值。')
