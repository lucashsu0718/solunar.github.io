"""第 9～11 節：潮汐。引潮力用 1/r² 的差算；潮位曲線用分潮疊加，或用中央氣象署潮汐預報的滿、乾潮時刻與潮高連成。"""
from ._base import *
from cmath import exp as cexp

ST = .46                                   # 太陽引潮力÷月球引潮力＝（2.7×10⁷）÷389³≒0.46
M2, S2, N2 = 12.4206, 12.0, 12.6583        # 主要半日分潮的週期（小時）
SYN = 29.53                                # 朔望月（日）
cd = lambda a: cos(R(a))
NM = {0: '朔', 90: '上弦', 180: '望', 270: '下弦'}


def bulge(cx, cy, r, base, k, comps, a0=0, a1=360):
    """被引潮力拉成的水面（誇大）。comps＝[(強度, 天體方向)]，水面高低 ∝ (3cos²φ−1)/2"""
    o = []
    for i in range(121):
        a = a0 + (a1 - a0) * i / 120; q = r + base + k * sum(m * (3 * cd(a - b) ** 2 - 1) / 2 for m, b in comps)
        o.append((cx + q * cd(a), cy - q * sin(R(a))))
    return o


def earth(cx, cy, r, lit=None, name='N'):
    """北極俯視的地球。lit＝太陽方向（度），None 就不分晝夜"""
    s = C(cx, cy, r, LAND, INK, 1.2)
    if lit is not None:
        a, b = R(lit + 90), R(lit - 90)
        s = C(cx, cy, r, 'var(--day)') + f'<path d="M{n(cx + r * cos(a))} {n(cy - r * sin(a))}A{n(r)} {n(r)} 0 0 0 {n(cx + r * cos(b))} {n(cy - r * sin(b))}Z" fill="{NIGHT2}"/>' + C(cx, cy, r, 'none', INK, 1.2)
    return s + ((C(cx, cy, 2, INK) if name else '') + (T(cx, cy + 15, name, INK, 12) if name else ''))


def spin(cx, cy, r, a0=200, a1=330): return PA(arc(cx, cy, r, a0, a1), INK2, 1.5, None, 6)


def link(ex, k=10):
    """把（時間, 潮高）的滿、乾潮用半個餘弦接起來"""
    o = []
    for (t0, h0), (t1, h1) in zip(ex, ex[1:]):
        o += [(t0 + (t1 - t0) * i / k, h0 + (h1 - h0) * (1 - cos(pi * i / k)) / 2) for i in range(k)]
    return o + [ex[-1]]


def lbl(x, y, s, c=INK, sz=13, a='middle', b=False): return T(x, y, s, c, sz, a, b, PAPER)


# ---------------------------------------------------------------- 第 9 節
def f_terms():
    c = Chart(46, 46, 408, 214, (0, 30), (-1.9, 1.9)); f = lambda t: 1.45 * cos(2 * pi * (t - 6) / M2)
    s = c.axes([(v, str(v)) for v in range(0, 31, 6)], [], '時間（小時）', '')
    s += T(40, 34, '潮位', INK, 13) + L(c.l, c.y(0), c.r, c.y(0), RULE, 1.2, '5 4')
    s += P([(c.x(t / 5), c.y(f(t / 5))) for t in range(0, 151)], SEA, 2.8) + lbl(c.x(6 + M2 / 2), c.y(0) + 14, '平均海水面', INK2, 11.5)
    hi, lo = [6, 6 + M2], [6 + M2 / 2, 6 + 1.5 * M2]
    for t in hi: s += C(c.x(t), c.y(1.45), 4.5, PATH) + lbl(c.x(t), c.y(1.45) - 10, '滿潮', PATH, 14, b=True)
    for t in lo: s += C(c.x(t), c.y(-1.45), 4.5, COLD) + lbl(c.x(t), c.y(-1.45) + 20, '乾潮', COLD, 14, b=True)
    s += A(c.x(1.0), c.y(-.35), c.x(3.0), c.y(.9), INK, 1.7) + T(c.x(.35), c.y(1.12), '漲潮', INK, 14, 'start', True)
    s += A(c.x(8.8), c.y(1.25), c.x(10.5), c.y(.25), INK, 1.7) + T(c.x(10.6), c.y(.85), '退潮', INK, 14, 'start', True)
    y = c.y(1.45) - 27; s += L(c.x(6), y - 5, c.x(6), y + 5, INK, 1.4) + L(c.x(6 + M2), y - 5, c.x(6 + M2), y + 5, INK, 1.4) + A(c.x(12), y, c.x(6), y, INK, 1.4) + A(c.x(12), y, c.x(6 + M2), y, INK, 1.4) + T(c.x(6 + M2 / 2), y - 8, '潮汐週期 12 小時 25 分', INK, 13)
    x = c.x(27.3); s += L(c.x(6 + M2), c.y(1.45), x + 6, c.y(1.45), INK2, 1, '3 3') + L(c.x(6 + 1.5 * M2), c.y(-1.45), x + 6, c.y(-1.45), INK2, 1, '3 3')
    s += A(x, c.y(0), x, c.y(1.45), GROUND, 2) + A(x, c.y(0), x, c.y(-1.45), GROUND, 2) + lbl(x + 6, c.y(.62), '潮差', GROUND, 14, 'start', True)
    return svg(420, 258, s, '潮位隨時間變化的曲線，標出滿潮、乾潮、漲潮、退潮、潮差與潮汐週期')
F['td_terms'] = (f_terms, '一條潮位曲線上的所有名詞。點是時刻，箭頭是一段過程。')


