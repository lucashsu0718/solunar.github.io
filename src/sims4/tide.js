/* 第 9～11 節：潮汐。
   平衡潮模型：水面高 ∝ (3cos²φ−1)/2，φ 是觀測者與天體方向的夾角；月球強度 1、太陽 0.46（M/r³ 之比）。
   不考慮海水延遲、月球軌道傾斜與地形，所以時刻和真實港口不同。月球每天相對太陽走 360/29.53≒12.19°。 */
SIM.tidespin = function (el, o) {
  const W = 360 / 29.53, K = .46, bump = (a, b) => (3 * Co(a - b) ** 2 - 1) / 2;
  let t = o.t ?? 18, day = o.day ?? 8, E = o.e ?? 90, fix = true, hide = false;      /* E：當天 0 時月球在太陽東側幾度；fix：按月相鈕時月球固定不動 */
  const { st, rd, ct } = shell(el), PH = [['朔', 0, 1], ['上弦', 90, 8], ['望', 180, 15], ['下弦', 270, 23]];
  const e = x => E + (fix ? 0 : W * x / 24), th = x => (x - 12) * 15, h = x => bump(th(x), e(x)) + K * bump(th(x), 0);
  function peaks() { const r = []; for (let i = -7 * 60; i <= 31 * 60; i++) { const a = h((i - 1) / 60), b = h(i / 60), c = h((i + 1) / 60); if (b > a && b >= c) r.push([i / 60, 1]); else if (b < a && b <= c) r.push([i / 60, 0]) } return r }
  function state(pk) { const n = pk.reduce((a, b) => Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a); return Math.abs(n[0] - t) < .3 ? (n[1] ? '滿潮' : '乾潮') : h(t + .01) > h(t) ? '漲潮' : '退潮' }
  function draw() {
    const pk = peaks(), now = state(pk), cx = 160, cy = 134, r = 34, base = 17, k = 10, orb = 104, m = e(t), a = th(t), amp = Math.sqrt(1 + K * K + 2 * K * Co(2 * m)) / (1 + K);
    let s = G.T(8, 18, '從北極上空往下看', V('ink2'), 12.5, 'start');
    for (let i = 0; i < 4; i++) s += G.A(412, cy - 54 + i * 36, 368, cy - 54 + i * 36, V('sun'), 2.2);
    s += G.T(388, cy - 70, '太陽光', V('ink'), 13, 'middle', 1) + G.C(cx, cy, orb, 'none', V('ink2'), 1, '4 4');
    s += G.P(Array.from({ length: 121 }, (_, i) => { const p = i * 3, q = r + base + k * (bump(p, m) + K * bump(p, 0)); return [cx + q * Co(p), cy - q * S(p)] }), V('sea'), 1.4, null, V('w2'), null, 1);
    s += G.C(cx, cy, r + base, 'none', V('ink2'), 1, '2 4') + G.C(cx, cy, r, V('day')) + `<path d="M${cx} ${cy - r}A${r} ${r} 0 0 0 ${cx} ${cy + r}Z" fill="#2b377a"/>` + G.C(cx, cy, r, 'none', V('ink'), 1.2);
    s += G.PA(G.arc(cx, cy, 15, 200, 480), V('path'), 1.7, null, 6);
    const q = r + base + k * h(t), bx = cx + q * Co(a), by = cy - q * S(a), px = Co(a + 90), py = -S(a + 90);
    s += G.L(cx + r * Co(a), cy - r * S(a), bx, by, V('path'), 1.4, '2 3') + G.L(bx - 11 * px, by - 11 * py, bx + 11 * px, by + 11 * py, V('path'), 4) + G.man(bx, by, a, V('path'), .95);
    s += G.half(cx + orb * Co(m), cy - orb * S(m), 11, 0, '#f6f2de', '#39436f', V('ink'));
    s += G.moon(388, cy + 104, 13, m, 0, '#39436f', '#f6f2de', V('ink2')) + G.T(388, cy + 86, '月相', V('ink2'), 12);
    /* 當天潮位 */
    const X = x => 44 + x / 24 * 360, y0 = 330, ys = 27, Y = v => y0 - ys * (v - .365), top = Y(1.46), bot = Y(-.73);
    s += G.T(8, 276, '今天的潮位', V('ink'), 13, 'start', 1);
    s += G.L(44, top, 404, top, V('rule'), 1.1, '5 4') + G.L(44, bot, 404, bot, V('rule'), 1.1, '5 4') + G.T(404, 276, '虛線：大潮時的高低水位', V('ink2'), 11.5, 'end');
    s += [0, 6, 12, 18, 24].map(x => G.L(X(x), top, X(x), 380, V('rule'), 1) + G.T(X(x), 396, x + ' 時', V('ink2'), 12)).join('') + G.L(44, 380, 404, 380, V('ink'), 1.3);
    const line = (u, v) => Array.from({ length: 97 }, (_, i) => { const x = u + (v - u) * i / 96; return [X(x), Y(h(x))] });
    s += G.P(line(0, 24), V('sea'), 1.8, null, undefined, .45) + (t > 0 ? G.P(line(0, t), V('sea'), 3) : '');
    pk.forEach(([x, hi]) => { if (x >= .7 && x <= 23.3) s += G.T(X(x), Y(h(x)) + (hi ? -7 : 16), hhmm(x), hi ? V('path') : V('cold'), 12, 'middle', 1, V('paper')) });
    s += G.C(X(t), Y(h(t)), 5.5, V('path'), V('paper'), 1.5);
    st.innerHTML = svgWrap(420, 404, hide ? G.T(210, 180, '先在紙上畫出日、地、月和水面的突起', V('ink2'), 14) + G.T(210, 204, '再選答案', V('ink2'), 14) : s, '地球在被引潮力拉長的水面裡自轉，下方是當天的潮位曲線');
    if (hide) { rd.innerHTML = ''; return }
    const near = Co(a - m) > 0, why = { 滿潮: `你轉到${near ? '面對' : '背對'}月球的那個突起`, 乾潮: '你轉到兩個突起的中間，水最淺', 漲潮: '你正轉進突起，水位往上升', 退潮: '你正離開突起，水位往下降' }[now];
    const kind = amp > .89 ? ['大潮', '日、月的引潮力在同一條線上，互相加強'] : amp < .5 ? ['小潮', '日、月的方向互相垂直，互相抵銷'] : [Co(2 * m + 90) < 0 ? '大潮過後、往小潮走' : '小潮過後、往大潮走', '日、月的方向斜斜交叉'];
    rd.innerHTML = `<b>農曆${LUN[day]}（${phaseName(m)}）${hhmm(t)}：${now}</b>。${why}。<br>潮差是大潮時的 ${Math.round(amp * 100)}%，${kind[0].length > 2 ? '正在' : '是'}<b>${kind[0]}</b>：${kind[1]}。`;
  }
  const s1 = slider(ct, '當地時刻', 0, 24, .25, t, v => `${hName(v)} ${hhmm(v)}`, v => { t = v; draw() });
  const s2 = slider(ct, '農曆日期', 1, 30, 1, day, v => LUN[v] + '　' + phaseName((v - 1) * W + W / 2), v => { day = v; fix = false; E = (v - 1) * W; c.mark(null); draw() });
  const go = i => { day = PH[i][2]; fix = true; E = PH[i][1]; s2.set(day); draw() };
  const c = chips(ct, PH.map((p, i) => [p[0], i]), go, '月相'); c.mark(o.e === undefined || o.e === 90 ? 1 : null);
  const pb = playBtn(ct, dt => { if (fix) { fix = false; E -= W * t / 24; c.mark(null) } t += dt * 3; if (t >= 24) { t -= 24; E += W; day = day % 30 + 1; if (day === 1) E = mod(E + 180, 360) - 180; s2.set(day); c.mark(null) } s1.set(t); draw() });
  /* 隨機出題 */
  const qz = document.createElement('div'); qz.className = 'quiz'; ct.append(qz); const ctl = [s1.el, s2.el, c.el, ct.querySelector('.play')];
  const btn = x => { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = x; b.onclick = start; qz.append(b) };
  function start() {
    pb.stop(); const i = Math.floor(Math.random() * 4); t = [0, 6, 12, 18][Math.floor(Math.random() * 4)]; hide = true; s1.set(t); go(i); c.mark(i); ctl.forEach(x => x.hidden = true);
    const spring = i % 2 === 0, high = (t % 12 === 0) === spring, ans = (spring ? '大潮' : '小潮') + '的' + (high ? '滿潮' : '乾潮');
    qz.innerHTML = `<p><b>農曆${LUN[day]}（${PH[i][0]}）${t === 0 ? '子夜 0' : t === 6 ? '清晨 6' : t === 12 ? '正午 12' : '傍晚 18'} 時</b>，不考慮海水延遲，這時的潮汐最接近？</p>`;
    const row = document.createElement('div'); row.className = 'chips';
    ['大潮的滿潮', '大潮的乾潮', '小潮的滿潮', '小潮的乾潮'].forEach(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.onclick = () => {
      const ok = x === ans, H = mod(th(t) - PH[i][1] + 180, 360) - 180; hide = false; ctl.forEach(y => y.hidden = false); draw();
      qz.innerHTML = `<p class="${ok ? 'ok' : 'no'}"><b>${ok ? '答對了' : '是' + ans}</b>。${PH[i][0]}時日、月方向${spring ? '在同一條線上' : '互相垂直'}，是${spring ? '大潮' : '小潮'}；${t} 時的人和月球的方向${high ? (Math.abs(H) < 1 ? '相同，正面對月球' : '相反，正背對月球') : '差 90°'}，所以是${high ? '滿潮' : '乾潮'}。</p>`; btn('再出一題') }; row.append(b) });
    qz.append(row);
  }
  qz.innerHTML = '<p>拉一拉，再來考考自己：</p>'; btn('隨機出一題'); draw();
};

