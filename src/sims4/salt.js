/* 第 1、2 節：鹽度 */

/* 兩種水混合。鹽和水的總量都守恆，所以 S＝x·S海＋(1−x)·S河，x 是海水占的重量比例。
   每一個紅點代表 1 公克鹽（四捨五入到整數；河水的點數用總數減海水的點數，混合前後才會一樣多）。 */
SIM.saltmix = function (el, o) {
  let x = o.x ?? 50, hi = o.hi ?? 33, lo = o.lo ?? 3; const { st, rd, ct } = shell(el);
  const gcd = (a, b) => b ? gcd(b, a % b) : a, num = v => (Math.round(v * 100) / 100).toString();
  /* k 個點撒在長方形裡，位置固定、不成格子 */
  const dots = (X, Y, w, h, k, seed) => { let s = '', q = seed; const rn = () => (q = (q * 16807) % 2147483647) / 2147483647; if (!k || w < 3) return ''; const c = Math.max(1, Math.round(Math.sqrt(k * w / h))), m = Math.ceil(k / c); for (let i = 0; i < k; i++) s += G.C(X + w * (i % c + .5 + (rn() - .5) * .55) / c, Y + h * (Math.floor(i / c) + .5 + (rn() - .5) * .55) / m, 2, V('path')); return s };
  function draw() {
    const f = x / 100, S0 = hi * f + lo * (1 - f), a = 1000 * f, b = 1000 - a, sa = a * hi / 1000, sb = b * lo / 1000, x0 = 20, W = 380, sp = x0 + W * f; let s = '';
    s += G.T(x0, 18, `海水 ${a} 公克`, V('sea'), 14, 'start', 1) + G.T(x0, 36, `含鹽 ${num(sa)} 公克`, V('ink'), 13, 'start') + G.T(x0 + W, 18, `河水 ${b} 公克`, V('ink'), 14, 'end', 1) + G.T(x0 + W, 36, `含鹽 ${num(sb)} 公克`, V('ink'), 13, 'end');
    s += `<rect x="${x0}" y="46" width="${W}" height="52" fill="${V('w1')}"/><rect x="${x0}" y="46" width="${f1(W * f)}" height="52" fill="${V('w2')}"/>` + dots(x0 + 2, 48, W * f - 4, 48, Math.round(sa), 11) + dots(sp + 2, 48, W * (1 - f) - 4, 48, Math.round(sa + sb) - Math.round(sa), 29);
    if (f > 0 && f < 1) s += G.L(sp, 42, sp, 102, V('ink'), 2);
    s += `<rect x="${x0}" y="46" width="${W}" height="52" fill="none" stroke="${V('ink')}" stroke-width="1.4"/>` + G.A(210, 106, 210, 128, V('ink'), 2, null, 9) + G.T(222, 122, '混合均勻，鹽和水都不會不見', V('ink2'), 12.5, 'start');
    s += `<rect x="${x0}" y="134" width="${W}" height="52" fill="${V('w2')}" fill-opacity="${f1(.25 + .75 * f)}" stroke="${V('ink')}" stroke-width="1.4"/>` + dots(x0 + 2, 136, W - 4, 48, Math.round(sa + sb), 47);
    s += G.T(210, 206, `1000 公克裡有 ${num(sa + sb)} 公克鹽`, V('ink'), 13.5);
    /* 數線：距離和重量成反比 */
    const y = 268, X = v => 30 + v * 9.4, m = X(S0), dl = S0 - lo, dr = hi - S0; s += G.L(X(0), y, X(38), y, V('ink2'), 1.3);
    for (let v = 0; v <= 35; v += 5) s += G.L(X(v), y, X(v), y + 5, V('ink2'), 1.2);
    if (dl > 0) s += G.L(X(lo), y - 7, m, y - 7, V('sea'), 6);
    if (dr > 0) s += G.L(m, y - 7, X(hi), y - 7, V('ink2'), 6, '3 2');
    if (m - X(lo) > 34) s += G.T((m + X(lo)) / 2, y - 18, '差 ' + num(dl), V('ink'), 13, 'middle', 0, V('paper'));
    if (X(hi) - m > 34) s += G.T((m + X(hi)) / 2, y - 18, '差 ' + num(dr), V('ink'), 13, 'middle', 0, V('paper'));
    s += G.C(m, y - 7, 6, V('path'), V('paper'), 1.6) + G.T(Math.max(62, Math.min(350, m)), y - 36, `混合後 ${num(S0)}‰`, V('path'), 15, 'middle', 1, V('paper'));
    s += G.T(X(lo), y + 24, `河水 ${lo}`, V('ink'), 13.5, 'middle', 1) + G.T(X(hi), y + 24, `海水 ${hi}`, V('sea'), 13.5, 'middle', 1);
    st.innerHTML = svgWrap(420, 300, s, `海水 ${x}％和河水 ${100 - x}％混合，鹽度 ${num(S0)}‰`);
    const g = gcd(x, 100 - x);
    rd.innerHTML = !x ? `<b>全部是河水，鹽度就是 ${lo}‰</b>。加一點海水看看。` : x === 100 ? `<b>全部是海水，鹽度就是 ${hi}‰</b>。加一點河水看看。`
      : `<b>${hi}×${num(f)}＋${lo}×${num(1 - f)}＝${num(S0)}‰</b><br>海水：河水＝${x / g}：${(100 - x) / g}，剛好等於「離河水的差：離海水的差」＝${num(dl)}：${num(dr)}。愈靠近誰，誰就加得愈多。`;
  }
  slider(ct, '海水占的重量', 0, 100, 5, x, v => v + '％', v => { x = v; draw() });
  const c = chips(ct, [['33 與 3', '33,3'], ['33 與 1', '33,1'], ['35 與 0', '35,0']], v => { [hi, lo] = v.split(',').map(Number); draw() }, '海水與河水的鹽度（‰）'); c.mark(hi + ',' + lo);
  draw();
};