def f_force():
    s = T(8, 18, '一、月球拉每個地方的力氣不同', INK, 13.5, 'start', True); cx, cy, r, mx = 148, 92, 58, 384
    s += C(cx, cy, r, W1, INK2, 1.2)
    for x, l, t, c in ((cx - r, 30, '最小', COLD), (cx, 46, '中等', INK), (cx + r, 68, '最大', WARM)):
        s += C(x, cy, 3.5, c) + A(x + 4, cy, x + 4 + l, cy, c, 3, None, 11) + lbl(x + l / 2 + 2, cy - 11, t, c, 13, b=True)
    s += lbl(cx - r - 8, cy + 5, '遠側', INK, 13, 'end') + lbl(cx, cy + 22, '地心', INK, 13) + lbl(cx + r + 14, cy + 24, '近側', INK, 13)
    s += halfball(mx, cy, 13, 180, '#f4f1e0', '#c9c6b4', INK) + T(mx, cy + 33, '月球', INK, 13)
    s += T(8, 182, '二、每處都減去地心那一份，剩下的就是引潮力', INK, 13.5, 'start', True); cy = 276
    s += P(bulge(cx, cy, 58, 14, 15, [(1, 0)]), SEA, 1.6, W2, close=True) + C(cx, cy, 58, LAND, INK, 1.2) + C(cx, cy, 2.2, INK) + T(cx, cy + 17, '北極', INK, 12)
    D = 60.3                                # 月地距離（地球半徑）
    for i in range(12):                     # 每一點的引力（1/r²）減去地心的引力
        a = i * 30; x, y = cd(a), sin(R(a)); dx, dy = D - x, -y; q = dx * dx + dy * dy
        gx, gy = dx / q ** 1.5 - 1 / D ** 2, dy / q ** 1.5; k = 15 * D ** 3; X, Y = cx + 58 * x, cy - 58 * y
        s += A(X, Y, X + k * gx, Y - k * gy, PATH, 2.1, None, 7)
    s += lbl(cx + 106, cy + 5, '滿潮', PATH, 14, 'start', True) + lbl(cx - 106, cy + 5, '滿潮', PATH, 14, 'end', True)
    s += lbl(cx, cy - 74, '乾潮', COLD, 14, b=True) + lbl(cx, cy + 86, '乾潮', COLD, 14, b=True)
    s += halfball(mx, cy, 13, 180, '#f4f1e0', '#c9c6b4', INK) + T(mx, cy + 33, '月球', INK, 13)
    return svg(420, 372, s, '月球對地球近側、地心、遠側的引力大小不同，相減後得到引潮力，使朝月與背月兩側的海面都鼓起')
F['td_force'] = (f_force, '從北極上空往下看。下圖的紅色箭頭是用引力相減算出來的方向與相對大小；水面高低與距離都誇大了，沒有照比例。')


def f_day():
    s = ''; cy = 176
    for i, (dt, t1, t2, c) in enumerate(((0, '第一天', '面對月球：滿潮', PATH), (24, '過 24 小時', '還差 12°，還在漲潮', INK), (24.84, '過 24 小時 50 分', '又面對月球：滿潮', PATH))):
        cx = 72 + 139 * i; a = 90 + dt * 15; m = 90 + dt / 24 * 360 / SYN; q = lambda b, r: (cx + r * cd(b), cy - r * sin(R(b)))
        s += P(bulge(cx, cy, 30, 9, 9, [(1, m)]), SEA, 1.4, W2, close=True) + C(cx, cy, 30, LAND, INK, 1.2) + C(cx, cy, 2, INK)
        s += L(cx, cy, *q(m, 116), INK2, 1.1, '3 4')
        if i: s += L(cx, cy, *q(90, 116), RULE, 1.4) + C(*q(90, 116), 10, 'none', INK2, 1.1, '2 3') + spin(cx, cy, 19, -60, 200)
        s += C(*q(m, 116), 10, '#f4f1e0', INK, 1.1) + person(*q(a, 30), a, PATH, 1.15)
        s += T(cx, 20, t1, INK, 14, b=True) + T(cx, 240, t2, c, 13, b=c == PATH)
    s += PA(arc(72 + 139, cy, 86, 90, 101.5), PATH, 2, None, 6) + lbl(72 + 139 - 24, cy - 78, '12°', PATH, 13.5, 'end', True)
    s += T(72 + 14, 66, '月球', INK, 12.5, 'start')
    return svg(420, 250, s, '地球自轉一圈後月球已往前走約十二度，要再轉約五十分鐘才又面對月球')
F['td_day'] = (f_day, '從北極上空往下看，地球逆時針自轉，月球也逆時針公轉。轉完一圈時，月球已經走開 12° 了。')


def f_107q():
    """107 學測：某地 1～15 日的潮位（M2＋S2，大潮約在 10 日）"""
    c = Chart(58, 34, 408, 150, (0, 15), (-3, 3)); f = lambda d: 1.72 * cos(2 * pi * (d * 24 - 220) / M2) + .72 * cos(2 * pi * (d * 24 - 220) / S2)
    s = c.axes([], [(-2.5, '−2.5'), (0, '0.0'), (2.5, '2.5')], '', '水位（公尺）') + L(c.l, c.y(0), c.r, c.y(0), RULE, 1.2)
    s += P([(c.x(i / 40), c.y(f(i / 40))) for i in range(601)], SEA, 1.5) + ''.join(T(c.x(d - .5), 27, d, INK2, 12) + L(c.x(d), 14, c.x(d), 34, RULE, 1) for d in range(1, 16)) + T(52, 27, '日期', INK, 12.5, 'end')
    return svg(420, 164, s, '某海岸一日到十五日的潮位變化，每天兩次漲退，潮差先變小再變大')