/* 為什麼隔天的滿潮晚 50 分鐘：只看月球，從面對月球的滿潮開始計時 */
SIM.tidelag = function (el, o) {
  const W = 360 / 29.53, D = 24 / (1 - 1 / 29.53); let t = o.t ?? 24; const { st, rd, ct } = shell(el);      /* D＝24.84 小時，連續兩次面對月球的間隔 */
  const dur = x => { const m = Math.round(x * 60), a = Math.floor(m / 60), b = m % 60; return `${a} 小時${b ? ` ${b} 分` : ''}` };
  const h = x => Math.cos(4 * Math.PI * x / D);
  function draw() {
    const cx = 150, cy = 152, r = 36, orb = 118, m = 90 + W * t / 24, a = 90 + 15 * t, dir = (g, q) => [cx + q * Co(g), cy - q * S(g)]; let s = '';
    s += G.T(8, 18, '從北極上空往下看', V('ink2'), 12.5, 'start');
    s += G.P(Array.from({ length: 121 }, (_, i) => { const p = i * 3, q = r + 15 + 11 * (3 * Co(p - m) ** 2 - 1) / 2; return dir(p, q) }), V('sea'), 1.4, null, V('w2'), null, 1);
    s += G.C(cx, cy, r, V('land'), V('ink'), 1.2) + G.C(cx, cy, 2, V('ink'));
    s += G.L(cx, cy, ...dir(90, orb), V('ink2'), 1, '3 4') + G.C(...dir(90, orb), 12, 'none', V('ink2'), 1, '2 3');
    if (t > 5) s += G.L(cx, cy, ...dir(m, orb), V('ink'), 1.2) + G.PA(G.arc(cx, cy, 84, 90, m), V('path'), 2, null, 6) + G.T(...dir(m + 9, 90), Math.floor(W * t / 24) + '°', V('path'), 14, 'end', 1, V('paper'));
    s += G.C(...dir(m, orb), 12, '#f4f1e0', V('ink'), 1.1) + G.T(dir(90, orb)[0] + 18, dir(90, orb)[1] + 5, '月球原來的位置', V('ink2'), 12.5, 'start');
    s += G.man(...dir(a, r), a, V('path'), 1.15);
    if (t > .5) s += G.PA(G.arc(cx, cy, 20, 90, 90 + Math.min(330, 15 * (t % 24 || 24))), V('ink2'), 1.6, null, 6);
    const turn = 15 * t, n = Math.floor(turn / 360 + 1e-6), rest = Math.floor(turn - 360 * n + 1e-6), ph = mod(t, D / 2) / (D / 2), hi = ph < .02 || ph > .98, lo = Math.abs(ph - .5) < .02;
    s += G.T(276, 96, '地球已經自轉', V('ink2'), 13, 'start') + G.T(276, 118, (n ? n + ' 圈' : '') + (n && rest ? '又 ' : '') + (rest || !n ? rest + '°' : ''), V('ink'), 17, 'start', 1);
    s += G.T(276, 150, '現在是', V('ink2'), 13, 'start') + G.T(276, 172, hi ? '滿潮' : lo ? '乾潮' : ph < .5 ? '退潮' : '漲潮', V('path'), 17, 'start', 1);
    const X = x => 30 + x / 50 * 374, y0 = 290, Y = v => y0 - 26 * v, line = (u, v) => Array.from({ length: 161 }, (_, i) => { const x = u + (v - u) * i / 160; return [X(x), Y(h(x))] });
    s += [0, 12, 24, 36, 48].map(x => G.L(X(x), 252, X(x), 326, V('rule'), x % 24 ? 1 : 1.8) + G.T(X(x), 342, x, V('ink2'), 12)).join('') + G.L(30, 326, 404, 326, V('ink'), 1.3) + G.T(217, 360, '經過的時間（小時）', V('ink'), 13);
    s += G.P(line(0, 50), V('sea'), 1.8, null, undefined, .45) + (t > 0 ? G.P(line(0, t), V('sea'), 3) : '');
    [1, 2, 3, 4].forEach(i => { const x = i * D / 2; s += G.T(Math.min(X(x), 398), 247, `${Math.floor(x)}:${String(Math.round(x % 1 * 60)).padStart(2, '0')}`, i % 2 ? V('ink2') : V('path'), 12.5, 'middle', i % 2 ? 0 : 1, V('paper')) });
    s += G.C(X(t), Y(h(t)), 5.5, V('path'), V('paper'), 1.5);
    st.innerHTML = svgWrap(420, 368, s, '從滿潮開始計時，地球自轉、月球公轉與潮位的變化');
    const near = (x, y) => Math.abs(x - y) < .06; let msg;
    if (near(t, 0)) msg = '你正面對月球，是<b>滿潮</b>。從這一刻開始計時。';
    else if (near(t, D / 4)) msg = '你轉到兩個突起的中間，是<b>乾潮</b>。滿潮到乾潮約 6 小時 12 分。';
    else if (near(t, D / 2)) msg = '你轉到背對月球的突起，又是<b>滿潮</b>。滿潮到滿潮約 <b>12 小時 25 分</b>。';
    else if (near(t, 24)) msg = '地球剛好轉完一圈，但月球已經往前走 12°，你還沒轉到突起的頂點，水還在漲。';
    else if (near(t, D)) msg = '多轉 12° 才又面對月球。隔天的同一次滿潮，晚了約 <b>50 分鐘</b>。';
    else if (near(t, 48)) msg = '轉完兩圈，月球走了 24°，這次要多等約 1 小時 40 分。';
    else msg = hi ? '這裡是<b>滿潮</b>。' : lo ? '這裡是<b>乾潮</b>。' : ph < .5 ? '你正離開突起，<b>退潮</b>中。' : '你正轉進突起，<b>漲潮</b>中。';
    rd.innerHTML = `<b>過了 ${t < .04 ? '0 小時' : dur(t)}</b>：${msg}`;
  }
  const s1 = slider(ct, '經過的時間', 0, 50, 1 / 12, t, dur, v => { t = v; c.mark(null); draw() });
  const c = chips(ct, [['開始', 0], ['乾潮', D / 4], ['下一次滿潮', D / 2], ['轉完一圈', 24], ['隔天滿潮', D]], v => { t = v; s1.set(v); draw() }); c.mark([0, D / 4, D / 2, 24, D].find(v => Math.abs(v - t) < .02) ?? null);
  playBtn(ct, dt => { t += dt * 4; if (t > 50) t = 0; s1.set(t); c.mark(null); draw() }); draw();
};

