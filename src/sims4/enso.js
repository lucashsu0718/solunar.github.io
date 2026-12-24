/* 第 16、17 節的模擬器。
   SIM.heat：各緯度吸收的陽光、放出的紅外線。南北對稱的能量平衡模型（North 1975 的形式）：
     吸收量由年平均日照 ×（1 − 反照率）算出，展開成勒壤得多項式 239.3 − 175.7 P2 − 14.8 P4（瓦特／平方公尺，P 的變數是緯度的正弦）；
     放出量 = A + B·T，B = 2.09 W/m²/K；熱以擴散的方式往高緯搬，搬運係數 D = 0.65 W/m²/K 代表現在。搬運愈弱，放出量愈接近吸收量。 */
SIM.heat = function (el, o) {
  let p = o.p ?? 100; const { st, rd, ct } = shell(el), B = 2.09;
  const P2 = x => (3 * x * x - 1) / 2, P4 = x => (35 * x ** 4 - 30 * x * x + 3) / 8, X = f => 214 + f * 184 / 90, Y = w => 216 - w * 186 / 350;
  const inn = f => 239.3 - 175.7 * P2(S(f)) - 14.8 * P4(S(f)), out = (f, D) => 239.3 - 175.7 * B / (B + 6 * D) * P2(S(f)) - 14.8 * B / (B + 20 * D) * P4(S(f));
  function draw() {
    const D = .65 * p / 100, fs = Array.from({ length: 61 }, (_, i) => -90 + i * 3); let s = '';
    [0, 100, 200, 300].forEach(w => { s += G.L(30, Y(w), 398, Y(w), V('rule'), 1) + G.T(26, Y(w) + 4, w, V('ink2'), 11.5, 'end') });
    let z = 90; if (p) for (let f = 20; f < 60; f += .1) if (inn(f) < out(f, D)) { z = f; break }
    if (p) {
      const band = (a, b) => fs.filter(f => f > a && f < b), poly = (l, a, b) => [...l.map(f => [X(f), Y(inn(f))]), ...l.slice().reverse().map(f => [X(f), Y(out(f, D))])];
      s += G.P([[X(-z), Y(inn(z))], ...poly(band(-z, z)), [X(-z), Y(inn(z))]], null, 0, null, V('warm'), .3, 1);
      [-1, 1].forEach(q => { const l = band(z, 91).map(f => q * f); s += G.P([[X(q * z), Y(inn(z))], ...poly(l)], null, 0, null, V('cold'), .3, 1) });
      [-1, 1].forEach(q => { s += G.L(X(q * z), Y(inn(z)), X(q * z), 216, V('ink2'), 1.2, '3 4') });
    }
    s += G.P(fs.map(f => [X(f), Y(inn(f))]), V('warm'), 2.8) + G.P(fs.map(f => [X(f), Y(out(f, D))]), V('cold'), 2.8, '7 4');
    s += G.L(30, 216, 398, 216, V('ink'), 1.3); [[-90, '90°S'], [-60, '60°S'], [-30, '30°S'], [0, '赤道'], [30, '30°N'], [60, '60°N'], [90, '90°N']].forEach(([f, t]) => { s += G.L(X(f), 216, X(f), 221, V('ink'), 1.2) + G.T(X(f), 234, t, V('ink2'), 12) });
    s += G.T(30, 17, '瓦特／平方公尺', V('ink2'), 12, 'start') + G.T(X(0), Y(336), '吸收的陽光', V('warm'), 14, 'middle', 1, V('paper')) + G.T(X(-44), Y(out(44, D)) - 10, '放出的紅外線', V('cold'), 14, 'end', 1, V('paper'));
    if (p) s += G.T(X(0), Y(inn(0) / 2 + out(0, D) / 2) + 5, p > 40 ? '多出來的熱' : '', V('ink'), 13, 'middle', 1) + (p > 40 ? G.T(395, Y(out(72, D)) + 20, '不夠的熱', V('ink'), 13, 'end', 1) : '');
    /* 往兩極搬的熱：箭頭粗細隨搬運量 */
    const F = (239.3 - 239.3 + 175.7 * 6 * D / (B + 6 * D)) / 175.7, w = 9 * F; if (p) [-1, 1].forEach(q => { s += G.A(X(q * 14), Y(130), X(q * 50), Y(130), V('path'), Math.max(1.2, w), null, 9 + w) }); s += G.T(X(0), Y(130) + 5, p ? '搬運' : '沒有搬運', V('path'), 13.5, 'middle', 1, V('paper'));
    /* 地表溫度色帶：T = 15 +（放出量 − 239.3）/ B */
    for (let f = -90; f < 90; f += 5) { const T = (out(f + 2.5, D) - 239.3) / B; s += `<rect x="${f1(X(f))}" y="244" width="10.5" height="14" fill="${V(T > 0 ? 'warm' : 'cold')}" opacity="${Math.min(1, .08 + Math.abs(T) / 45).toFixed(2)}"/>` }
    s += G.T(214, 274, '各緯度地表的冷熱（橘熱、藍冷，愈深愈極端）', V('ink2'), 12.5);
    st.innerHTML = svgWrap(420, 282, s, '各緯度吸收的陽光與放出的紅外線');
    rd.innerHTML = p === 100 ? `<p><b>現在的地球</b>：低緯吸收的比放出的多，高緯放出的比吸收的多。大氣和洋流把多的熱送往兩極，收支在南北緯約 ${Math.round(z)}° 剛好平衡。</p>`
      : p === 0 ? '<p><b>完全不搬運</b>：每個緯度只能靠自己平衡，兩條線疊在一起。赤道附近會熱得多，極區會冷得多。</p>'
        : p < 100 ? `<p><b>搬運能力只剩現在的 ${p}%</b>：熱留在低緯，赤道更熱、放出更多紅外線；高緯更冷、放出更少。藍線被拉彎，往橘線靠近。</p>`
          : `<p><b>搬運能力變成現在的 ${p}%</b>：更多熱送到高緯，赤道和極區的溫差縮小，藍線變得更平。</p>`;
  }
  const s1 = slider(ct, '大氣和海洋搬運熱量的能力', 0, 200, 10, p, v => v === 100 ? '現在' : v === 0 ? '完全不搬' : `現在的 ${v}%`, v => { p = v; c.mark(v); draw() });
  const c = chips(ct, [['完全不搬', 0], ['現在', 100], ['加倍', 200]], v => { p = v; s1.set(v); draw() }); c.mark(p); draw();
};