F['td_107q'] = (f_107q, '')


BLUE_EX = [(3.5, 180), (9.4, -100), (15.5, 135), (21.9, -200), (29.0, 178), (35.0, -110), (41.0, 140), (47.3, -205), (54.2, 200), (60.3, -150), (66.4, 165)]
def f_blueq():
    c = Chart(56, 24, 408, 178, (0, 72), (-250, 250))
    s = c.axes([(h, '0 時' if h % 24 == 0 else '12 時') for h in range(0, 73, 12)], [(v, str(v).replace('-', '−')) for v in range(-200, 201, 100)], '', '相對潮高（公分）', grid=True)
    s += L(c.l, c.y(0), c.r, c.y(0), INK2, 1.2) + P([(c.x(t), c.y(h)) for t, h in link(BLUE_EX)], SEA, 2.4) + ''.join(C(c.x(t), c.y(h), 3, SEA) for t, h in BLUE_EX)
    s += ''.join(T(c.x(12 + 24 * i), 214, f'5 月 {i + 1} 日', INK, 13) + L(c.x(24 * i), 178, c.x(24 * i), 214, RULE, 1) for i in range(3))
    return svg(420, 222, s, '馬祖北竿五月一日到三日的潮位曲線')
F['td_blueq'] = (f_blueq, '')


def f_grid():
    c = Chart(56, 16, 408, 226, (12, 25), (-2, 2)); s = ''
    for i in range(27): X = c.x(12 + i / 2); s += L(X, c.t, X, c.b, RULE, .6 if i % 2 else 1)
    s += c.axes([(h, str(h % 24)) for h in range(12, 26)], [(v / 2, f1(v / 2)) for v in range(-4, 5)], '時刻（時）', '相對潮位（公尺）', grid=True) + L(c.l, c.y(0), c.r, c.y(0), INK2, 1.4)
    return svg(420, 268, s, '空白的潮位作圖格線，橫軸是十二時到隔天一時，縱軸是負二到二公尺')
def f1(v): return ('−' if v < 0 else '') + f'{abs(v):.1f}'
F['td_gridq'] = (f_grid, '')