/* 緯度與鹽度。數字是課本圖 4-2 的曲線讀值（年平均，公分／年與 ‰），和 figs4/salt.py 的 EV、PR、SA 相同；中間用單調三次內插。 */
SIM.saltlat = function (el, o) {
  const EV = [[-60, 8], [-55, 12], [-50, 36], [-45, 61], [-40, 85], [-35, 105], [-30, 118], [-25, 129], [-20, 137], [-15, 138], [-10, 137], [-5, 131], [0, 112], [5, 115], [10, 127], [15, 134], [20, 137], [25, 135], [30, 127], [35, 115], [40, 99], [45, 75], [50, 64]],
    PR = [[-60, 55], [-55, 85], [-50, 107], [-45, 112], [-40, 100], [-35, 73], [-30, 64], [-25, 63], [-20, 68], [-15, 83], [-10, 103], [-5, 106], [0, 115], [3, 145], [7.5, 190], [12, 130], [15, 95], [20, 62], [25, 57], [30, 65], [35, 78], [40, 92], [45, 106], [50, 112]],
    SA = [[-60, 33.83], [-55, 33.87], [-50, 34], [-45, 34.3], [-40, 34.72], [-35, 35.25], [-30, 35.6], [-25, 35.69], [-20, 35.6], [-15, 35.42], [-10, 35.27], [-5, 35.12], [0, 34.95], [5, 34.45], [8, 34.35], [13, 34.65], [15, 34.95], [20, 35.5], [25, 35.68], [27, 35.69], [30, 35.62], [35, 35.3], [40, 34.73], [45, 34.1], [50, 33.6]];
  const pch = d => { const N = d.length, h = [], m = [], g = []; for (let i = 0; i < N - 1; i++) { h[i] = d[i + 1][0] - d[i][0]; m[i] = (d[i + 1][1] - d[i][1]) / h[i] } g[0] = m[0]; g[N - 1] = m[N - 2]; for (let i = 1; i < N - 1; i++) g[i] = m[i - 1] * m[i] <= 0 ? 0 : 3 * (h[i - 1] + h[i]) / ((2 * h[i] + h[i - 1]) / m[i - 1] + (h[i] + 2 * h[i - 1]) / m[i]);
    return x => { let i = 0; while (i < N - 2 && x > d[i + 1][0]) i++; const t = (x - d[i][0]) / h[i]; return (2 * t ** 3 - 3 * t * t + 1) * d[i][1] + (t ** 3 - 2 * t * t + t) * h[i] * g[i] + (3 * t * t - 2 * t ** 3) * d[i + 1][1] + (t ** 3 - t * t) * h[i] * g[i + 1] } };
  const E = pch(EV), R = pch(PR), Sf = pch(SA), name = v => v === 0 ? '赤道' : (v > 0 ? '北緯 ' : '南緯 ') + Math.abs(v) + '°'; let la = o.lat ?? 25; const { st, rd, ct } = shell(el);
  const X = v => 46 + (v + 60) * 3.3, Y1 = v => 212 - v * .7, Y2 = v => 356 - (v - 33.5) * 44, xs = Array.from({ length: 221 }, (_, i) => -60 + i / 2);
  function draw() {
    const e = E(la), p = R(la), q = Sf(la), d = Math.round(e) - Math.round(p), cx = X(la); let s = '';
    /* 氣壓帶與垂直氣流 */
    const belt = [[-57, '低壓', 1], [-27, '副熱帶高壓', 0], [6, '赤道低壓', 1], [32, '副熱帶高壓', 0]];
    belt.forEach(([v, t, up]) => { const bx = X(v), c = V(up ? 'cold' : 'warm'); s += G.T(Math.max(46, bx), 16, t, c, 13, v < -50 ? 'start' : 'middle', 1); [-9, 9].forEach(k => { const ax = (v < -50 ? 60 : bx) + k; s += up ? G.A(ax, 46, ax, 24, c, 1.8, null, 7) : G.A(ax, 24, ax, 46, c, 1.8, null, 7) }) });
    /* 上圖：蒸發與降水，中間塗色是兩者的差 */
    [0, 100, 200].forEach(v => s += G.L(46, Y1(v), X(50), Y1(v), V('rule'), 1) + G.T(40, Y1(v) + 4, v, V('ink2'), 12, 'end'));
    for (let i = 0; i < 220;) { const pos = E(xs[i] + .25) > R(xs[i] + .25); let j = i + 1; while (j < 220 && (E(xs[j] + .25) > R(xs[j] + .25)) === pos) j++; const r = xs.slice(i, j + 1); s += G.P([...r.map(v => [X(v), Y1(E(v))]), ...r.reverse().map(v => [X(v), Y1(R(v))])], null, 0, null, V(pos ? 'warm' : 'cold'), .2, 1); i = j }
    s += G.P(xs.map(v => [X(v), Y1(E(v))]), V('warm'), 2.8) + G.P(xs.map(v => [X(v), Y1(R(v))]), V('cold'), 2.6, '7 4');
    s += G.T(X(-26), Y1(142), '蒸發量', V('warm'), 13.5, 'middle', 1, V('paper')) + G.T(X(-49), Y1(120), '降水量', V('cold'), 13.5, 'middle', 1, V('paper')) + G.T(46, Y1(200) - 7, '公分／年', V('ink2'), 12, 'start');
    /* 下圖：鹽度 */
    [34, 35, 36].forEach(v => s += G.L(46, Y2(v), X(50), Y2(v), V('rule'), 1, v === 35 ? null : null) + G.T(40, Y2(v) + 4, v, V('ink2'), 12, 'end'));
    s += G.P(xs.map(v => [X(v), Y2(Sf(v))]), V('sea'), 3) + G.T(46, Y2(36) - 7, '海面鹽度（‰）', V('sea'), 13.5, 'start', 1);
    s += G.L(46, 356, X(50), 356, V('ink'), 1.4); [[-60, '60°S'], [-40, '40°S'], [-20, '20°S'], [0, '赤道'], [20, '20°N'], [40, '40°N']].forEach(([v, t]) => s += G.L(X(v), 356, X(v), 361, V('ink'), 1.2) + G.T(X(v), 376, t, V('ink2'), 12));
    /* 目前的緯度 */
    s += G.L(cx, 52, cx, 356, V('path'), 1.5, '4 3') + G.C(cx, Y1(e), 5, V('warm'), V('paper'), 1.5) + G.C(cx, Y1(p), 5, V('cold'), V('paper'), 1.5) + G.C(cx, Y2(q), 6, V('path'), V('paper'), 1.6);
    const k = Sf(Math.min(50, la + 1)) - Sf(Math.max(-60, la - 1)), dip = la > 3 && la < 13, [tx, ty, an] = dip ? [cx + 12, 24, 'start'] : cx < 66 ? [50, -14, 'start'] : cx < 90 ? [cx - 6, -14, 'end'] : cx > 384 ? [cx - 13, 2, 'end'] : k > 0.02 ? [cx - 10, -9, 'end'] : [cx + 10, -9, 'start'];   /* 數字放在曲線空的那一側 */
    s += G.T(tx, Y2(q) + ty, q.toFixed(1), V('path'), 15, an, 1, V('paper'));
    st.innerHTML = svgWrap(420, 384, s, `${name(la)}的蒸發量、降水量與海面鹽度`);
    const why = d > 15 ? '淡水被帶走得比較多，把鹽度往上推' : d < -15 ? '淡水補進來得比較多，把鹽度往下拉' : '兩邊差不多打平';
    rd.innerHTML = `<b>${name(la)}：海面鹽度約 ${q.toFixed(1)}‰</b>，${q > 35.15 ? '高於平均 35' : q < 34.85 ? '低於平均 35' : '接近平均 35'}。<br>每年蒸發 ${Math.round(e)} 公分、降水 ${Math.round(p)} 公分，蒸發${d === 0 ? '和降水一樣多' : `比降水${d > 0 ? '多' : '少'} ${Math.abs(d)} 公分`}，${why}。`;
  }
  const s1 = slider(ct, '緯度', -60, 50, 1, la, name, v => { la = v; c.mark(null); draw() });
  const c = chips(ct, [['南緯 55°', -55], ['南緯 25°', -25], ['北緯 7°', 7], ['北緯 25°', 25], ['北緯 50°', 50]], v => { la = v; s1.set(v); draw() }); c.mark(la);
  draw();
};