/* SIM.enso：赤道太平洋剖面。v = −1 強反聖嬰、0 正常年、1 強聖嬰。
   錨點（正常年，NOAA／PMEL）：海面西邊比東邊高約 46 公分；斜溫層西邊約 150 公尺、東邊約 30 公尺；海溫西邊比東邊高約 8°C。
   穩定狀態下，風的推力和海面傾斜造成的壓力差平衡，所以海面傾斜、斜溫層傾斜都和東風強度成正比（兩層海水的簡化模型）。
   風、氣壓、海溫在聖嬰與反聖嬰的端點是參考大型事件取的約略值，中間直線內插。 */
SIM.enso = function (el, o) {
  let v = o.v ?? 0, ph = 0; const { st, rd, ct } = shell(el), slow = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const lin = (a, b, c) => v >= 0 ? b + (c - b) * v : b + (b - a) * v, x0 = 34, x1 = 386, ys = 168, m = .82, tilt = 44, yb = 336;
  const name = () => { const a = Math.abs(v), t = v > 0 ? '聖嬰' : '反聖嬰'; return a < .18 ? '正常年' : (a < .5 ? '弱' : a < .8 ? '中等' : '強') + t };
  function draw() {
    const w = lin(1.3, 1, .2), eta = l => .46 * w * (200 - l) / 160, dep = l => 90 + 120 * w * (200 - l) / 160, L0 = lin(137, 145, 190), edge = lin(175, 190, 225), Tw = lin(29.6, 29, 28.2), Te = lin(19.3, 21, 25.5), Pw = lin(1008, 1009, 1011), Pe = lin(1016, 1015, 1013);
    const g0 = l => 1 / (1 + Math.exp(-(edge - l) / 16)), T = l => Te + (Tw - Te) * (g0(l) - g0(280)) / (g0(120) - g0(280)), X = l => x0 + (l - 120) / 160 * (x1 - x0), Y = l => ys - tilt * eta(l), D = l => Y(l) + m * dep(l);
    const ls = Array.from({ length: 41 }, (_, i) => 120 + 4 * i), top = ls.map(l => [X(l), Y(l)]), th = ls.map(l => [X(l), D(l)]), id = 'en' + (++UID), poly = (p, f) => G.P(p, null, 0, null, f, null, 1), W = V('ink2'), PP = V('paper');
    let s = `<defs><linearGradient id="${id}">${Array.from({ length: 11 }, (_, i) => `<stop offset="${i / 10}" stop-color="${V('warm')}" stop-opacity="${Math.max(.04, Math.min(.85, (T(120 + 16 * i) - 18.5) / 13)).toFixed(2)}"/>`).join('')}</linearGradient></defs>`;
    s += poly([...top, [x1, yb], [x0, yb]], V('w3')) + poly([...top, ...th.slice().reverse()], V('w1')) + poly([...top, ...th.slice().reverse()], `url(#${id})`);
    s += G.P(top, V('sea'), 2.2) + G.P(th, V('ink'), 1.8, '6 4') + poly([[0, ys - 22], [26, ys - 22], [x0, Y(120)], [41, yb], [0, yb]], V('land')) + poly([[420, ys - 28], [396, ys - 28], [x1, Y(280)], [379, yb], [420, yb]], V('land'));
    const cx = X(L0), yl = ys - 27, n = v < .5 ? 3 : 2, a0 = cx + 36, seg = (x1 - 14 - a0) / n, ln = seg * .8 * Math.min(1, .45 + .42 * w);
    for (let i = 0; i < n; i++) { const q = a0 + seg * (i + .5); s += G.A(q + ln / 2, yl, q - ln / 2, yl, V('axis'), 1.4 + 2 * w, null, 7 + 3 * w) }
    const we = Math.max(0, (v - .75) / .25);          /* 強聖嬰時西側才轉為偏西風（課本） */  if (we > 0) s += G.A(Math.max(x0 + 6, cx - 34 - 96 * we), yl, cx - 34, yl, V('axis'), 1.2 + 1.2 * we, null, 8);
    s += G.PA([[cx + 10, 40], [cx + 26, 34], [x1 - 34, 34], [x1 - 20, 42], [x1 - 16, ys - 58]], V('path'), 1.4 + Math.min(1.2, w), null, 8);
    if (we > 0) s += G.PA([[cx - 10, 40], [cx - 26, 34], [x0 + 26, 34], [x0 + 14, 42], [x0 + 10, ys - 58]], V('path'), .9 + .8 * we, null, 7);
    /* 積雨雲 */
    const cy = ys - 40, b = [[-17, 0, 10], [-6, -2, 12], [7, -2, 12], [18, 0, 10], [-9, -15, 12], [6, -17, 13], [-3, -29, 12], [9, -32, 10]];
    [-16, -8, 0, 8, 16].forEach(a => { s += G.L(cx + a, cy + 8, cx + a - 5, cy + 22, V('blue'), 1.5) }); b.forEach(q => { s += G.C(cx + q[0], cy + q[1], q[2], PP, W, 2.4) }); b.forEach(q => { s += G.C(cx + q[0], cy + q[1], q[2] - 1, PP) });
    s += G.A(cx, cy + 4, cx, cy - 28, V('path'), 2.2);
    /* 湧升流 */
    const yy = D(280), tip = yy + (yb - yy) * (w > .5 ? .14 : .42), up = []; for (let i = 0; i <= 20; i++) { const t = i / 20; up.push([x1 - 92 + 75 * (1 - (1 - t) ** 2.2), yb - 10 - (yb - 10 - tip) * t ** 2.4]) }
    s += G.PA(up, V('cold'), 1 + 2.6 * w, null, 6 + 5 * Math.min(1, w));
    s += G.T(17, ys - 42, '印尼', V('ink'), 12.5) + G.T(403, ys - 48, '南美', V('ink'), 12.5) + G.T(17, yb - 8, '西', V('ink'), 15, 'middle', 1) + G.T(403, yb - 8, '東', V('ink'), 15, 'middle', 1);
    s += G.T(48, Y(125) + 24, `${f1(Tw)}°C`, V('ink'), 14, 'start', 1) + G.T(374, Y(280) - 9, `${f1(Te)}°C`, V('ink'), 14, 'end', 1, PP) + G.T(286, yb - 8, w > 1.08 ? '湧升流更強' : w > .85 ? '湧升流' : w > .45 ? '湧升流變弱' : '湧升流很弱', V('ink'), 13.5, 'end', 1, V('w3')) + G.T(150, D(168) + 24, '斜溫層', V('ink'), 13, 'middle', 0, V('w3'));
    s += G.T(8, 17, name(), V('path'), 17, 'start', 1) + G.T((a0 + x1 - 14) / 2, yl - 12, w > 1.08 ? '東風更強' : w > .85 ? '東風' : w > .45 ? '東風變弱' : '東風很弱', V('axis'), 14, 'middle', 1, PP);
    st.innerHTML = svgWrap(420, yb, s, '赤道太平洋剖面：' + name());
    const a = Math.abs(v) < .18, row = (t, p, q, d) => `<tr><th>${t}</th><td>${p}</td><td>${q}</td><td>${d}</td></tr>`, r1 = x => Math.round(x);
    rd.innerHTML = `<p><b>${name()}</b>。${a ? '東風把暖水推到西邊，西邊多雨、東邊有湧升流，水色偏綠。' : v > 0 ? `東風剩平常的 ${r1(w * 10)} 成${we > 0 ? '，西邊甚至吹西風' : ''}，暖水往東散開，雨雲跟著往東移。東邊湧升流變弱，水色由綠變藍。` : `東風是平常的 ${f1(w)} 倍，暖水更往西集中，西邊雨更多。東邊湧升流更強，水色更綠。`}${a ? '' : v > 0 ? '<b>東西差異縮小。</b>' : '<b>東西差異放大。</b>'}</p>`
      + `<table class="ro"><tr><th>約略值</th><th>西</th><th>東</th><th>東西差</th></tr>${row('海溫', f1(Tw) + '°C', f1(Te) + '°C', f1(f1(Tw) - f1(Te)) + '°C')}${row('氣壓', f1(Pw), f1(Pe), f1(f1(Pe) - f1(Pw)) + ' 百帕')}${row('海面高', '高', '低', r1(46 * w) + ' 公分')}${row('斜溫層深', r1(dep(120)) + ' 公尺', r1(dep(280)) + ' 公尺', r1(120 * w) + ' 公尺')}</table>`;
  }
  const set = x => { v = x; s1.set(Math.round(v * 100)); };
  const s1 = slider(ct, '往左反聖嬰，往右聖嬰', -100, 100, 5, v * 100, x => { const k = v; v = x / 100; const t = name(); v = k; return t }, x => { v = x / 100; c.mark(v); draw() });
  const c = chips(ct, [['反聖嬰', -1], ['正常年', 0], ['聖嬰', 1]], x => { set(x); draw() }); c.mark(v);
  const pb = slow ? null : playBtn(ct, dt => { ph += dt * .9; v = Math.sin(ph); s1.set(Math.round(v * 20) * 5); c.mark(null); draw() });
  /* 隨機出題：給三筆觀測，判斷是哪一種年 */
  const qz = document.createElement('div'); qz.className = 'quiz'; ct.append(qz); const hide = h => { [s1.el, c.el].forEach(x => x.hidden = h); const b = ct.querySelector('.play'); if (b) b.hidden = h };
  const POOL = {
    1: [['達爾文的海面氣壓', '比平均高 1.8 百帕', '西邊氣壓升高'], ['大溪地的海面氣壓', '比平均低 1.5 百帕', '東邊氣壓降低'], ['南方振盪指數 SOI', '−1.6', '負值代表大溪地偏低、達爾文偏高'], ['赤道東太平洋的海溫', '比平均高 1.9°C', '東邊變暖'], ['祕魯外海的水色', '從綠色變成偏藍', '湧升流變弱，浮游植物變少'], ['祕魯外海 50 公尺深的水溫', '比平均高 4°C', '東邊的斜溫層變深'], ['西太平洋的海面高度', '比平均低 15 公分', '暖水不再堆在西邊'], ['印尼的雨量', '比平均少四成', '雨雲往東移走'], ['赤道的東風', '比平均弱', '東風減弱']],
    '-1': [['達爾文的海面氣壓', '比平均低 1.4 百帕', '西邊氣壓更低'], ['大溪地的海面氣壓', '比平均高 1.6 百帕', '東邊氣壓更高'], ['南方振盪指數 SOI', '+1.5', '正值代表大溪地偏高、達爾文偏低'], ['赤道東太平洋的海溫', '比平均低 1.4°C', '東邊更冷'], ['祕魯外海的水色', '比往年更綠', '湧升流更強，浮游植物更多'], ['西太平洋的海面高度', '比平均高 12 公分', '更多暖水堆到西邊'], ['印尼的雨量', '比平均多三成', '西邊對流更旺盛'], ['赤道的東風', '比平均強三成', '東風增強']],
    0: [['南方振盪指數 SOI', '+0.1', '接近 0'], ['赤道東太平洋的海溫', '比西太平洋低 8°C', '東冷西熱，本來就是正常年的樣子'], ['大溪地和達爾文的氣壓', '大溪地高約 5 百帕，和往年相同', '東高西低，本來就是正常年的樣子'], ['祕魯外海的水色', '偏綠，和往年差不多', '湧升流和平常一樣'], ['海面高度', '西邊比東邊高約 46 公分', '西高東低，本來就是正常年的樣子'], ['達爾文的海面氣壓', '比平均高 0.2 百帕', '和平均差不多']]
  };
  const btn = t => { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = t; b.onclick = start; qz.append(b) }, NM = { 1: '聖嬰年', '-1': '反聖嬰年', 0: '正常年' };
  function start() {
    pb?.stop(); const k = [1, -1, 0][Math.floor(Math.random() * 3)], q = POOL[k].slice().sort(() => Math.random() - .5).slice(0, 3); hide(true); rd.innerHTML = '';
    let s = G.T(210, 30, '今年 12 月的觀測報告', V('ink'), 17, 'middle', 1); q.forEach((x, i) => { const y = 54 + i * 90; s += `<rect x="24" y="${y}" width="372" height="74" rx="6" fill="none" stroke="${V('rule')}" stroke-width="1.5"/>` + G.T(44, y + 30, x[0], V('ink2'), 14.5, 'start') + G.T(44, y + 56, x[1], V('ink'), 18, 'start', 1) }); st.innerHTML = svgWrap(420, yb, s, '三筆觀測資料');
    qz.innerHTML = '<p>這是哪一種年？</p>'; const row = document.createElement('div'); row.className = 'chips';
    [-1, 0, 1].forEach(a => { const b = document.createElement('button'); b.type = 'button'; b.textContent = NM[a]; b.onclick = () => { hide(false); set(k * .9 || 0); c.mark(null); draw(); qz.innerHTML = `<p class="${a === k ? 'ok' : 'no'}"><b>${a === k ? '答對了，是' + NM[k] : '不是' + NM[a] + '，是' + NM[k]}</b>。${q.map(x => `<br>${x[0]}：${x[1]}（${x[2]}）`).join('')}</p>`; btn('再出一題') }; row.append(b) }); qz.append(row);
  }
  qz.innerHTML = '<p>看懂了就考考自己：給你三筆觀測，判斷是哪一種年。</p>'; btn('出一題'); draw();
};