# ---------------------------------------------------------------- 第 10 節
def f_spring():
    s = ''
    for i, (m, t, c, note) in enumerate(((0, '朔（初一）', PATH, '大潮'), (180, '望（十五）', PATH, '大潮'), (90, '上弦（初七、初八）', COLD, '小潮'), (270, '下弦（廿二、廿三）', COLD, '小潮'))):
        x0, y0 = 210 * (i % 2), 152 * (i // 2); cx, cy, r = x0 + 88, y0 + (86 if i < 2 else 112), 24
        if i % 2: s += L(x0, y0 + 14, x0, y0 + (140 if i < 2 else 172), RULE, 1)
        if i == 2: s += L(8, y0 + 1, 412, y0 + 1, RULE, 1)
        s += P(bulge(cx, cy, r, 13, 7.5, [(1, m), (ST, 0)]), SEA, 1.4, W2, close=True)
        s += P(bulge(cx, cy, r, 13, 7.5, [(1, m)]), INK, 1.3, d='4 3', close=True) + P(bulge(cx, cy, r, 13, 7.5, [(ST, 0)]), SUN, 1.8, d='1.5 3', close=True) + earth(cx, cy, r, 0, '')
        mx, my = cx + 64 * cd(m), cy - 64 * sin(R(m)); s += halfball(mx, my, 9, 0, '#f4f1e0', '#3a4470', INK)
        s += lbl(mx + (0 if m in (0, 180) else 14), my + (24 if m in (0, 180) else 5), '月', INK, 12.5, 'middle' if m in (0, 180) else 'start')
        for k in (-1, 0, 1): s += A(x0 + 204, cy + 16 * k, x0 + 176, cy + 16 * k, SUN, 2, None, 7)
        s += T(x0 + 190, cy - 26, '陽光', INK, 12) + T(x0 + 8, y0 + 24, t, INK, 13.5, 'start', True) + T(x0 + 202, y0 + 24, note, c, 14.5, 'end', True)
    return svg(420, 346, s, '北極俯視，太陽在右。朔、望時日月引起的水面突起在同一方向，上弦、下弦時互相垂直')
F['td_spring'] = (f_spring, '從北極上空往下看，太陽在右邊。長虛線是只有月球時的水面，黃色點線是只有太陽時的水面，藍色是兩者相加。水面高低誇大了。')


def f_sum():
    s = ''; x = lambda d: 58 + d * 350 / 30; rows = ((76, 1, 0, '只有月球', INK), (142, 0, ST, '只有太陽', SUN), (232, 1, ST, '兩者相加', SEA))
    for y, a, b, t, c in rows:
        k = 23; s += L(x(0), y, x(30), y, RULE, 1.1)
        s += P([(x(i / 48), y - k * (a * cos(2 * pi * i / 2 / M2) + b * cos(2 * pi * i / 2 / S2))) for i in range(1441)], c, 1.35)
        s += T(50, y - 3, t[:2], INK, 13, 'end') + T(50, y + 13, t[2:], INK, 13, 'end')
    for e in (0, 90, 180, 270, 360):
        d = e / 360 * SYN; X = x(d); s += moon(X, 24, 9, e, edge=INK2) + T(X, 48, NM[e % 360], INK, 13)
        s += L(X, 186, X, 278, RULE, 1, '3 3') + lbl(min(X, 398), 292, '大潮' if e % 180 == 0 else '小潮', PATH if e % 180 == 0 else COLD, 14, b=True)
    s += ''.join(T(x(d), 312, d + 1, INK2, 12) for d in (0, 7, 14, 22, 29)) + T(50, 312, '農曆', INK2, 12, 'end')
    return svg(420, 320, s, '月球引起的潮與太陽引起的潮相加，朔望時加強、弦月時抵銷')
F['td_sum'] = (f_sum, '用月球引起的潮（每 12 時 25 分一次）加上太陽引起的潮（每 12 時一次）算出來的一個月。兩者步調差一點點，每半個月對齊一次。')


# 中央氣象署潮汐預報，臺中市清水，2026-12-24～2027-01-23（公分，相對臺灣高程系統）
QING = '''04:32 -297 11:02 244 17:02 -164 22:54 246|05:20 -305 11:51 245 17:49 -168 23:42 249|06:07 -302 12:37 239 18:35 -170|00:30 245 06:53 -287 13:21 230 19:22 -171|01:18 233 07:40 -263 14:06 220 20:10 -171|02:09 215 08:28 -232 14:53 208 21:02 -168|03:05 192 09:22 -198 15:44 195 22:00 -165|04:08 167 10:21 -162 16:40 180 23:04 -162|05:23 160 11:30 -135 17:43 179|00:15 -169 06:39 151 12:41 -113 18:47 168|01:21 -176 07:53 153 13:50 -104 19:51 164|02:23 -187 08:56 164 14:52 -107 20:46 167|03:16 -202 09:49 176 15:44 -115 21:33 176|04:00 -216 10:31 186 16:26 -125 22:14 186|04:38 -229 11:07 195 17:01 -136 22:49 198|05:10 -239 11:38 203 17:33 -146 23:22 209|05:41 -247 12:07 210 18:03 -156 23:54 217|06:12 -250 12:34 215 18:34 -164|00:26 222 06:42 -248 13:04 219 19:05 -172|01:00 222 07:15 -241 13:34 220 19:38 -177|01:36 217 07:49 -227 14:07 219 20:15 -181|02:16 207 08:27 -208 14:44 213 20:57 -181|03:02 190 09:12 -182 15:28 202 21:48 -179|03:56 171 10:05 -152 16:21 187 22:48 -177|05:04 153 11:11 -123 17:23 172|00:00 -181 06:25 145 12:30 -103 18:36 165|01:16 -196 07:49 155 13:52 -101 19:51 173|02:28 -224 09:04 179 15:04 -116 20:59 193|03:30 -255 10:05 206 16:05 -138 21:57 219|04:25 -283 10:57 229 16:56 -162 22:49 243|05:12 -301 11:42 245 17:40 -184 23:36 260'''
def ex(txt, day0=0):
    o = []
    for d, line in enumerate(txt.split('|')):
        q = line.split()
        for t, h in zip(q[::2], q[1::2]): a, b = t.split(':'); o.append(((d + day0) * 24 + int(a) + int(b) / 60, int(h) / 100))
    return o


def f_month():
    c = Chart(46, 64, 408, 214, (0, 31), (-3.3, 3.3)); E = ex(QING)
    s = c.axes([], [(v, f'{v}'.replace('-', '−')) for v in (-3, -2, -1, 0, 1, 2, 3)], '', '') + L(c.l, c.y(0), c.r, c.y(0), RULE, 1.2) + T(42, 54, '公尺', INK, 12.5, 'end')
    s += P([(c.x(t / 24), c.y(h)) for t, h in link(E, 8)], SEA, 1.4)
    for d, e in ((9.47 / 24, 180), (7 + 2.99 / 24, 270), (15 + 4.4 / 24, 0), (23 + 4.57 / 24, 90), (29 + 20.3 / 24, 180)):
        s += moon(max(c.x(d), 56), 20, 9, e, edge=INK2) + T(max(c.x(d), 56), 44, NM[e], INK, 13) + (L(c.x(d), 50, c.x(d), 214, RULE, 1.1, '3 3'))
    s += ''.join(T(c.x(d + .5), 232, t, INK2, 12) for d, t in ((0, '十六'), (7, '廿三'), (15, '初一'), (23, '初九'), (30, '十六'))) + T(4, 232, '農曆', INK2, 12, 'start')
    s += L(c.x(1), 244, c.x(3), 244, PATH, 3) + T(c.x(1), 262, '大潮 5.5 公尺', PATH, 13, 'start', True) + L(c.x(9.3), 244, c.x(11), 244, COLD, 3) + T(c.x(9.3), 262, '小潮 2.6 公尺', COLD, 13, 'start', True)
    return svg(420, 272, s, '臺中清水一個月的潮位，朔望後一兩天潮差最大，弦月後兩三天潮差最小')
F['td_month'] = (f_month, '臺中市清水 2026 年 12 月 24 日到 2027 年 1 月 23 日的潮位，用中央氣象署潮汐預報的滿、乾潮畫成。')


def f_114a():
    s = ''; cx, cy, r = 270, 116, 66
    for k in (-1.5, -.5, .5, 1.5): s += A(28, cy + 30 * k, 140, cy + 30 * k, SUN, 2.2)
    s += lbl(84, cy + 5, '太陽光照射方向', INK, 13) + C(cx, cy, r, W1, INK, 1.6) + C(cx, cy, 3, PATH) + T(cx, cy - 9, '地球', INK, 13) + T(cx, cy + 20, 'N', INK, 13)
    for a, t in ((90, '甲'), (225, '乙'), (15, '丙')): x, y = cx + r * cd(a), cy - r * sin(R(a)); s += C(x, y, 4.5, INK) + T(cx + (r + 19) * cd(a), cy - (r + 19) * sin(R(a)) + 5, t, INK, 15, b=True)
    return svg(420, 206, s + spin(cx, cy, 40, 290, 420), '從北極上空俯視的地球，太陽光由左向右照，甲在正上方、乙在左下方、丙在右側略偏上')
F['td_114aq'] = (f_114a, '')


def f_114b():
    s = area([(250, 190), (346, 22), (412, 22), (412, 206), (240.8, 206)], SAND) + P([(240.8, 206), (346, 22), (412, 22)], INK, 1.8) + T(368, 120, '陸地', INK, 14)
    X = lambda y: 346 - (y - 22) * 105.2 / 184
    for y, t in ((66, '月平均滿潮水位線'), (158, '月平均乾潮水位線')): s += L(140, y, X(y), y, INK2, 1.8) + T(132, y + 5, t, INK, 13, 'end')
    return svg(420, 214, s, '甲處海岸的剖面，標出月平均滿潮水位線與月平均乾潮水位線')
F['td_114bq'] = (f_114b, '')


def f_moonq():
    s = f'<rect x="110" y="6" width="200" height="132" rx="6" fill="{NIGHT}"/>' + moon(210, 72, 36, 90) + T(122, 72, '東', '#dfe5ff', 14, 'start') + T(298, 72, '西', '#dfe5ff', 14, 'end') + T(210, 158, '面向南方', INK, 13)
    return svg(420, 166, s, '傍晚面向南方看到的月亮，右半邊亮、左半邊暗')
F['td_moonq'] = (f_moonq, '')


def f_pos():
    s = ''
    for i, m in enumerate((45, 135, 90, 180)):
        x0, y0 = 210 * (i % 2), 146 * (i // 2); cx, cy = x0 + 98, y0 + 100
        for k in (-1, 0, 1): s += A(x0 + 196, cy + 18 * k, x0 + 160, cy + 18 * k, SUN, 2, None, 7)
        s += T(x0 + 6, y0 + 22, f'({"ABCD"[i]})', INK, 15, 'start', True) + C(cx, cy, 24, W1, INK, 1.4) + T(cx, cy + 5, '地球', INK, 13)
        s += C(cx + 66 * cd(m), cy - 66 * sin(R(m)), 13, '#f4f1e0', INK, 1.2) + T(cx + 66 * cd(m), cy - 66 * sin(R(m)) + 4.5, '月', '#1b2225', 13)
    s += T(178, 66, '陽光', INK, 12)
    return svg(420, 280, s, '四種日地月相對位置，北極俯視，陽光從右邊照來')
F['td_posq'] = (f_pos, '')


def f_q4():
    cx, cy = 150, 104; s = sun(376, cy, 18) + T(376, cy + 44, '太陽', INK, 13) + C(cx, cy, 76, 'none', INK2, 1.1, '4 4') + earth(cx, cy, 26, None, '') + T(cx - 4, cy + 5, '地球', INK, 13)
    s += halfball(cx, cy + 76, 11, 0, '#f4f1e0', '#3a4470', INK) + T(cx + 18, cy + 81, '月球', INK, 13, 'start') + C(cx + 26, cy, 4.5, PATH) + T(cx + 36, cy + 5, '甲', INK, 15, 'start', True) + PA(arc(cx, cy, 76, 25, 50), INK2, 1.5, None, 7)
    return svg(420, 204, s, '北極俯視，太陽在右方，月球在地球下方，甲在地球上面對太陽的位置')
F['td_q4'] = (f_q4, '')


def f_31q():
    """31 天的潮位：M2＋S2＋N2，兩次大潮不一樣大。大潮約在第 8、23 天，小潮約在第 16、30 天"""
    c = Chart(46, 46, 408, 200, (0, 31), (-3.3, 3.3)); t0 = 7.9 * 24
    f = lambda d: 1.75 * cos(2 * pi * (d * 24 - t0) / M2) + .6 * cos(2 * pi * (d * 24 - t0) / S2) + .3 * cos(2 * pi * (d * 24 - t0 - 360.2) / N2)
    s = c.axes([], [(v, f'{v}'.replace('-', '−')) for v in (-3, -2, -1, 0, 1, 2, 3)], '', '')
    s += ''.join(L(c.x(d), c.t, c.x(d), c.b, RULE, .8) for d in range(1, 32)) + L(c.l, c.b, c.r, c.b, INK, 1.4) + L(c.l, c.y(0), c.r, c.y(0), INK2, 1.1) + T(42, 34, '水位（公尺）', INK, 12.5, 'start')
    s += P([(c.x(i / 40), c.y(f(i / 40))) for i in range(1241)], SEA, 1.4) + T((c.l + c.r) / 2, 256, '日期（每一小格是一天）', INK, 13)
    env = lambda d: abs(1.75 + .6 * cexp(2j * pi * (d * 24 - t0) * (1 / S2 - 1 / M2)) + .3 * cexp(2j * pi * ((d * 24 - t0) * (1 / N2 - 1 / M2) - 360.2 / N2)))
    best = lambda lo, hi, pick: pick((lo + i / 20 for i in range(int((hi - lo) * 20))), key=env)
    for a, b, y, t in ((best(2, 14, max), best(17, 28, max), 34, '甲'), (best(12, 19, min), best(27, 31, min), 222, '乙')):
        s += L(c.x(a), y - 6, c.x(a), y + 6, PATH, 1.8) + L(c.x(b), y - 6, c.x(b), y + 6, PATH, 1.8) + A(c.x((a + b) / 2), y, c.x(a), y, PATH, 1.8) + A(c.x((a + b) / 2), y, c.x(b), y, PATH, 1.8) + T(c.x((a + b) / 2), y - 7, t, PATH, 15, b=True)
    return svg(420, 266, s, '某港口三十一天的潮位預報，甲是兩次潮差最大之間，乙是兩次潮差最小之間')
F['td_31q'] = (f_31q, '')


# ---------------------------------------------------------------- 第 11 節
def f_beach():
    s = ''
    for i, (dx, t) in enumerate(((200, '緩坡沙灘：潮間帶寬'), (56, '陡坡海岸：潮間帶窄'))):
        y0 = i * 158; hi, lo = y0 + 56, y0 + 104; x1 = 330 if i == 0 else 250; x0 = x1 - dx; k = dx / 48   # 坡面：每降 1 走 k
        g = lambda y: x1 - (y - hi) * k; yb = min(y0 + 138, hi + (x1 - 12) / k)
        s += area([(12, hi), (x1, hi), (g(yb), yb), (12, yb)], W1) + area([(12, lo), (x0, lo), (g(yb), yb), (12, yb)], W3)
        ye = y0 + 38; s += area([(g(yb), yb), (g(ye), ye), (408, ye), (408, yb)], SAND) + P([(g(yb), yb), (g(ye), ye), (408, ye)], INK, 1.6)
        s += L(12, hi, x1, hi, PATH, 1.8) + L(12, lo, x0, lo, COLD, 1.8) + P([(x0, lo), (x1, hi)], PATH, 5)
        s += T(8, y0 + 20, t, INK, 14, 'start', True) + T(18, hi - 7, '滿潮水位', PATH, 13, 'start') + T(18, lo - 6, '乾潮水位', INK, 13, 'start')
        ax = 128 if i else 100; s += A(ax, (hi + lo) / 2, ax, hi, GROUND, 1.8, None, 7) + A(ax, (hi + lo) / 2, ax, lo, GROUND, 1.8, None, 7) + T(ax + 8, (hi + lo) / 2 + 5, '潮差', INK, 13, 'start')
        s += (T(268, 92, '潮間帶', INK, 14, 'start', True) if not i else T(238, y0 + 96, '潮間帶', INK, 14, 'start', True))
    return svg(420, 302, s, '潮差相同時，坡度平緩的沙灘潮間帶寬，坡度陡的海岸潮間帶窄')
F['td_beach'] = (f_beach, '兩個海岸的潮差一樣大，紅色粗線是會輪流淹水、露出的潮間帶。')


def f_bay():
    s = T(104, 20, '從上往下看', INK, 13.5, b=True) + T(316, 20, '從旁邊看', INK, 13.5, b=True) + L(210, 8, 210, 196, RULE, 1)
    s += f'<rect x="6" y="32" width="196" height="156" fill="{W1}"/>'
    coast = smooth([(6, 92), (26, 112), (44, 150), (58, 166), (72, 150), (88, 110), (112, 92), (132, 100), (146, 118), (160, 100), (180, 90), (202, 88)]); coast = smooth([(6, 100), (24, 98), (40, 118), (52, 158), (64, 170), (76, 158), (88, 118), (104, 100), (124, 96), (138, 82), (148, 66), (158, 82), (172, 98), (202, 104)])
    s += area([(6, 188)] + coast + [(202, 188)], LAND) + P(coast, INK, 1.6)
    s += A(34, 46, 52, 92, SEA, 2.4) + A(64, 44, 64, 112, SEA, 2.4) + A(94, 46, 76, 92, SEA, 2.4) + A(146, 40, 118, 78, SEA, 2.4) + A(152, 40, 182, 80, SEA, 2.4)
    s += T(64, 186, '灣岸：水擠在一起', INK, 12) + T(150, 128, '岬角', INK, 12) + T(150, 144, '水往兩邊散', INK, 12)
    x0, x1 = 218, 414; bed = [(x0, 178), (270, 176), (300, 128), (330, 112), (372, 104), (x1, 36)]; top = smooth([(x0, 76), (270, 74), (330, 64), (404, 52)])
    s += area([(x0, 188), (x0, 76)] + top + bed[::-1], W2) + area([(x0, 188)] + bed + [(x1, 188)], SAND) + P(bed, INK, 1.6) + P(top, SEA, 2.4)
    s += A(230, 100, 286, 100, SEA, 2.4) + T(242, 150, '深', INK, 14) + T(350, 90, '淺', INK, 14) + T(354, 138, '水變淺，', INK, 12.5) + T(354, 155, '水面堆得更高', INK, 12.5)
    return svg(420, 196, s, '海灣把潮水擠在一起、岬角讓潮水散開；海底變淺時潮水堆高')
F['td_bay'] = (f_bay, '灣岸和淺海讓潮差變大，岬角和深海讓潮差變小（示意）。')


# 課本圖 4-20 讀出的約略潮差（公尺）與港口位置
PORT = [('淡水港', 121.42, 25.18, 2.0, 'W'), ('南寮港', 120.92, 24.85, 3.3, 'W'), ('臺中港', 120.50, 24.28, 4.0, 'W'), ('鹿港', 120.40, 24.03, 3.2, 'W'), ('布袋港', 120.13, 23.38, 1.5, 'W'), ('安平港', 120.15, 22.98, 1.2, 'W'), ('高雄港', 120.27, 22.60, .9, 'W'),
        ('基隆港', 121.75, 25.15, 1.0, 'E'), ('蘇澳港', 121.87, 24.59, 1.4, 'E'), ('花蓮港', 121.63, 23.98, 1.7, 'E'), ('富岡港', 121.20, 22.79, .9, 'E')]
def taiwan(q):
    g = Geo('taiwan', (117.75, 21.7, 123.75, 25.72), 0, 0, 420); s = g.draw(); X0, X1 = 132, 330; k = 28; H = g.h
    s += f'<rect x="0" y="0" width="{X0 + 6}" height="{n(H)}" fill="{PAPER}" opacity=".82"/><rect x="{X1 - 6}" y="0" width="{420 - X1 + 6}" height="{n(H)}" fill="{PAPER}" opacity=".82"/>'
    yb = H - 30
    for v in range(5):
        s += L(X0 - k * v, 22, X0 - k * v, yb, INK if v == 0 else RULE, 1.4 if v == 0 else 1) + T(X0 - k * v, yb + 13, v, INK2, 12)
        if v < 3: s += L(X1 + k * v, 22, X1 + k * v, yb, INK if v == 0 else RULE, 1.4 if v == 0 else 1) + T(X1 + k * v, yb + 13, v, INK2, 12)
    s += T(X0 - 2 * k, H, '潮差（公尺）', INK, 12.5) + T(X1 + k + 8, H, '潮差（公尺）', INK, 12.5)
    W, E = [], []
    for nm, lo, la, v, side in PORT:
        x, y = g(lo, la); w = side == 'W'; X = X0 if w else X1; e = X - k * v if w else X + k * v; (W if w else E).append((e, y))
        s += L(x, y, X, y, INK2, 1, '2 3') + L(X, y, e, y, WARM if v >= 3 and not q else SEA, 9) + C(x, y, 3.4, PATH, PAPER, 1)
        dy = {'鹿港': 13, '布袋港': -4, '淡水港': -6, '基隆港': -6}.get(nm, 5); flip = nm in ('淡水港', '基隆港'); s += lbl(x + (7 if w != flip else -7) * (.6 if flip else 1), y + dy, nm, INK, 12.5, 'start' if w != flip else 'end')
    if not q:
        N = lambda *p: PA(smooth([g(*u) for u in p]), PATH, 3.2, None, 11)
        s += N((122.25, 25.62), (121.3, 25.58), (120.5, 25.25), (119.98, 24.7)) + N((119.95, 21.9), (119.82, 22.5), (119.8, 23.1), (119.97, 23.65))
        s += lbl(X0 - 2 * k, 14, '西岸：淺，潮差大', INK, 12.5, b=True) + lbl(X1 + 44, 14, '東岸：深', INK, 12.5, b=True) + lbl(*g(121.78, 22.5), '漲潮時海水', PATH, 12.5) + lbl(*g(121.78, 22.29), '由兩端流入', PATH, 12.5)
    return svg(420, round(H) + 6, s, '臺灣各港口的潮差：西岸中段的臺中港最大，往南北兩端變小，東岸各港都小於二公尺')
F['td_taiwan'] = (lambda: taiwan(False), '臺灣沿海的潮差（依課本圖 4-20 讀出的約略值）。橫條愈長，潮差愈大。')
F['td_118q'] = (lambda: taiwan(True), '')


def f_103q():
    s = ''
    for i, (nm, dx) in enumerate((('甲', 150), ('乙', 96), ('丙', 52), ('丁', 0))):
        x0, y0 = 210 * (i % 2), 116 * (i // 2); hi, lo, bot = y0 + 44, y0 + 76, y0 + 94; xh = x0 + (164 if dx else 120); k = dx / 32; top = max(y0 + 30, hi - (x0 + 196 - xh) / k) if dx else y0 + 30; f = lambda y: xh - (y - hi) * k
        b = min(bot, hi + (xh - x0 - 8) / k) if dx else bot
        s += area([(f(b), b), (f(top), top), (x0 + 202, top), (x0 + 202, b)], SAND) + P([(f(b), b), (f(top), top), (x0 + 202, top)], INK, 1.6)
        s += L(x0 + 8, hi, xh, hi, PATH, 1.4, '5 3') + L(x0 + 8, lo, f(lo), lo, COLD, 1.4, '5 3') + L(x0 + 8, (hi + lo) / 2, f((hi + lo) / 2), (hi + lo) / 2, INK, 1.4)
        s += T(x0 + 186, y0 + 74, nm, INK, 16, b=True)
        if not i: s += T(x0 + 10, hi - 5, '滿潮', PATH, 12, 'start') + T(x0 + 10, (hi + lo) / 2 - 3, '平均水面', INK, 11.5, 'start')
        if i == 2: s += T(x0 + 10, hi - 5, '滿潮', PATH, 12, 'start') + T(x0 + 10, lo + 14, '乾潮', COLD, 12, 'start')
    return svg(420, 216, s, '甲、乙、丙、丁四種海岸剖面，坡度依序由緩到陡，丁是垂直岸壁')
F['td_103q'] = (f_103q, '')


def f_104q():
    s = T(8, 20, '(a) 碼頭：在竿上標記水位', INK, 13.5, 'start', True) + f'<rect x="8" y="112" width="250" height="34" fill="{W2}"/>' + L(8, 112, 258, 112, SEA, 2)
    st = [(150, 44)]
    for i in range(6): x, y = st[-1]; st += [(x + 16, y), (x + 16, y + 15)]
    s += area([(258, 146)] + [(412, 146), (412, 44), (150, 44)][:0] + [(412, 146), (412, 44)] + st[::1] + [(246, 146)], SAND) + P(st + [(246, 146)], INK, 1.6) + L(150, 44, 412, 44, INK, 1.6)
    s += L(136, 40, 136, 116, PATH, 3) + f'<rect x="126" y="107" width="20" height="10" rx="2" fill="{PAPER}" stroke="{INK}" stroke-width="1.4"/>' + T(126, 56, '長竿', INK, 13, 'end') + T(118, 104, '保麗龍塊', INK, 13, 'end') + T(300, 100, '參考階梯', INK, 13)
    s += L(136, 74, 182, 74, INK2, 1, '3 3')
    y = 158; s += T(8, y + 20, '(b) 沙灘：量水線到固定高點的距離', INK, 13.5, 'start', True) + area([(8, y + 74), (190, y + 74), (100, y + 96), (8, y + 96)], W2) + area([(8, y + 118.5), (412, y + 19.8), (412, y + 118.5)], SAND) + P([(8, y + 118.5), (412, y + 19.8)], INK, 1.6)
    s += area([(8, y + 74), (190, y + 74), (8, y + 118.5)], W2) + L(8, y + 74, 190, y + 74, SEA, 2) + L(360, y + 32.5, 360, y + 6, INK, 2.4) + T(352, y + 20, '固定高點', INK, 13, 'end') + T(182, y + 66, '水線', INK, 13, 'end')
    s += A(270, y + 47, 194, y + 65.6, PATH, 2) + A(270, y + 47, 356, y + 26, PATH, 2) + T(290, y + 66, '皮尺量到的距離', PATH, 13, 'start')
    return svg(420, 284, s, '碼頭用浮起的長竿記錄水位高低，沙灘用皮尺量水線到固定高點的距離')
F['td_104q'] = (f_104q, '')


TC = [(0, -1.3), (.7, -1.36), (6.9, 2.2), (13.2, -1.75), (19.6, 1.88), (25.6, -1.2)]; HL = [(-4, -.5), (2, .65), (8.8, -.28), (14.9, .42), (20.6, -.1), (27, .7)]
def f_119q():
    s = ''
    for i, (nm, e) in enumerate((('臺中港', TC), ('花蓮港', HL))):
        c = Chart(48, 30 + 156 * i, 400, 134 + 156 * i, (0, 24), (-3, 3)); s += c.axes([(h, str(h)) for h in range(0, 25, 3)], [(v, f'{v}'.replace('-', '−')) for v in (-2, 0, 2)], '', '', grid=True) + L(c.l, c.y(0), c.r, c.y(0), INK2, 1.2)
        s += P([(c.x(t), c.y(h)) for t, h in link(e, 24) if 0 <= t <= 24], SEA, 2.5) + T(48, 20 + 156 * i, nm + '　潮位（公尺）', INK, 13.5, 'start', True)
    return svg(420, 334, s + T(224, 327, '時刻（時）', INK, 13), '臺中港與花蓮港同一天的潮位。臺中港約七時與二十時滿潮，花蓮港約二時與十五時滿潮，臺中港起伏大得多')
F['td_119q'] = (f_119q, '')


# 中央氣象署潮汐預報 2027-01-21～23：連江南竿、臺中清水、新北八里、花蓮花蓮（公分）
D3 = {'馬祖': '02:56 -324 09:25 229 15:32 -191 21:15 201|03:51 -359 10:15 259 16:23 -220 22:05 230|04:40 -382 10:59 278 17:09 -245 22:52 252',
      '臺中清水': '03:30 -255 10:05 206 16:05 -138 21:57 219|04:25 -283 10:57 229 16:56 -162 22:49 243|05:12 -301 11:42 245 17:40 -184 23:36 260',
      '新北八里': '03:18 -178 10:01 141 16:07 -78 21:45 117|04:13 -194 10:51 155 16:57 -91 22:37 133|05:03 -203 11:35 162 17:42 -105 23:24 145',
      '花蓮': '06:03 49 11:02 -11 17:08 90|00:06 -95 06:43 56 11:51 -22 18:00 99|00:49 -99 07:21 62 12:36 -32 18:48 103'}
PRE = {'馬祖': ((-3.72, 1.71), -3.9), '臺中清水': ((-3.02, 1.93), -3.1), '新北八里': ((-3.2, 1.02), -2.05), '花蓮': ((-.68, -.84), -1.)}   # 前一次潮位；最後一段往後接到下一次乾潮
def f_112q():
    s = ''
    for i, (nm, d) in enumerate(D3.items()):
        c = Chart(66, 14 + 88 * i, 408, 94 + 88 * i, (0, 72), (-4, 4)); s += ''.join(L(c.x(h), c.t, c.x(h), c.b, INK2 if h % 24 == 0 else RULE, 1) for h in range(0, 73, 6))
        s += L(c.l, c.y(0), c.r, c.y(0), INK2, 1) + ''.join(T(60, c.y(v) + 4, f'{v}'.replace('-', '−'), INK2, 12, 'end') for v in (-2, 0, 2))
        e = [PRE[nm][0]] + ex(d) + [(ex(d)[-1][0] + 6.4, PRE[nm][1])]
        s += P([(c.x(t), c.y(h)) for t, h in link(e, 16) if 0 <= t <= 72], SEA, 2.2) + f'<text transform="translate(18 {n(c.y(0))}) rotate(-90)" fill="{INK}" font-size="14" font-weight="700" text-anchor="middle">{nm}</text>'
    s += ''.join(T(66 + 342 * (12 + 24 * i) / 72, 384, f'第 {i + 1} 天', INK, 13) for i in range(3)) + T(40, 384, '公尺', INK2, 12)
    return svg(420, 392, s, '馬祖、臺中清水、新北八里、花蓮三天的潮位曲線，起伏由大到小依序是馬祖、臺中清水、新北八里、花蓮')
F['td_112q'] = (f_112q, '')