/* 幾天後的滿、乾潮時刻：每天延後 50 分、相鄰的滿潮隔 12 小時 25 分（課本的約略值） */
SIM.tidemonth = function (el, o) {
  let t0 = o.t ?? 10, n = o.n ?? 7, base = o.kind ?? '乾潮'; const { st, rd, ct } = shell(el), P0 = 372.5;      /* 半個潮汐週期（分）；每過一天，同一次潮往後移 50 分 */
  const X = v => 64 + v / 24 * 340, row = d => 44 + d * 14, tm = v => hhmm(mod(v, 1440) / 60);
  const isLow = j => (j % 2 === 0) === (base === '乾潮');      /* 從 t0 起第 j 個半週期是不是乾潮 */
  const marks = d => { const r = []; for (let j = -8; j < 70; j++) { const v = t0 * 60 + j * P0; if (v >= d * 1440 && v < (d + 1) * 1440) r.push([v - d * 1440, isLow(j)]) } return r };
  function draw() {
    let s = [0, 6, 12, 18, 24].map(x => G.L(X(x), 34, X(x), row(15) + 8, V('rule'), 1) + G.T(X(x), 26, x + ' 時', V('ink2'), 12)).join('');
    s += `<rect x="6" y="${row(n) - 8}" width="408" height="16" rx="4" fill="${V('mark')}"/>`;
    for (let j = -8; j < 70; j++) { let seg = []; for (let d = 0; d <= 15; d++) { const v = t0 * 60 + j * P0 + d * 1490 - d * 1440; if (j > 3) break; if (v >= 0 && v < 1440) seg.push([X(v / 60), row(d)]) } if (seg.length > 1) s += G.P(seg, isLow(j) ? V('cold') : V('path'), 1.1, isLow(j) ? null : '3 3', undefined, .55) }
    for (let d = 0; d <= 15; d++) { s += G.T(54, row(d) + 4.5, d ? d + ' 天後' : '今天', d === n ? V('path') : V('ink2'), 11.5, 'end', d === n ? 1 : 0); marks(d).forEach(([v, low]) => { s += low ? G.C(X(v / 60), row(d), 4, V('cold')) : G.C(X(v / 60), row(d), 3.6, V('paper'), V('path'), 1.8) }) }
    const y = row(15) + 46; s += G.L(64, y, 404, y, V('ink'), 1.3) + G.T(54, y + 5, n ? n + ' 天後' : '今天', V('path'), 13, 'end', 1);
    marks(n).forEach(([v, low]) => { const x = X(v / 60), a = x > 385 ? 'end' : x < 80 ? 'start' : 'middle', q = a === 'end' ? 408 : a === 'start' ? 60 : x; s += (low ? G.C(x, y, 5, V('cold')) : G.C(x, y, 4.6, V('paper'), V('path'), 2.2)) + G.T(q, y - 11, low ? '乾潮' : '滿潮', low ? V('cold') : V('path'), 12.5, a, 1, V('paper')) + G.T(q, y + 21, tm(v), V('ink'), 13, a, 1) });
    st.innerHTML = svgWrap(420, y + 30, s, '今天到十五天後每天的滿潮與乾潮時刻，每天往後移五十分鐘');
    const late = n * 50, v = t0 * 60 + late, L = marks(n).filter(q => q[1] === (base === '乾潮')).map(q => q[0]), other = L.filter(q => Math.abs(q - mod(v, 1440)) > 60).map(tm);
    rd.innerHTML = n ? `今天 ${hhmm(t0)} ${base}。<b>${n} 天後</b>延後 ${n}×50＝${late} 分${late >= 60 ? `，也就是 ${Math.floor(late / 60)} 小時${late % 60 ? ` ${late % 60} 分` : ''}` : ''}，${base}變成 <b>${tm(v)}</b>${v >= 1440 ? '（已經跨到再隔一天）' : ''}${other.length ? `；當天另一次${base}在 ${other.join('、')}` : ''}。${n === 7 || n === 8 ? `約過一週，原本${base}的時刻變成${base === '乾潮' ? '滿潮' : '乾潮'}。` : n >= 14 ? '約過半個月，又回到差不多的時刻。' : ''}` : `今天的${base}在 <b>${L.map(tm).join('、')}</b>。拉「過幾天」，看整排時刻往後移。`;
  }
  const kc = chips(ct, [['乾潮', '乾潮'], ['滿潮', '滿潮']], v => { setBase(v); draw() }, '已知今天的'); kc.mark(base);
  const setBase = v => { base = v; s1.el.querySelector('.sl-t').textContent = '今天的一次' + v; kc.mark(v) };
  const s1 = slider(ct, '今天的一次' + base, 0, 12.25, .25, t0, v => hhmm(v), v => { t0 = v; draw() }), s2 = slider(ct, '過幾天', 0, 15, 1, n, v => v ? v + ' 天後' : '今天', v => { n = v; draw() });
  const qz = document.createElement('div'); qz.className = 'quiz'; ct.append(qz); const btn = x => { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = x; b.onclick = start; qz.append(b) }, pick = a => a[Math.floor(Math.random() * a.length)];
  function start() {
    const N = pick([1, 2, 3, 4, 5, 7, 8]), H = pick([6, 7, 8, 9, 10, 11]), kind = pick(['乾潮', '滿潮']), r = H * 60 + N * 50, far = (a, b) => { const d = mod(a - b, 745); return Math.min(d, 745 - d) }, ops = [r];
    [H * 60, H * 60 - N * 50, r + 372, H * 60 + N * 25, r + 150, r - 150, r + 240].sort((a, b) => (a === H * 60 ? -1 : 0) - (b === H * 60 ? -1 : 0)).forEach(v => { if (ops.length < 4 && far(v, r) >= 45 && ops.slice(1).every(u => far(u, v) >= 45)) ops.push(v) });
    ops.sort((a, b) => mod(a, 1440) - mod(b, 1440)); kc.el.hidden = s1.el.hidden = s2.el.hidden = st.hidden = rd.hidden = true;
    qz.innerHTML = `<p>某地今天<b>上午 ${H} 時</b>是<b>${kind}</b>。${N} 天後，哪個時刻最接近${kind}？</p>`; const w = document.createElement('div'); w.className = 'chips';
    ops.forEach(v => { const b = document.createElement('button'); b.type = 'button'; b.textContent = tm(v); b.onclick = () => { const ok = v === r; kc.el.hidden = s1.el.hidden = s2.el.hidden = st.hidden = rd.hidden = false; setBase(kind); t0 = H; n = N; s1.set(t0); s2.set(n); draw();
      qz.innerHTML = `<p class="${ok ? 'ok' : 'no'}"><b>${ok ? '答對了' : '是 ' + tm(r)}</b>。${N}×50＝${N * 50} 分，${H}:00 再往後加，得到 ${tm(r)}。</p>`; btn('再出一題') }; w.append(b) }); qz.append(w);
  }
  qz.innerHTML = '<p>會算了就考考自己：</p>'; btn('隨機出一題'); draw();
};
