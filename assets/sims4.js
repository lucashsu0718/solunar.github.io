/* 第 13、14 節的模擬器：艾克曼輸送與湧升流、臺灣附近的海流與潮流 */

/* 艾克曼輸送：整層水往風向的右方 90°（北半球）或左方 90°（南半球）送，海面流向偏 45°。
   湧升或沉降的強弱＝輸送方向在「離岸方向」上的分量（cos 夾角）。冷暖水交界在岸邊的升降用 e^(−x/L) 表示，是示意。海岸簡化成南北向的直線。 */
SIM.ekman = function (el, o) {
  const N16 = ['北', '北北東', '東北', '東北東', '東', '東南東', '東南', '南南東', '南', '南南西', '西南', '西南西', '西', '西北西', '西北', '北北西'], nm = b => N16[Math.round(mod(b, 360) / 22.5) % 16];
  const PL = {peru: ['祕魯外海', -1, 'E', 315], cal: ['美國加州外海', 1, 'E', 157.5], viet: ['越南外海', 1, 'W', 45], fuj: ['福建外海', 1, 'W', 225], aus: ['澳洲東岸外海', -1, 'W', 337.5]};
  let k = o.place || 'peru', to = PL[k][3], ph = 0; const {st, rd, ct} = shell(el), W = 420, WIND = V('eq'), EK = V('ground');
  const vec = b => [S(b), -Co(b)];                                     /* 方位角 → 畫面上的單位向量 */
  function draw() {
    const [name, h, land] = PL[k], E = land === 'E', T = mod(to + 90 * h, 360), sf = mod(to + 45 * h, 360), up = Co(T - (E ? 270 : 90)), lx = 104, X = x => E ? x : W - x; let s = '';
    /* 俯視圖 */
    const y0 = 24, y1 = 222, cx = X((W - lx) / 2), cy = 123; s += `<rect x="0" y="${y0}" width="${W}" height="${y1 - y0}" fill="${V('w1')}"/><rect x="${E ? W - lx : 0}" y="${y0}" width="${lx}" height="${y1 - y0}" fill="${V('land')}"/>` + G.L(X(W - lx), y0, X(W - lx), y1, V('ink2'), 1.2);
    s += G.T(4, 16, '俯視圖（上方是北）', V('ink2'), 12.5, 'start') + G.T(W - 4, 16, `${name}，${h > 0 ? '北' : '南'}半球`, V('ink'), 13, 'end', 1) + G.T(X(W - lx / 2), 120, '陸地', V('ink'), 14);
    const w = vec(to), t = vec(T), f = vec(sf), wa = (x, y) => G.A(x - 17 * w[0], y - 17 * w[1], x + 17 * w[0], y + 17 * w[1], WIND, 2.6, '6 4', 10);
    /* 漂浮物：隨輸送方向移動 */
    for (let i = 0; i < 18; i++) { const u = mod(i * .7549 + .1 + ph * .16 * t[0], 1), v = mod(i * .5698 + .1 + ph * .16 * t[1] * 312 / 186, 1), x = E ? u * 312 : 108 + u * 312, y = y0 + 6 + v * 186; s += G.C(x, y, 2.4, V('sea'), null, 0, null, .55) }
    s += [[-130, -72], [130, -72], [-130, 72], [130, 72]].map(q => wa(cx + q[0], cy + q[1])).join('');
    const q = [[0, -9], [48, -9], [48, -19], [74, 0], [48, 19], [48, 9], [0, 9]].map(p => [cx + p[0] * t[0] - p[1] * t[1], cy + p[0] * t[1] + p[1] * t[0]]); s += G.P(q, EK, 1.8, null, V('paper'), null, 1);
    s += G.A(cx, cy, cx + 58 * f[0], cy + 58 * f[1], V('warm'), 2.8, null, 10) + G.A(cx - 0 * w[0], cy, cx + 62 * w[0], cy + 62 * w[1], WIND, 2.8, '6 4', 10) + G.C(cx, cy, 4, V('ink'));
    const tag = (d, r, c, x) => { const px = cx + d[0] * r, a = Math.abs(d[0]) < .35 ? 'middle' : d[0] > 0 ? 'start' : 'end'; return G.T(Math.max(a === 'end' ? 54 : 4, Math.min(W - (a === 'start' ? 54 : 4), px)), cy + d[1] * r + 5 + (a === 'middle' ? d[1] * 8 : 0), x, c, 13, a, 1, V('w1')) };
    s += tag(w, 68, WIND, '風') + tag(f, 64, V('warm'), '海面流向') + tag(t, 80, EK, '整層輸送');
    /* 剖面圖：由南往北看，左邊是西 */
    const a0 = 254, sy = a0 + 26, b0 = 412, tl = x => sy + 58 - 52 * up * Math.exp(-x / 74), eta = x => sy - 7 * -up * Math.exp(-x / 90), D = Array.from({length: 40}, (_, i) => i * 8);     /* x：離岸距離 */
    const px = d => X(W - lx - d), col = up > .2 ? V('cold') : up < -.2 ? V('warm') : V('ink2');
    s += G.T(4, 246, '剖面圖（左西右東）', V('ink2'), 12.5, 'start');
    s += G.P([...D.map(d => [px(d), eta(d)]), [px(312), b0], [px(-6), b0], [px(-6), eta(0)]], null, 0, null, V('w1'), null, 1);
    s += G.P([...D.map(d => [px(d), Math.max(eta(d), tl(d))]), [px(312), b0], [px(-6), b0], [px(-6), Math.max(eta(0), tl(0))]], null, 0, null, V('w2'), null, 1);
    s += G.P([[px(-104), a0 - 2], [px(-20), a0 + 4], [px(0), sy], [px(14), sy + 34], [px(52), sy + 92], [px(112), b0], [px(-104), b0]], null, 0, null, V('land'), null, 1);
    s += G.P(D.map(d => [px(d), Math.max(eta(d), tl(d))]).filter((p, i) => p[1] < b0 && D[i] > (p[1] - sy) * .42), V('cold'), 1.4, '5 4') + G.P(D.map(d => [px(d), eta(d)]), V('sea'), 2.4) + G.L(px(312), sy, px(0), sy, V('ink2'), .9, '2 4');
    /* 岸邊的垂直環流：一條折線，方向由 up 的正負決定 */
    const kp = [[250, sy + 13], [150, sy + 13], [76, sy + 14], [44, sy + 26], [46, sy + 52], [78, sy + 90], [130, sy + 112], [190, sy + 118], [250, sy + 118]], pth = [];
    for (let i = 0; i < kp.length - 1; i++) { const a = kp[Math.max(0, i - 1)], b = kp[i], c = kp[i + 1], d = kp[Math.min(kp.length - 1, i + 2)]; for (let j = 0; j < 8; j++) { const t = j / 8, f = u => .5 * (2 * b[u] + (c[u] - a[u]) * t + (2 * a[u] - 5 * b[u] + 4 * c[u] - d[u]) * t * t + (3 * b[u] - a[u] - 3 * c[u] + d[u]) * t ** 3); pth.push([px(f(0)), f(1)]) } } pth.push([px(250), sy + 118]);
    let L = [0]; for (let i = 1; i < pth.length; i++) L.push(L[i - 1] + Math.hypot(pth[i][0] - pth[i - 1][0], pth[i][1] - pth[i - 1][1]));
    const at = d => { let i = 1; while (i < L.length - 1 && L[i] < d) i++; const r = (d - L[i - 1]) / (L[i] - L[i - 1]); return [pth[i - 1][0] + r * (pth[i][0] - pth[i - 1][0]), pth[i - 1][1] + r * (pth[i][1] - pth[i - 1][1])] }, tot = L[L.length - 1];
    if (Math.abs(up) > .2) {
      const rev = up > 0, seg = (a, b) => { const m = Array.from({length: 16}, (_, i) => at(a + (b - a) * i / 15)); return rev ? m.reverse() : m }, wd = 2 + 1.6 * Math.abs(up);
      s += G.PA(seg(tot * .04, tot * .34), V('warm'), wd, null, 11) + G.PA(seg(tot * .42, tot * .72), col, wd, null, 11) + G.PA(seg(tot * .78, tot * .98), V('cold'), wd, null, 11);
      if (ph) for (let i = 0; i < 12; i++) { const p = at(mod(i / 12 + (rev ? -1 : 1) * ph * .05 * (1 + Math.abs(up)), 1) * tot); s += G.C(p[0], p[1], 3, V('paper'), V('ink'), 1.1) }
    }
    const lab = up > .2 ? '湧升流' : up < -.2 ? '沉降流' : '沒有明顯升降', Lx = px(118), al = E ? 'end' : 'start';
    s += G.T(px(108), sy + 82, lab, col, 14.5, al, 1, V('w2')) + G.T(px(300), sy + 38, '暖水', V('ink'), 12.5, E ? 'start' : 'end') + G.T(px(300), sy + 82, '冷水，營養鹽多', V('ink'), 12.5, E ? 'start' : 'end') + G.T(px(-54), b0 - 40, '陸地', V('ink'), 13);
    st.innerHTML = svgWrap(W, b0 + 4, s, '上圖是風向、海面流向與整層輸送的俯視圖，下圖是岸邊的剖面');
    const tail = up > .2 ? '<b>離開海岸</b>。岸邊的水被搬走，深層的冷水補上來，形成<b>湧升流</b>，海面水溫下降。' : up < -.2 ? '<b>朝向海岸</b>。水在岸邊堆高後往下沉，形成<b>沉降流</b>（下降流），岸邊的暖水層變厚。' : '大致<b>和海岸平行</b>，岸邊沒有明顯的湧升或沉降。';
    rd.innerHTML = `${nm(to + 180)}風往${nm(to)}吹。${h > 0 ? '北' : '南'}半球的水往風向的<b>${h > 0 ? '右' : '左'}方 90°</b>送，也就是往${nm(T)}，${tail}`;
  }
  const c = chips(ct, Object.entries(PL).map(([a, b]) => [b[0].replace('美國', ''), a]), v => { k = v; to = PL[v][3]; sl.set(to); draw() }, '地點'); c.mark(k);
  const sl = slider(ct, '風往哪裡吹', 0, 337.5, 22.5, to, v => `往${nm(v)}（${nm(v + 180)}風）`, v => { to = v; draw() });
  playBtn(ct, dt => { ph += dt * 2.2; draw(); return !matchMedia('(prefers-reduced-motion:reduce)').matches });
  draw();
};

/* 臺灣附近：海流是幾股「噴流」疊加（流速沿寬度呈高斯分布），流速取典型值：黑潮約 1 公尺／秒，海峽 0.25～0.35 公尺／秒，潮流最大約 0.5 公尺／秒。
   路徑參考課本與講義的示意圖。海流一直同方向；潮流以 12.42 小時為週期來回。漂流瓶用這個流場積分出來。 */
SIM.twcurrent = function (el, o) {
  const SHORE = '90/720,443/717,424/713,426/700,415/698,422/692,403/690,413/665,385/652,408/680,393/679,386/665,385/685,376/674,369/681,372/670,358/679,355/662,374/661,382/645,357/644,368/632,383/643,395/636,365/627,346/598,309/615,333/594,370/600,357/587,359/569,345/569,365/536,358/547,348/537,351/547,331/560,310/542,320/526,335/526,328/518,312/521,310/511,303/528,288/524,297/518,285/507,302/496,291/495,295/487,257/489,276/475,266/459,259/453,243/470,222/454,216/469,197/455,202/445,179/447,204/441,213/426,191/419,175/391,180/402,167/406,159/374,157/390,142/395,149/383,128/378,126/362,123/369,108/355,107/365,92/366,87/345,80/324 591/495,581/478,581/464,588/460,584/459,584/448,578/443,577/431,561/408,563/401,540/315,518/278,495/253,488/235,484/190,477/196,470/195,470/211,457/237,425/264,414/298,417/303,411/301,406/304,410/310,406/315,415/332,413/336,416/336,412/352,419/377,470/461,483/467,503/503,538/516,544/514,540/519,554/529,570/516,591/511,592/502,601/500 385/554,380/552,385/546,377/545,376/540,369/544,370/551,378/552,369/559,376/566,387/556 781/439,793/437,787/426,768/429,774/432,777/442 147/375,153/374,142/365,143/358,132/357,139/368,134/369,137/377 239/452,245/451,246/443,228/440,228/448,238/447 107/347,113/348,113/340,97/342,97/345 209/456,219/450,211/443,207/446 331/604,340/598,327/600,321/610 365/360,367/355,357/354,355/359 335/557,333/544,330/542,328/548 355/521,354/517,346/520,347/525 556/204,557/201,550/206,557/208'.split(' ').map(p => p.split(',').map(q => q.split('/').map((v, i) => +v / 100 + [116, 20][i])));
  const B = [117.3, 21.3, 123.7, 26.5], W = 420, kx = W / (B[2] - B[0]), ky = kx / Co(24), H = ky * (B[3] - B[1]), X = a => (a - B[0]) * kx, Y = b => (B[3] - b) * ky;
  const inside = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c }, isLand = (x, y) => SHORE.some(p => inside(p, x, y));
  const wm = 'warm', cd = 'cold', td = 'axis';
  const J = {
    summer: [[1, .42, wm, [[121.4, 20.8], [121.75, 22.4], [122.15, 23.6], [122.75, 24.7], [123.6, 25.4], [124.4, 25.9]]], [.3, .62, wm, [[118.0, 20.8], [119.1, 22.5], [119.7, 23.6], [120.35, 24.7], [121.2, 25.7], [122.0, 26.8]]]],
    winter: [[1, .42, wm, [[121.05, 20.8], [121.35, 22.3], [121.85, 23.5], [122.35, 24.6], [123.2, 25.4], [124.2, 25.9]]], [.3, .5, cd, [[121.1, 27.0], [120.2, 25.4], [119.5, 24.4], [118.7, 23.5], [117.6, 22.7], [116.8, 22.2]]], [.25, .34, wm, [[120.9, 20.8], [120.15, 21.9], [119.7, 22.7], [119.05, 22.75], [118.2, 22.0], [117.2, 21.2]]]],
    flood: [[.5, .6, td, [[122.0, 26.6], [121.2, 25.8], [120.6, 25.0], [120.2, 24.5]], 1], [.5, .55, td, [[120.6, 21.2], [120.1, 22.2], [119.75, 23.1], [119.95, 23.9]], 1], [.2, .3, td, [[123.4, 24.9], [122.8, 25.5], [122.0, 25.9]]], [.2, .3, td, [[122.4, 22.4], [121.7, 21.6], [120.9, 21.5]]]]
  };
  const NAME = {summer: '夏季海流', winter: '冬季海流', flood: '漲潮', ebb: '退潮'}, tide = () => m === 'flood' || m === 'ebb', PER = 12.42;
  const vel = (md, x, y) => { let u = 0, v = 0, best = 0, col = td; for (const [U, w, c, p, fade] of J[md === 'ebb' ? 'flood' : md]) { let bd = 9, tx = 0, ty = 0, end = 1; for (let i = 0; i < p.length - 1; i++) { const dx = p[i + 1][0] - p[i][0], dy = p[i + 1][1] - p[i][1], L2 = dx * dx + dy * dy, r = Math.max(0, Math.min(1, ((x - p[i][0]) * dx + (y - p[i][1]) * dy) / L2)), d = Math.hypot(x - p[i][0] - r * dx, y - p[i][1] - r * dy); if (d < bd) { bd = d; const l = Math.sqrt(L2); tx = dx / l; ty = dy / l; end = fade && i === p.length - 2 ? 1 - .75 * r : 1 } } const g = U * Math.exp(-((bd / w) ** 2)) * end; u += g * tx; v += g * ty; if (g > best) { best = g; col = c } } const s = md === 'ebb' ? -1 : 1; return [u * s, v * s, col] };
  let m = o.mode || 'summer', from = 'suao', t = 0, trk = null, stop = ''; const PT = {suao: ['蘇澳外海', 122.35, 24.55], kao: ['高雄外海', 119.95, 22.45], hsin: ['新竹外海', 120.55, 24.98], matsu: ['馬祖外海', 120.35, 26.05]};
  const {st, rd, ct} = shell(el); let P = [], seed = 7; const rn = () => (seed = seed * 16807 % 2147483647) / 2147483647, spawn = () => { for (let i = 0; i < 40; i++) { const x = B[0] + rn() * (B[2] - B[0]), y = B[1] + rn() * (B[3] - B[1]); if (!isLand(x, y) && Math.hypot(...vel(m, x, y).slice(0, 2)) > .07) return {x, y, a: rn() * 2, h: []} } return {x: 122, y: 23, a: 0, h: []} };
  const base = SHORE.map(p => 'M' + p.map(q => f1(X(q[0])) + ' ' + f1(Y(q[1]))).join('L') + 'Z').join(''), grid = []; for (let y = 21.55; y < 26.5; y += .47) for (let x = 117.55; x < 123.7; x += .52) if (!isLand(x, y) && !isLand(x + .12, y) && !isLand(x - .12, y) && !isLand(x, y + .1) && !isLand(x, y - .1)) grid.push([x, y]);
  const weak = () => Math.hypot(...vel(m, ...PT[from].slice(1)).slice(0, 2)) < .08;
  const factor = () => tide() && trk ? Math.cos(2 * Math.PI * t / PER) : 1;                  /* 潮流隨時間來回；t＝0 時最強 */
  const step = (md, x, y, h, f) => { const v = vel(md, x, y); return [x + v[0] * f * h * 3.6 / (111.3 * Co(y)), y + v[1] * f * h * 3.6 / 110.6] };     /* h 小時走多遠 */
  const km = (a, b) => Math.hypot((b[0] - a[0]) * 111.3 * Co(24), (b[1] - a[1]) * 110.6), dirN = (a, b) => ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][Math.round(mod(Math.atan2((b[0] - a[0]) * Co(24), b[1] - a[1]) / RAD, 360) / 45) % 8];
  function draw() {
    const id = 'tw' + (++UID), f = factor(); let s = `<clipPath id="${id}"><rect width="${W}" height="${f1(H)}"/></clipPath><rect width="${W}" height="${f1(H)}" fill="${V('w1')}"/><g clip-path="url(#${id})">`;
    s += `<path d="${base}" fill="${V('land')}" stroke="${V('ink2')}" stroke-width=".9" stroke-linejoin="round"/>`;
    if (P.length) P.forEach(p => { const v = vel(m, p.x, p.y); if (p.h.length > 1) s += G.P([...p.h, [X(p.x), Y(p.y)]], V(v[2]), 2.2, null, 'none', .7) + G.C(X(p.x), Y(p.y), 2.3, V(v[2])) });
    else grid.forEach(([x, y]) => { const v = vel(m, x, y), sp = Math.hypot(v[0], v[1]) * f; if (Math.abs(sp) < .09) return; const L = (7 + 22 * Math.abs(sp)) * Math.sign(sp), a = Math.atan2(-v[1], v[0]), c = L / 2 * Math.cos(a), d = L / 2 * Math.sin(a); s += G.A(X(x) - c, Y(y) - d, X(x) + c, Y(y) + d, V(v[2]), Math.abs(sp) > .5 ? 2.6 : 1.9, null, 7) });
    s += G.T(X(120.95), Y(23.7), '臺灣', V('ink'), 14, 'middle', 1);
    const lb = (x, y, t, c, a = 'middle') => G.T(X(x), Y(y), t, V(c), 13.5, a, 1, V('w1'));
    if (m === 'summer') s += lb(122.95, 23.1, '黑潮', wm) + lb(118.35, 22.95, '南海海流', wm);
    if (m === 'winter') s += lb(122.65, 23.1, '黑潮', wm) + lb(120.75, 26.0, '中國沿岸流', cd, 'start') + lb(118.95, 21.55, '黑潮支流', wm);
    if (tide()) { const nz = Math.abs(f) < .25 ? '轉流，水幾乎不動' : (m === 'flood') === f > 0 ? '漲潮：往中部流進來' : '退潮：往兩端流出去'; s += lb(122.55, 23.6, nz.split('：')[0].split('，')[0], 'sea') + lb(122.55, 23.32, nz.split(/[：，]/)[1], 'sea') }
    else { const a = m === 'summer'; s += a ? G.A(26, 92, 74, 44, V('eq'), 3.4, '7 4', 12) : G.A(74, 44, 26, 92, V('eq'), 3.4, '7 4', 12); s += G.T(56, 112, a ? '西南季風' : '東北季風', V('eq'), 13.5, 'middle', 1, V('land')) }
    /* 漂流瓶 */
    const p0 = PT[from].slice(1), z = trk ? trk[trk.length - 1] : p0; if (trk) s += G.P(trk.map(q => [X(q[0]), Y(q[1])]), V('ink'), 1.6, '3 3');
    s += G.C(X(p0[0]), Y(p0[1]), 3.4, V('paper'), V('ink'), 1.6) + G.C(X(z[0]), Y(z[1]), 6, V('sun'), V('ink'), 1.8) + '</g>';
    if (tide()) {                                                     /* 潮流一趟只有幾公里，另外放大 */
      const c = [52, 52], q = 84 / 20; s += G.C(...c, 47, V('paper'), V('ink2'), 1.3) + `<clipPath id="${id}z"><circle cx="52" cy="52" r="46"/></clipPath><g clip-path="url(#${id}z)">`;
      const zz = a => { const mid = MID(); return [c[0] + (a[0] - mid[0]) * 111.3 * Co(24) * q, c[1] - (a[1] - mid[1]) * 110.6 * q] }; if (trk) s += G.P(trk.map(zz), V('ink'), 1.6, '3 3'); const e = zz(z), g = zz(p0); s += G.C(g[0], g[1], 3, V('paper'), V('ink'), 1.4) + G.C(e[0], e[1], 5.4, V('sun'), V('ink'), 1.6) + '</g>' + G.L(31, 86, 31 + 10 * q, 86, V('ink'), 1.6) + G.T(52, 81, '10 公里', V('ink'), 11.5) + G.T(52, 114, '瓶子放大圖', V('ink'), 12, 'middle', 0, V('land')) }
    st.innerHTML = svgWrap(W, Math.floor(H), s, `臺灣附近${NAME[m]}的方向與漂流瓶位置`);
    const say = {summer: '<b>夏季</b>：東側黑潮往北，西側海峽也往北，四周<b>都往北流</b>。', winter: '<b>冬季</b>：東側黑潮照樣往北；西側有中國沿岸流<b>往南</b>，黑潮支流到澎湖附近就被擋下。', flood: '<b>漲潮</b>：水從海峽<b>南北兩端流進來</b>，在臺中外海會合。', ebb: '<b>退潮</b>：水從中部往<b>南北兩端流出去</b>。', slack: '<b>轉流</b>：漲潮和退潮交替，水幾乎不動。'}[!tide() ? m : Math.abs(factor()) < .25 ? 'slack' : (m === 'flood') === factor() > 0 ? 'flood' : 'ebb'];
    const d = trk ? km(p0, z) : 0; rd.innerHTML = say + '<br>' + (!trk ? `按「播放」，看從${PT[from][0]}丟下的瓶子漂去哪裡。` : tide() ? `第 ${t.toFixed(1)} 小時，瓶子離出發點 ${d.toFixed(1)} 公里。${weak() ? '這裡離海峽較遠，潮流很弱，瓶子幾乎不動。' : t > PER * .95 ? '漲退潮一來一回，瓶子又<b>回到附近</b>。潮流不會一直帶著東西往前走。' : ''}` : `第 ${(t / 24).toFixed(1)} 天，瓶子漂了約 ${Math.round(d)} 公里，在出發點的${d < 5 ? '附近' : '<b>' + dirN(p0, z) + '方</b>'}。${stop}`);
  }
  let midC = null; const MID = () => { const key = m + from; if (midC && midC[0] === key) return midC[1]; let p = PT[from].slice(1), lo = [...p], hi = [...p]; for (let h = 0; h < PER; h += .1) { p = step(m, p[0], p[1], .1, Math.cos(2 * Math.PI * h / PER)); for (const i of [0, 1]) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]) } } midC = [key, [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]]; return midC[1] };
  const reset = () => { t = 0; trk = null; stop = ''; P = []; pb && pb.stop(); draw() }; let pb;
  /* 前進 h 小時。回傳 false 表示結束 */
  function advance(h) {
    const z = trk[trk.length - 1], q = step(m, z[0], z[1], h, factor()); t += h;
    if (isLand(q[0], q[1])) { stop = '瓶子被沖上岸了。'; return false }
    trk.push(q); if (tide()) return t < PER * 2; if (q[0] < B[0] || q[0] > B[2] || q[1] < B[1] || q[1] > B[3]) { stop = '它已經漂出這張圖。'; return false } return t < 24 * 10;
  }
  const c1 = chips(ct, Object.entries(NAME).map(([a, b]) => [b, a]), v => { m = v; reset() }, '看哪一種'); c1.mark(m);
  const c2 = chips(ct, Object.entries(PT).map(([a, b]) => [b[0], a]), v => { from = v; reset() }, '瓶子丟在哪'); c2.mark(from);
  pb = playBtn(ct, dt => {
    if (!trk || stop || t >= (tide() ? PER * 2 : 240)) { t = 0; stop = ''; trk = [PT[from].slice(1)]; P = Array.from({length: 90}, spawn) }
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { P = []; while (advance(tide() ? .2 : 1)); draw(); return false }
    const h = dt * (tide() ? 2.4 : 15); let go = true; for (let i = 0; i < 4 && go; i++) go = advance(h / 4);
    const f = factor(); P = P.map(p => { p.h.push([X(p.x), Y(p.y)]); if (p.h.length > 9) p.h.shift(); const q = step(m, p.x, p.y, h * (tide() ? 5 : 1.4), f); p.x = q[0]; p.y = q[1]; p.a += dt; return p.a > 3 || isLand(p.x, p.y) || p.x < B[0] - .2 || p.x > B[2] + .2 || p.y < B[1] - .2 || p.y > B[3] + .2 ? spawn() : p });
    if (!go) P = []; draw(); return go;
  });
  draw();
};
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
/* SIM.ensoplace：選一個地方、一種年份，看天氣、氣壓、風、海溫怎麼變；再用同一份資料表隨機出題。
   年份 y：0 正常、1 聖嬰、-1 反聖嬰。列的格式：[項目, 正常, 聖嬰, 反聖嬰, 題目設定]，文字和第 18 節的表相同。
   題目設定 {q 題目怎麼問, at 地名, o 選項種類, a:[聖嬰的答案, 反聖嬰的答案], w:[聖嬰的理由, 反聖嬰的理由]}；答案 1 是多／高／強，-1 是少／低／弱，0 是差不多，null 不出題。
   東西兩側的海溫、氣壓和第 17 節的模擬器同一組約略值；中太平洋取換日線到西經 150° 一帶的約略值。
   臺灣依中央氣象署「聖嬰現象與氣候」的統計，反聖嬰年只問颱風。 */
SIM.ensoplace = function (el, o) {
  let k = o.k ?? 'w', y = o.y ?? 0; const { st, rd, ct } = shell(el);
  const YN = { 0: '正常年', 1: '聖嬰年', '-1': '反聖嬰年' }, ix = v => v === 0 ? 0 : v === 1 ? 1 : 2;
  const OPT = { rain: { 1: '變多', '-1': '變少' }, lv: { 1: '變高', '-1': '變低' }, st: { 1: '變強', '-1': '變弱' }, wm: { 1: '偏暖', '-1': '偏冷' }, pos: { 1: '偏東南', '-1': '偏西北' } };
  const D = {
    w: {
      name: '西太平洋', sub: '印尼、澳洲北部', T: [29, 28.2, 29.6], P: [1009, 1011, 1008], say: ['東風把暖水堆在這裡，海面暖，空氣上升，氣壓低、雨多。', '東風變弱，暖水和雨雲往東移。這裡氣壓升高、雨變少，容易乾旱。', '東風更強，暖水堆得更多。這裡氣壓更低、雨更多，容易淹水。'], rows: [
        ['天氣', '潮溼多雨', '變乾少雨', '更溼多雨', { q: '降雨', at: ['印尼', '澳洲北部'], o: 'rain', a: [-1, 1], w: ['暖水和雨雲往東移，西太平洋的雨變少', '更多暖水堆在西太平洋，空氣上升更旺盛，雨更多'] }],
        ['氣壓', '低', '變高', '更低', { q: '海面氣壓', at: ['達爾文', '印尼'], o: 'lv', a: [1, -1], w: ['西側的海面變涼一點，空氣上升減弱，氣壓升高', '西側的海面更暖，空氣上升更強，氣壓更低'] }],
        ['低空風向', '由東向西', '強時轉西風', '由東向西'],
        ['東風', '平常', '變弱', '更強', { q: '東風', at: ['印尼附近赤道'], o: 'st', a: [-1, 1], w: ['聖嬰年赤道東風減弱，強的時候西側還會轉吹西風', '反聖嬰年赤道東風增強'] }],
        ['海溫', '高', '變低一點', '更高', { q: '海溫', at: ['印尼附近'], o: 'lv', a: [-1, 1], w: ['東風變弱，暖水不再堆在西邊，海溫下降一點', '東風更強，更多暖水堆到西邊'] }],
        ['海面高度', '高', '變低', '更高', { q: '海面高度', at: ['印尼附近'], o: 'lv', a: [-1, 1], w: ['東風變弱，推過來的海水變少，西邊的海面降低', '東風更強，更多海水堆到西邊，海面升高'] }],
        ['空氣', '上升', '上升減弱', '上升更強', { q: '上升氣流', at: ['印尼上空'], o: 'st', a: [-1, 1], w: ['海面變涼一點，雨雲也移走，上升氣流減弱', '海面更暖，空氣上升更旺盛'] }],
        ['湧升流', '沒有', '沒有', '沒有']]
    },
    c: {
      name: '中太平洋', sub: '換日線附近的赤道', T: [28, 29.5, 26.5], P: [1012, 1010, 1013], say: ['海溫、氣壓、海面高度都介於東西兩側之間。', '暖水和雨雲移到這裡，氣壓降低、雨下得比平常多很多。', '暖水退回西邊，這裡變冷，氣壓升高、雨變少。'], rows: [
        ['天氣', '雨比西側少', '變溼多雨', '變乾少雨', { q: '降雨', at: ['換日線附近的赤道島嶼', '中太平洋'], o: 'rain', a: [1, -1], w: ['雨雲跟著暖水移到中太平洋，雨比平常多很多', '暖水退回西邊，雨雲也離得更遠，雨變少'] }],
        ['氣壓', '居中', '變低', '變高', { q: '海面氣壓', at: ['中太平洋'], o: 'lv', a: [-1, 1], w: ['低壓跟著暖水移到中太平洋，氣壓降低', '海面變冷，空氣不易上升，氣壓升高'] }],
        ['低空風向', '由東向西', '從兩側吹來', '由東向西'],
        ['東風', '平常', '變弱', '更強', { q: '東風', at: ['中太平洋'], o: 'st', a: [-1, 1], w: ['聖嬰年赤道東風減弱', '反聖嬰年赤道東風增強'] }],
        ['海溫', '居中', '變高', '變低', { q: '海溫', at: ['中太平洋'], o: 'lv', a: [1, -1], w: ['暖水從西邊移過來，中太平洋變暖', '暖水退回西邊，中太平洋變冷'] }],
        ['海面高度', '居中', '變高', '變低', { q: '海面高度', at: ['中太平洋'], o: 'lv', a: [1, -1], w: ['暖水移過來，海面升高', '暖水退回西邊，海面降低'] }],
        ['空氣', '上升不強', '上升變強', '上升減弱', { q: '上升氣流', at: ['中太平洋上空'], o: 'st', a: [1, -1], w: ['海面變暖，雨雲移到這裡，空氣強烈上升', '海面變冷，空氣不易上升'] }],
        ['雨雲', '在西側', '移到這裡', '更靠西側']]
    },
    e: {
      name: '東太平洋', sub: '祕魯、厄瓜多外海', T: [21, 25.5, 19.3], P: [1015, 1013, 1016], say: ['東風推走表層海水，下層冷水湧升。海面冷，空氣下沉，氣壓高、雨少。', '東風變弱，湧升流減弱。海面變暖、氣壓降低，乾燥的地方下起大雨，漁獲減少。', '東風更強，湧升流更強。海水更冷、氣壓更高，天氣更乾。'], rows: [
        ['天氣', '乾燥少雨', '變溼多雨', '更乾少雨', { q: '降雨', at: ['祕魯沿海', '厄瓜多沿海'], o: 'rain', a: [1, -1], w: ['東太平洋的海面變暖，空氣容易上升，水氣也變多，雨變多', '東太平洋的海面更冷，空氣下沉更強，雨更少'] }],
        ['氣壓', '高', '變低', '更高', { q: '海面氣壓', at: ['大溪地', '祕魯外海'], o: 'lv', a: [-1, 1], w: ['東側的海面變暖，高壓減弱，氣壓降低。大溪地代表東側', '東側的海面更冷，高壓增強，氣壓升高。大溪地代表東側'] }],
        ['低空風向', '由東向西', '由東向西', '由東向西'],
        ['東風', '平常', '變弱', '更強', { q: '東風', at: ['赤道東太平洋'], o: 'st', a: [-1, 1], w: ['聖嬰年赤道東風減弱', '反聖嬰年赤道東風增強'] }],
        ['海溫', '低', '變高', '更低', { q: '海溫', at: ['祕魯外海', '厄瓜多外海'], o: 'lv', a: [1, -1], w: ['湧升流減弱，上來的冷水變少，海溫升高', '湧升流更強，上來的冷水更多，海溫更低'] }],
        ['海面高度', '低', '變高', '更低', { q: '海面高度', at: ['祕魯外海'], o: 'lv', a: [1, -1], w: ['東風變弱，海水不再大量往西堆，東邊的海面升高', '更多海水被推到西邊，東邊的海面更低'] }],
        ['空氣', '下沉', '下沉減弱', '下沉更強', { q: '下沉氣流', at: ['祕魯外海上空'], o: 'st', a: [-1, 1], w: ['海面變暖，空氣比較容易上升，下沉減弱', '海面更冷，空氣下沉更強'] }],
        ['湧升流', '強', '變弱', '更強', { q: '湧升流', at: ['祕魯外海'], o: 'st', a: [-1, 1], w: ['東風變弱，推走的表層海水變少，下層冷水上來得少', '東風更強，推走更多表層海水，下層冷水上來得更多'] }],
        ['漁獲', '多', '變少', '仍然多', { q: '漁獲', at: ['祕魯外海'], o: 'rain', a: [-1, null], w: ['湧升流減弱，帶上來的營養鹽變少，浮游植物和魚群都減少'] }]]
    },
    t: {
      name: '臺灣', sub: '影響是間接的', say: ['冬天吹東北季風，颱風多半在菲律賓東方的海面生成。', '冬天到春天，偏南的暖溼空氣變多，東北季風偏弱，容易暖冬、春雨偏多。', '影響不如聖嬰年明確：氣溫容易偏冷，東部秋雨有偏多的傾向，春雨變化不明顯。'], rows: [
        ['冬天氣溫', '接近平均', '偏暖', '容易偏冷', { q: '冬天氣溫', at: ['臺灣'], o: 'wm', a: [1, null], w: ['偏南的暖溼空氣變多，東北季風偏弱，容易暖冬'] }],
        ['東北季風', '接近平均', '偏弱', '常偏強', { q: '東北季風', at: ['臺灣冬天'], o: 'st', a: [-1, null], w: ['菲律賓東方海面的高壓讓偏南風變多，東北季風偏弱'] }],
        ['春雨', '接近平均', '偏多', '不明顯', { q: '春雨', at: ['臺灣'], o: 'rain', a: [1, null], w: ['高壓的西側吹偏南風，把暖溼空氣送到臺灣，隔年春天容易多雨'] }],
        ['秋雨', '接近平均', '偏少', '東部易偏多'],
        ['颱風生成處', '菲律賓東方', '偏東南', '偏西北', { q: '颱風生成位置', at: ['西北太平洋'], o: 'pos', a: [1, -1], w: ['暖水往東散開，颱風在離臺灣較遠的東南方生成', '生成的位置離臺灣和陸地較近，颱風在海上的時間較短'] }],
        ['侵臺颱風數', '接近平均', '差不多', '差不多', { q: '侵臺颱風數', at: ['一年下來'], o: 'rain', a: [0, 0], w: ['改變的是颱風生成的位置，侵襲臺灣的個數在三種年份幾乎沒有差別', '改變的是颱風生成的位置，侵襲臺灣的個數在三種年份幾乎沒有差別'] }]]
    }
  };
  const I = V('ink'), I2 = V('ink2'), PP = V('paper'), R = (p, n) => D[p].rows.find(r => r[0] === n);
  const cloud = (x, y0, z, rain) => { let s = ''; for (let i = 0; i < rain; i++) { const a = (i - (rain - 1) / 2) * 9 * z; s += G.L(x + a, y0 + 8 * z, x + a - 6 * z, y0 + 30 * z, V('blue'), 1.8) } const b = [[-20, 0, 11], [-7, -7, 15], [9, -5, 14], [22, 1, 9]]; b.forEach(q => { s += G.C(x + q[0] * z, y0 + q[1] * z, q[2] * z, PP, I2, 2.4) }); b.forEach(q => { s += G.C(x + q[0] * z, y0 + q[1] * z, q[2] * z - 1, PP) }); return s };
  /* 直立的刻度：平常的位置畫虛線 */
  const gauge = (x, title, val, now, avg, lo, hi, c) => { const a = 66, b = 240, Y = v => b - (v - lo) / (hi - lo) * (b - a); let s = G.T(x, 50, title, I, 14, 'middle', 1) + `<rect x="${x - 7}" y="${a - 6}" width="14" height="${b - a + 12}" rx="7" fill="${PP}" stroke="${I2}" stroke-width="1.6"/><rect x="${x - 4}" y="${f1(Y(now))}" width="8" height="${f1(b + 3 - Y(now))}" rx="3" fill="${c}"/>`; if (now !== avg) s += G.L(x - 14, Y(avg), x + 14, Y(avg), I, 1.6, '3 3') + G.T(x + 17, Y(avg) + 4, '平常', I2, 11.5, 'start'); return s + val.map((t, i) => G.T(x, 268 + i * 17, t, I, i ? 12 : 15, 'middle', !i)).join('') };
  function pacific(p, v, mask) {
    const d = D[p], i = ix(v), T = d.T[i], P = d.P[i], sea = R(p, '海面高度')[4].a, ys = 218 - (v ? 13 * sea[v === 1 ? 0 : 1] : 0), x0 = 92, x1 = 322, yb = 300, w = [1, .4, 1.35][i]; let s = '';
    s += G.T(8, 20, YN[v] + '的' + d.name, V('path'), 16.5, 'start', 1) + G.T(412, 20, d.sub, I2, 13, 'end');
    s += gauge(30, '海溫', [f1(T) + '°C'], T, d.T[0], 16, 31, V('warm')) + gauge(364, '氣壓', [String(P), '百帕'], P, d.P[0], 1006, 1018, V('eq'));
    s += `<rect x="${x0}" y="${ys}" width="${x1 - x0}" height="${yb - ys}" fill="${V('w1')}"/><rect x="${x0}" y="${ys}" width="${x1 - x0}" height="${yb - ys}" fill="${V(T >= 24 ? 'warm' : 'cold')}" opacity="${(T >= 24 ? .25 + (T - 24) / 10 : .1 + (24 - T) / 14).toFixed(2)}"/>` + G.L(x0, ys, x1, ys, V('sea'), 2.4) + `<rect x="${x0}" y="34" width="${x1 - x0}" height="${yb - 34}" fill="none" stroke="${V('rule')}" stroke-width="1.4"/>`;
    if (v) s += G.L(x0, 218, x1, 218, I, 1.3, '4 4') + G.T(x1 - 6, v && ys < 218 ? 234 : 212, '平常的海面', I, 11.5, 'end', 0, ys < 218 ? null : PP);
    s += G.T(x0 + 14, yb - 10, '西', I, 15, 'middle', 1) + G.T(x1 - 14, yb - 10, '東', I, 15, 'middle', 1) + G.T(x0 + 8, 53, d.rows[0][1 + i], I, 15, 'start', 1);
    /* 晴雨 */
    const rain = { w: [5, 2, 7], c: [2, 6, 0], e: [0, 4, 0] }[p][i], size = { w: [1.05, .75, 1.3], c: [.75, 1.2, .55], e: [0, .95, 0] }[p][i];
    if (!rain) s += G.sun(158, 92, p === 'e' && v === -1 ? 17 : 14); if (size) s += cloud(size === .55 ? 182 : 162, rain ? 92 : 104, size, rain);
    /* 上升或下沉 */
    const up = { w: [3, 1.4, 4.6], c: [1.6, 4, 1], e: [-3, -1.4, -4.6] }[p][i], m = Math.abs(up), h = 16 + 7 * m, my = 104; s += G.A(240, my + (up > 0 ? h / 2 + 4 : -h / 2 - 4), 240, my - (up > 0 ? h / 2 + 4 : -h / 2 - 4), V('path'), 1 + m, null, 7 + 2 * m) + G.T(254, my + 5, '空氣', V('path'), 13, 'start', 1) + G.T(254, my + 21, R(p, '空氣')[1 + i], V('path'), 13, 'start', 1);
    /* 低空的風 */
    const yw = 186, ax = V('axis'), arrow = (a, b, z, ds) => G.A(a, yw, b, yw, ax, 1.4 + 2.4 * z, ds, 8 + 4 * z);
    if (mask) s += G.T(207, yw - 4, '低空的風往哪裡吹？', ax, 14, 'middle', 1);        /* 問風向時不先畫出答案 */
    else if (p !== 'e' && v === 1) s += arrow(x1 - 10, 232, w) + arrow(x0 + 10, 182, .4, '5 3') + G.T(276, yw - 14, '東風變弱', ax, 13, 'middle', 1, PP) + G.T(x0 + 8, yw - 14, '強時吹西風', ax, 13, 'start', 1, PP);
    else { const hl = 98 * Math.min(1, .3 + .62 * w); s += arrow(207 + hl, 207 - hl, w) + G.T(207, yw - 15, '東風' + ['', '變弱', '更強'][i] + '，由東向西吹', ax, 13, 'middle', 1, PP) }
    if (p === 'e') { const c = Array.from({ length: 16 }, (_, j) => { const t = j / 15; return [206 + 92 * (1 - (1 - t) ** 2), 288 - 44 * t ** 2.2] }); s += G.PA(c, V('cold'), 1.2 + 3 * w, null, 8 + 4 * w) + G.T(198, 292, '湧升流' + ['強', '變弱', '更強'][i], I, 13, 'end', 1) }
    return s;
  }
  function taiwan(v) {
    const i = ix(v), box = (x, t) => `<rect x="${x}" y="32" width="130" height="134" fill="none" stroke="${V('rule')}" stroke-width="1.4"/>` + G.T(x + 65, 50, t, I, 14, 'middle', 1), two = (x, a, b) => G.T(x + 65, b ? 142 : 158, a, I, 13, 'middle', 1) + (b ? G.T(x + 65, 158, b, I, 13, 'middle') : ''), rw = D.t.rows;
    let s = G.T(8, 20, YN[v] + '的臺灣', V('path'), 16.5, 'start', 1) + G.T(412, 20, '影響是間接的', I2, 13, 'end') + box(8, '冬天') + box(145, '春天') + box(282, '秋天');
    const h = [34, 48, 22][i]; s += `<rect x="28" y="60" width="13" height="66" rx="6.5" fill="${PP}" stroke="${I2}" stroke-width="1.6"/><rect x="31" y="${124 - h}" width="7" height="${h}" rx="3" fill="${V('warm')}"/>` + (v ? G.L(22, 90, 47, 90, I, 1.5, '3 3') : '') + G.A(124, 60, 86, 102, V('cold'), [3.4, 1.7, 5][i], null, [12, 9, 15][i]) + G.T(122, 122, '東北季風', V('cold'), 12.5, 'end', 1, PP) + two(8, '氣溫' + rw[0][1 + i], '季風' + rw[1][1 + i]);
    s += cloud(210, 82, .95, [3, 6, 3][i]) + two(145, '春雨' + (v === -1 ? '變化不明顯' : rw[2][1 + i])) + cloud(347, 82, .95, [3, 1, 5][i]) + two(282, '秋雨' + rw[3][1 + i]);
    const X = l => 12 + (l - 110) * 6.6, Y = f => 312 - (f - 5) * 5.4, id = 'tw' + (++UID), poly = q => G.P(q.map(a => [X(a[0]), Y(a[1])]), I2, .8, null, V('land'), null, 1);
    s += `<clipPath id="${id}"><rect x="8" y="176" width="404" height="140"/></clipPath><rect x="8" y="176" width="404" height="140" fill="${V('w1')}"/><g clip-path="url(#${id})">` + poly([[108, 32], [122, 32], [121.6, 28.5], [119.6, 25.6], [117, 23.6], [113.5, 22.2], [108, 21.3]]) + poly([[120.1, 23], [120.8, 21.9], [121.4, 22.8], [122, 25], [121.5, 25.3], [120.7, 24.6]]) + poly([[120.3, 16], [120.6, 18.5], [122.2, 18.5], [121.6, 16], [124, 13], [123.4, 12.8], [120.7, 14]]) + poly([[122, 10.4], [123, 11.6], [125.2, 12.4], [125, 10.2], [123.3, 9.4]]) + poly([[122, 7.2], [124, 8.5], [125.6, 9.7], [126.5, 7.4], [125.4, 5.8], [123.6, 6.6]]) + '</g>';
    const pos = [[138, 17.5], [153, 12], [131, 20.5]], ov = (q, c, op, ds, t) => `<ellipse cx="${f1(X(q[0]))}" cy="${f1(Y(q[1]))}" rx="46" ry="19" fill="${c}" fill-opacity="${op}" stroke="${c}" stroke-width="2"${ds ? ` stroke-dasharray="${ds}"` : ''}/>` + (t ? G.T(X(q[0]), Y(q[1]) + 5, t, I, 13, 'middle', 1, PP) : '');
    s += G.T(404, 194, '颱風生成的位置', I, 14, 'end', 1, PP) + G.T(X(121.6) + 8, Y(24.4) + (v === -1 ? -4 : 4), '臺灣', I, 13, 'start', 1, PP) + G.T(X(119) - 4, Y(11), '菲律賓', I, 12, 'end', 0, PP);
    if (v) s += ov(pos[0], I2, .15, '4 3') + G.T(X(pos[0][0]) + (v === 1 ? -14 : 24), Y(pos[0][1]) + (v === 1 ? 0 : 14), '平常', I, 12.5, 'middle', 0, PP); s += ov(pos[i], V('warm'), .45, null, YN[v]);
    if (v === 1) s += G.T(X(153), Y(12) + 34, '偏東南，離臺灣較遠', I, 12.5, 'middle', 1, PP); if (v === -1) s += G.T(X(145), Y(20.5) + 2, '偏西北，離臺灣較近', I, 12.5, 'start', 1, PP);
    return s;
  }
  const picture = (p, v, hint, mask) => { st.innerHTML = svgWrap(420, 318, p === 't' ? taiwan(v) : pacific(p, v, mask), YN[v] + '的' + D[p].name + (hint || '')) };
  function draw() {
    picture(k, y); const d = D[k], i = ix(y);
    rd.innerHTML = `<p><b>${YN[y]}的${d.name}</b>（${d.sub}）。${d.say[i]}</p><table class="ro"><tr><th>項目</th><th>正常年</th>${y ? `<th>${YN[y]}</th>` : ''}</tr>${d.rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td>${y ? `<td>${r[1 + i]}</td>` : ''}</tr>`).join('')}</table>`;
  }
  const c1 = chips(ct, [['西太平洋', 'w'], ['中太平洋', 'c'], ['東太平洋', 'e'], ['臺灣', 't']], v => { k = v; draw() }, '地方'), c2 = chips(ct, [['正常', 0], ['聖嬰', 1], ['反聖嬰', -1]], v => { y = v; draw() }, '年份'); el.insertBefore(ct, rd);      /* 按鈕和題目緊貼著圖，讀數排在最下面 */
  const show = () => { c1.mark(k); c2.mark(y); draw() }, hide = h => { c1.el.hidden = c2.el.hidden = h };
  /* 題庫：每一列各出聖嬰、反聖嬰一題；另外加東西互比、風向 */
  const BANK = []; for (const p in D) D[p].rows.forEach(r => { const t = r[4]; if (t) [1, -1].forEach((v, j) => { if (t.a[j] !== null) t.at.forEach(a => BANK.push({ p, v, g: p + r[0], t: `${YN[v]}，${a}的${t.q}和正常年相比？`, op: [[OPT[t.o][1], 1], [OPT[t.o][-1], -1], ['差不多', 0]], a: t.a[j], w: t.w[j] })) }) });
  [0, 1, -1].forEach(v => { const i = ix(v), W = D.w, E = D.e; [['海面氣壓', 'P', '東側海面較冷，氣壓通常比西側高'], ['海溫', 'T', '東側有冷水湧升，海溫比西側低']].forEach(([n, f, w]) => BANK.push({ p: 'e', v, g: 'cmp', t: `同樣是${YN[v]}，祕魯外海的${n}和印尼相比？`, op: [['比較高', 1], ['比較低', -1], ['差不多', 0]], a: Math.sign(E[f][i] - W[f][i]), w: `這題是東西互比。${w}（約 ${E[f][i]} 和 ${W[f][i]}${f === 'P' ? ' 百帕' : '°C'}）${v === 1 ? '，聖嬰年只是差距縮小' : v === -1 ? '，反聖嬰年差距更大' : ''}` })) });
  for (const p of 'wce') [0, 1, -1].forEach(v => { if (R(p, '低空風向')[1 + ix(v)] === '由東向西') BANK.push({ p, v, g: 'dir', t: `${YN[v]}，${{ e: '赤道東太平洋', w: '印尼附近赤道', c: '中太平洋' }[p]}的低空盛行風往哪裡吹？`, op: [['由東向西', 1], ['由西向東', -1]], a: 1, w: ['正常年的赤道太平洋吹東風', '聖嬰年的東風只是變弱，赤道東太平洋的風向沒有改變', '反聖嬰年的東風更強，方向不變'][ix(v)] + '。東風是從東邊來的風，由東向西吹' }) });
  const qz = document.createElement('div'); qz.className = 'quiz'; ct.append(qz); let ok = 0, all = 0, last = '';
  const btn = (t, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.textContent = t; b.onclick = f; qz.append(b) };
  function ask() {
    /* 先抽地方再抽題，四個地方出現的機會一樣；同一類不連續出現 */
    let q; do { const p = 'wcet'[Math.floor(Math.random() * 4)], l = BANK.filter(b => b.p === p); q = l[Math.floor(Math.random() * l.length)] } while (q.g === last); last = q.g;
    hide(true); rd.innerHTML = ''; picture(q.p, 0, '，作答前的提示', q.g === 'dir'); qz.innerHTML = `<p>上圖是正常年。<b>${q.t}</b></p>`; const row = document.createElement('div'); row.className = 'chips';
    q.op.forEach(([t, a]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { const yes = a === q.a, right = q.op.find(x => x[1] === q.a)[0]; all++; if (yes) ok++; hide(false); k = q.p; y = q.v; show(); qz.innerHTML = `<p>${q.t}</p><p class="${yes ? 'ok' : 'no'}"><b>${yes ? '答對了，' + right : `不是「${t}」，是「${right}」`}</b>。${q.w}。</p><p>目前答對 ${ok}／${all} 題。</p>`; btn('下一題', ask) }; row.append(b) }); qz.append(row);
  }
  qz.innerHTML = '<p>看熟了就考考自己：一次問一個地方、一個項目。</p>'; btn('開始快問快答', ask); show();
};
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
/* 第 4、5 節：海溫分層（tslayer）、溫鹽圖（tsdiagram）。
   海水密度用 UNESCO 1980 國際海水狀態方程（一大氣壓），係數和 src/figs4/temp.py 的 rho() 相同。 */
{
  const rho = (t, s = 35) => 999.842594 + 6.793952e-2 * t - 9.095290e-3 * t ** 2 + 1.001685e-4 * t ** 3 - 1.120083e-6 * t ** 4 + 6.536332e-9 * t ** 5
    + s * (.824493 - 4.0899e-3 * t + 7.6438e-5 * t ** 2 - 8.2467e-7 * t ** 3 + 5.3875e-9 * t ** 4) + s ** 1.5 * (-5.72466e-3 + 1.0227e-4 * t - 1.6546e-6 * t ** 2) + 4.8314e-4 * s * s;
  const saltAt = (d, t) => { let a = 0, b = 60; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; rho(t, m) < 1000 + d ? a = m : b = m } return a };
  const lerp = (x, X, Y) => { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1] };
  /* 單調三次內插（Fritsch–Carlson） */
  const pchip = (X, Y) => { const h = X.slice(1).map((v, i) => v - X[i]), d = h.map((w, i) => (Y[i + 1] - Y[i]) / w), m = [d[0], ...d.slice(1).map((b, i) => d[i] * b <= 0 ? 0 : 2 * d[i] * b / (d[i] + b)), d[d.length - 1]];
    return x => { let i = 0; while (i < h.length - 1 && x > X[i + 1]) i++; const t = (x - X[i]) / h[i]; return Y[i] * (1 + 2 * t) * (1 - t) ** 2 + Y[i + 1] * t * t * (3 - 2 * t) + h[i] * (m[i] * t * (1 - t) ** 2 - m[i + 1] * t * t * (1 - t)) } };

  /* ---------- 簡化的混合層模型 ----------
     表面水溫：NOAA ERSST v5，1991–2020 年北半球各緯度 2 月、8 月平均。深處水溫、風速：各緯度典型值。
     夏季在表面多一層曬熱的水（厚度尺度 28 m）。風的動能 ∝ 風速³，用來把輕的暖水往下攪，攪到能量用完，那個深度就是混合層底。 */
  const LAT = [0, 10, 20, 30, 40, 50, 60, 70], T8 = [27, 28.5, 27.8, 26.4, 22.6, 13.5, 10.9, 5.2], U2 = [5, 6.8, 7.6, 8.2, 10.2, 11.2, 10.8, 9], U8 = [5, 6.2, 6.8, 6.2, 6.6, 7.4, 7.2, 6.4],
    DEP = [0, 50, 100, 150, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000],
    BASE = [[27.8, 27, 24.5, 19, 14.5, 11.3, 9.4, 8, 6.9, 5.4, 4.5, 3, 2.3, 1.7], [27.1, 26.6, 24.3, 19.5, 15.2, 11.2, 9.2, 7.8, 6.8, 5.3, 4.5, 3, 2.3, 1.7], [24.5, 24.4, 23.2, 21.4, 19.2, 15.2, 12, 9.4, 7.6, 5.5, 4.4, 3, 2.3, 1.7], [19.1, 19.1, 19, 18.4, 17.4, 15.4, 13.2, 11, 9, 6.2, 4.6, 3, 2.3, 1.7],
      [11.6, 11.6, 11.6, 11.4, 11, 10, 8.9, 7.8, 6.8, 5.2, 4.2, 2.9, 2.2, 1.7], [5.1, 5.1, 5.1, 5.1, 5, 4.9, 4.7, 4.4, 4.1, 3.6, 3.2, 2.6, 2.1, 1.6], [2.4, 2.4, 2.4, 2.5, 2.6, 2.8, 2.9, 2.9, 2.8, 2.6, 2.4, 2.1, 1.8, 1.4], [-.2, -.2, -.1, 0, .2, .5, .6, .6, .5, .3, .1, -.2, -.4, -.6]],
    dz = 5, N = 241, Z = Array.from({ length: N }, (_, i) => i * dz);
  const mix = (t, e) => { let a = 0, b = 0, pe = 0, sum = 0; for (let k = 0; k < N; k++) { const r = rho(t[k]), last = pe, h = Z[k] + dz; a += r * dz; b += r * dz * (Z[k] + dz / 2); pe = 9.81 * (b - a * h / 2); if (pe >= e && k) { const m = sum / k; return [Z[k] + Math.min(1, Math.max(0, (e - last) / ((pe - last) || 1))) * dz, t.map((v, i) => i < k ? m : v)] } sum += t[k] } return [Z[N - 1], t.map(() => sum / N)] };
  const cache = {};
  const water = (lat, summer, wind) => {
    const key = lat + '|' + summer + '|' + wind; if (cache[key]) return cache[key];
    const i = Math.min(6, Math.floor(lat / 10)), f = lat / 10 - i, f0 = pchip(DEP, BASE[i].map((v, j) => v + (BASE[i + 1][j] - v) * f)), b = Z.map(f0), u = lerp(lat, LAT, summer ? U8 : U2), sun = a => b.map((v, k) => v + a * Math.exp(-Z[k] / 28));
    let a = 0; if (summer) { const want = lerp(lat, LAT, T8); a = want - b[0]; for (let n = 0; n < 12; n++)a += want - mix(sun(a), 9 * u ** 3)[1][0] }
    const [h, t] = mix(sun(a), 9 * (u * wind) ** 3), deep = f0(1500), stop = deep + .15 * (b[0] - deep);
    /* 斜溫層底：終年的斜溫層，取水溫已降完八成五的深度。愈往北終年的斜溫層愈淺，冬季不到 10°C 的海域漸漸只剩夏天薄薄一層 */
    const all = Math.min(1000, Z[Math.max(1, b.findIndex(v => v <= stop))]), thin = Math.max(h + 40, 28 * Math.log(Math.max(1.1, a / .5))), k = Math.min(1, Math.max(0, (b[0] - 5) / 6)), zb = Math.max(h + 40, thin + (all - thin) * k * k * (3 - 2 * k));
    return cache[key] = { h, t, u: u * wind, top: t[0], zb, layered: lerp(lat, LAT, summer ? T8 : BASE.map(r => r[0])) >= 10, seasonal: b[0] < 10 }
  };
  const metre = h => h < 60 ? Math.round(h / 5) * 5 : Math.round(h / 10) * 10;

  SIM.tslayer = function (el, o) {
    let lat = o.lat ?? 38, summer = o.summer ?? 1, wind = 1; const { st, rd, ct } = shell(el);
    const L0 = 50, R0 = 212, L1 = 274, R1 = 410, T0 = 66, B0 = 326, y = z => T0 + z / 1200 * (B0 - T0), x = t => L0 + (t + 2) / 32 * (R0 - L0), q = p => L1 + p / 70 * (R1 - L1);
    const rect = (a, b, z0, z1, c) => `<rect x="${f1(a)}" y="${f1(y(z0))}" width="${f1(b - a)}" height="${f1(y(z1) - y(z0))}" fill="${c}"/>`;
    function draw() {
      const w = water(lat, summer, wind), g = water(lat, summer ? 0 : 1, 1); let s = '';
      s += w.layered ? rect(L0, R0, 0, w.h, V('w1')) + rect(L0, R0, w.h, w.zb, V('w2')) + rect(L0, R0, w.zb, 1200, V('w3')) : rect(L0, R0, 0, 1200, V('w3'));
      s += G.P(w.t.map((t, i) => [x(t), y(Z[i])]), V('paper'), 6) + G.P(g.t.map((t, i) => [x(t), y(Z[i])]), V('ink'), 1.6, '4 4') + G.P(w.t.map((t, i) => [x(t), y(Z[i])]), V('warm'), 3.4);
      s += G.L(L0, T0, R0, T0, V('ink'), 1.4) + G.L(L0, T0, L0, B0, V('ink'), 1.4);
      [0, 10, 20, 30].forEach(t => s += G.L(x(t), T0 - 5, x(t), T0, V('ink'), 1.2) + G.T(x(t), T0 - 9, t, V('ink2'), 12));
      [0, 200, 400, 600, 800, 1000, 1200].forEach(z => s += G.L(L0 - 5, y(z), L0, y(z), V('ink'), 1.2) + G.T(L0 - 8, y(z) + 4, z, V('ink2'), 12, 'end'));
      s += G.T((L0 + R0) / 2, T0 - 27, '水溫（°C）', V('ink'), 13) + G.T((L0 + R0) / 2, 18, `北緯 ${lat}° 的剖面`, V('ink'), 14.5, 'middle', 1) + G.T(4, T0 - 27, '深度', V('ink2'), 12, 'start') + G.T(4, T0 - 11, '公尺', V('ink2'), 12, 'start');
      if (w.layered) { let p = 0; [['混合層', 0, w.h], ['斜溫層', w.h, w.zb], ['深水層', w.zb, 1200]].forEach(([n, a, b]) => { p = Math.max(p + 17, y((a + b) / 2) + 5, T0 + 9); s += G.T(243, p, n, V('ink'), 13, 'middle', 1) }) } else s += G.T(243, y(600), '不分層', V('ink'), 13, 'middle', 1);
      /* 右：從赤道到北緯 70° */
      const P = Array.from({ length: 36 }, (_, i) => [i * 2, water(i * 2, summer, wind)]).filter(r => r[1].layered), last = P[P.length - 1][0];
      const soft = P.map((r, i) => { const a = P.slice(Math.max(0, i - 2), i + 3), k = Math.min(i, 2, P.length - 1 - i), c = a.length < 2 * k + 1 ? [r] : a; return c.reduce((m, v) => m + v[1].zb, 0) / c.length });      /* 深處用十度一格的典型值，畫線前略為平滑 */
      const down = k => P.map((r, i) => [q(r[0]), y(k === 'zb' ? soft[i] : r[1].h)]);
      s += rect(L1, R1, 0, 1200, V('w3')) + G.P([[q(0), T0], ...down('zb'), [q(last), T0]], null, 0, null, V('w2'), null, 1) + G.P([[q(0), T0], ...down('h'), [q(last), T0]], null, 0, null, V('w1'), null, 1) + G.P(down('h'), V('ink2'), 1.1) + G.P(down('zb'), V('ink2'), 1.1);
      if (last < 50) s += G.T((q(last) + R1) / 2 + 1, y(620), '不分層', V('ink'), 12.5, 'middle', 0, V('w3'));
      s += G.L(q(lat), T0 - 4, q(lat), B0, V('path'), 2) + (w.layered ? G.C(q(lat), y(w.h), 4.5, V('path'), V('paper'), 1.4) : '');
      s += G.L(L1, T0, R1, T0, V('ink'), 1.4) + G.L(L1, T0, L1, B0, V('ink'), 1.4);
      [0, 20, 40, 60].forEach(p => s += G.L(q(p), T0 - 5, q(p), T0, V('ink'), 1.2) + G.T(q(p), T0 - 9, p, V('ink2'), 12));
      s += G.T((L1 + R1) / 2, T0 - 27, '緯度（°N）', V('ink'), 13) + G.T((L1 + R1) / 2, 18, '從赤道到高緯', V('ink'), 14.5, 'middle', 1);
      st.innerHTML = svgWrap(420, 334, s, `北緯 ${lat} 度${summer ? '夏' : '冬'}季的海溫剖面，以及混合層厚度隨緯度的變化`);
      const belt = lat < 6 ? '赤道無風帶' : lat < 28 ? '信風帶' : lat < 34 ? '副熱帶高壓帶' : lat < 60 ? '西風帶' : '極區附近', me = metre(w.h), ot = metre(water(lat, summer ? 0 : 1, 1).h), no = metre(water(lat, summer, 1).h);
      let m;
      if (!w.layered) m = '表面水溫不到 10°C，和深處差不多冷，看不出三層。';
      else if (wind > 1.05) m = `風比平常強，暖水被往下攪。混合層從約 ${no} 公尺變成 ${me} 公尺，表面反而變涼。`;
      else if (wind < .95) m = `風比平常弱，攪拌不深。混合層從約 ${no} 公尺變成 ${me} 公尺，暖水都留在表面。`;
      else if (lat < 6) m = summer ? '赤道風弱、四季變化小，混合層的厚度整年差不多，斜溫層也一直很明顯。夏季的中緯度剛曬出一層又薄又暖的水，混合層才會暫時比這裡薄。' : '赤道風弱，混合層薄。上面暖、下面冷，斜溫層整年都很明顯。';
      else if (w.seasonal) m = '這裡冬天表面不到 10°C，夏天才曬出薄薄一層暖水。';
      else if (summer) m = ot > me * 1.5 ? `夏季表面又暖又輕，風也比較小，混合層比冬季（約 ${ot} 公尺）薄得多。` : '低緯度四季變化小，混合層的厚度也差不多。';
      else m = me > ot * 1.5 ? `冬季表面變冷變重，風又大，混合層比夏季（約 ${ot} 公尺）厚得多。` : '低緯度四季變化小，混合層的厚度也差不多。';
      rd.innerHTML = `<p><b>${belt}，${summer ? '夏' : '冬'}季</b>：風速約 ${Math.round(w.u)} 公尺／秒，表面 ${f1(w.top)}°C${w.layered ? `，混合層約 <b>${me} 公尺</b>` : ''}。</p><p>${m}</p>`;
    }
    slider(ct, '緯度', 0, 70, 1, lat, v => v ? `北緯 ${v}°` : '赤道', v => { lat = v; draw() });
    chips(ct, [['夏季', 1], ['冬季', 0]], v => { summer = v; draw() }, '季節').mark(summer);
    slider(ct, '風力', .5, 1.5, .1, wind, v => Math.abs(v - 1) < .01 ? '和平常一樣' : `平常的 ${f1(v)} 倍`, v => { wind = v; draw() });
    draw();
  };

  SIM.tsdiagram = function (el, o) {
    const w = [{ n: '上', t: o.tu ?? 20, s: o.su ?? 34 }, { n: '下', t: o.tl ?? 10, s: o.sl ?? 34 }]; let on = 1; const { st, rd, ct } = shell(el);
    /* 圖每次重畫都會換掉，所以把手放在圖外面；手指按住時把手要一直在，瀏覽器才不會改成捲動頁面 */
    st.innerHTML = '<div style="position:relative"><div></div></div>'; const wr = st.firstChild, pic = wr.firstChild, knob = w.map(() => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;border-radius:50%;transform:translate(-50%,-50%);touch-action:none;cursor:grab'; wr.appendChild(d); return d });
    const L0 = 46, R0 = 284, T0 = 14, B0 = 276, X = s => L0 + (s - 20) / 20 * (R0 - L0), Y = t => B0 - t / 30 * (B0 - T0), lim = (v, a, b) => Math.min(b, Math.max(a, v)), col = [V('path'), V('cold')];
    const place = () => { const g = pic.firstChild; if (!g) return; const b = g.getBoundingClientRect(), a = wr.getBoundingClientRect(), z = b.width / 420; knob.forEach((d, i) => { d.style.width = d.style.height = 54 * z + 'px'; d.style.left = b.left - a.left + X(w[i].s) * z + 'px'; d.style.top = b.top - a.top + Y(w[i].t) * z + 'px' }) };
    if (window.ResizeObserver) new ResizeObserver(place).observe(wr);
    const line = d => { const p = []; for (let t = 0; t <= 30; t += 1) p.push([X(saltAt(d, t)), Y(t)]); return p };
    const ISO = []; for (let d = 8; d <= 32; d += 2) ISO.push([d, line(d)]);
    function draw() {
      const c = w.map(v => [X(v.s), Y(v.t)]), r = w.map(v => rho(v.t, v.s)), D = r[1] - r[0], id = 'ts' + (++UID); let s = '';
      /* 標籤往遠離另一點的方向放，靠邊時收回圖框裡 */
      let ux = c[0][0] - c[1][0], uy = c[0][1] - c[1][1], len = Math.hypot(ux, uy); if (len < 1) { ux = -1; uy = -1; len = Math.SQRT2 } ux /= len; uy /= len;
      const tag = [1, -1].map((k, i) => [lim(c[i][0] + k * 19 * ux, L0 + 12, R0 - 12), lim(c[i][1] + k * 19 * uy, T0 + 12, B0 - 12)]);
      if (Math.hypot(tag[0][0] - tag[1][0], tag[0][1] - tag[1][1]) < 24) { if (tag[1][1] > T0 + 44) tag[0][1] = tag[1][1] - 25; else tag[1][1] = tag[0][1] + 25 }
      s += `<defs><clipPath id="${id}"><rect x="${L0}" y="${T0}" width="${R0 - L0}" height="${B0 - T0}"/></clipPath></defs><g clip-path="url(#${id})">`;
      ISO.forEach(i => s += G.P(i[1], V('sea'), 1.1, null, 'none', .75)); const mine = line(r[0] - 1000);
      s += G.P([...mine, [R0 + 400, T0], [R0 + 400, B0]], null, 0, null, V('cold'), .13, 1) + G.P(mine, V('path'), 2.2, '7 4') + '</g>';
      [2.6, 27.4].forEach(t => ISO.forEach(([d]) => { const x = X(saltAt(d, t)), y = Y(t); if (x > L0 + 10 && x < R0 - 10 && ![...tag, ...c].some(p => Math.hypot(p[0] - x, p[1] - y) < 23)) s += G.T(x, y + 4, d, V('sea'), 11.5, 'middle', 0, V('paper')) }));
      s += G.P([[L0, T0], [R0, T0], [R0, B0]], V('rule'), 1) + G.P([[L0, T0], [L0, B0], [R0, B0]], V('ink'), 1.4);
      for (let v = 20; v <= 40; v += 5) s += G.L(X(v), B0, X(v), B0 + 5, V('ink'), 1.2) + G.T(X(v), B0 + 19, v, V('ink2'), 12);
      for (let v = 0; v <= 30; v += 10) s += G.L(L0 - 5, Y(v), L0, Y(v), V('ink'), 1.2) + G.T(L0 - 8, Y(v) + 4, v, V('ink2'), 12, 'end');
      s += G.T((L0 + R0) / 2, B0 + 39, '鹽度（‰）', V('ink'), 13) + `<text transform="translate(14 ${(T0 + B0) / 2}) rotate(-90)" fill="${V('ink')}" font-size="13" text-anchor="middle">水溫（°C）</text>`;
      s += G.L(...c[0], ...c[1], V('ink2'), 1.2, '2 3');
      w.forEach((v, i) => s += G.L(...c[i], ...tag[i], col[i], 2) + G.C(...c[i], 6, col[i], V('paper'), 1.6) + `<g style="pointer-events:none">` + G.C(...tag[i], 10.5, col[i], i === on ? V('ink') : V('paper'), i === on ? 2 : 1.4) + G.T(tag[i][0], tag[i][1] + 4.6, v.n, V('paper'), 13, 'middle', 1) + '</g>');
      /* 右：水柱。顏色是溫度，點的數目是鹽度 */
      const bx = 308, bw = 102, bh = 88, by = [40, 40 + bh];
      w.forEach((v, i) => { const warm = v.t >= 15; s += `<rect x="${bx}" y="${by[i]}" width="${bw}" height="${bh}" fill="${V('paper')}"/><rect x="${bx}" y="${by[i]}" width="${bw}" height="${bh}" fill="${V(warm ? 'warm' : 'cold')}" opacity="${f1(.1 + Math.abs(v.t - 15) / 15 * .5)}"/>`; let k = 5 + i * 91; for (let n = 0; n < Math.round(v.s); n++) { k = (k * 73 + 41) % 997; const a = bx + 5 + k % (bw - 10); k = (k * 73 + 41) % 997; s += G.C(a, by[i] + 5 + k % (bh - 10), 1.5, V('ink'), null, 0, null, .55) } s += G.T(bx + bw / 2, by[i] + 37, v.n + '層', V('ink'), 14, 'middle', 1, V('paper')) + G.T(bx + bw / 2, by[i] + 57, r[i].toFixed(1), V('ink'), 15, 'middle', 1, V('paper')) });
      s += G.L(bx, by[1], bx + bw, by[1], V('ink'), 1.6, Math.abs(D) < .05 ? '3 4' : null) + G.P([[bx, 40], [bx, 40 + 2 * bh], [bx + bw, 40 + 2 * bh], [bx + bw, 40]], V('ink'), 1.6) + G.T(bx + bw / 2, 28, '密度 kg/m³', V('ink2'), 12);
      if (D < -.05) s += G.PA([[bx + 14, by[1] - 26], [bx + 11, by[1]], [bx + 14, by[1] + 26]], V('path'), 3, null, 10) + G.PA([[bx + bw - 14, by[1] + 26], [bx + bw - 11, by[1]], [bx + bw - 14, by[1] - 26]], V('path'), 3, null, 10);
      s += G.T(bx + bw / 2, 240, D > .05 ? '穩定' : D < -.05 ? '不穩定' : '沒有阻力', D < -.05 ? V('path') : V('ink'), 16, 'middle', 1) + G.T(bx + bw / 2, 259, D > .05 ? '不容易混合' : D < -.05 ? '上下翻動對流' : '一推就會混合', V('ink2'), 13);
      pic.innerHTML = svgWrap(420, 322, s, '溫鹽圖上的上層水與下層水，以及它們疊成的水柱');
      place();
      const r1 = v => Math.round(v * 10) / 10, a = r1(rho(w[1].t, w[0].s) - r[0]), b = r1(r1(D) - a), sg = v => (Math.abs(v) < .05 ? '0' : (v > 0 ? '＋' : '−') + Math.abs(v).toFixed(1));
      rd.innerHTML = `<p><b>${D > .05 ? `穩定，下層重 ${D.toFixed(1)} kg/m³` : D < -.05 ? `不穩定，下層反而輕 ${(-D).toFixed(1)} kg/m³` : '上下一樣重'}</b>。其中溫度造成 ${sg(a)}，鹽度造成 ${sg(b)}。</p><p>${D > .05 ? '下層落在紅虛線的右下方，比上層重。差得愈多，愈不容易上下混合。' : D < -.05 ? '下層落在紅虛線的左上方，比上層輕。上層會沉下去，和下層混在一起。' : '下層剛好落在紅虛線上，和上層一樣重，風一吹就能混合。'}</p>`;
    }
    const pre = chips(ct, [['A', [20, 30, 10, 30]], ['B', [10, 30, 20, 30]], ['C', [10, 30, 10, 30]], ['D', [10, 35, 10, 25]], ['E', [10, 25, 10, 35]]].map(([k, v]) => [k, v]), v => { [w[0].t, w[0].s, w[1].t, w[1].s] = v; sync(); draw() }, '108 學測');
    const pick = chips(ct, [['上層', 0], ['下層', 1]], v => { on = v; sync(); draw() }, '調整'); pick.mark(on);
    const st1 = slider(ct, '水溫', 0, 30, .5, w[on].t, v => f1(v) + '°C', v => { w[on].t = v; pre.mark(null); draw() }), st2 = slider(ct, '鹽度', 20, 40, .5, w[on].s, v => f1(v) + '‰', v => { w[on].s = v; pre.mark(null); draw() });
    const sync = () => { st1.set(w[on].t); st2.set(w[on].s); pick.mark(on) };
    /* 直接在圖上拖曳 */
    let drag = null; const at = e => { const b = pic.firstChild.getBoundingClientRect(), k = 420 / b.width; return [(e.clientX - b.left) * k, (e.clientY - b.top) * k] };
    wr.addEventListener('pointerdown', e => { const p = at(e), d = w.map(v => Math.hypot(X(v.s) - p[0], Y(v.t) - p[1])), i = d[0] < d[1] ? 0 : 1; if (d[i] > 28) return; drag = i; on = i; sync(); draw(); try { wr.setPointerCapture(e.pointerId) } catch (x) { } e.preventDefault() });
    wr.addEventListener('pointermove', e => { if (drag === null) return; const p = at(e); w[drag].s = Math.round(lim(20 + (p[0] - L0) / (R0 - L0) * 20, 20, 40) * 2) / 2; w[drag].t = Math.round(lim((B0 - p[1]) / (B0 - T0) * 30, 0, 30) * 2) / 2; pre.mark(null); sync(); draw() });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => wr.addEventListener(n, () => { drag = null }));
    draw();
  };
}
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
/* ===== 波浪靠岸。線性波色散關係 ω²＝gk·tanh(kh) 算波長與波速；波高用能量通量守恆 H²·cg＝定值；波高超過 0.78 倍水深就碎。
   海嘯週期取 18 分鐘（深 4000 m 時波長約 213 km）。畫面的水深取 1/p 次方壓縮，海底才會是一條直線；波高也放大過。 ===== */
SIM.wavebeach=function(el,o){
 const g=9.8,K={wind:{n:'風浪',T:8,H:1,hm:80,p:2,N:5.2,a:19,q:1.5},swell:{n:'湧浪',T:14,H:1,hm:200,p:2,N:4.6,a:19,q:1.5},tsu:{n:'海嘯',T:1080,H:.5,hm:4000,p:3,N:3.6,a:9,q:.85}};
 let kind=o.kind??'swell',u=o.u??.7,t=0,memo={};const{st,rd,ct}=shell(el);
 const W=420,X0=0,X1=404,y0=86,D=116;
 const wn=(T,h)=>{const w=2*Math.PI/T;let k=Math.max(w*w/g,w/Math.sqrt(g*h));for(let i=0;i<30;i++){const q=Math.tanh(k*h);k-=(g*k*q-w*w)/(g*(q+k*h*(1-q*q)))}return k};
 const at=(m,h)=>{const k=wn(m.T,h),c=2*Math.PI/m.T/k,x=2*k*h,cg=c/2*(1+(x>300?0:x/Math.sinh(x)));return{k,c,cg,L:2*Math.PI/k}};
 const dep=(m,v)=>m.hm*(1-v)**m.p;
 /* 一種波浪只要算一次：每半個像素的相位與波高倍率、開始碎的位置 */
 function prep(key){if(memo[key])return memo[key];const m=K[key],ref=at(m,m.hm),n=(X1-X0)*2-8,ph=[0],r=[1];let sum=0,ib=null;for(let i=1;i<=n;i++){const v=i/((X1-X0)*2),h=dep(m,v),a=at(m,h);sum+=a.k;ph.push(sum);r.push(Math.sqrt(ref.cg/a.cg));if(ib===null&&m.H*r[i]>=.78*h)ib=i}const s=m.N*2*Math.PI/ph[ib];return memo[key]={m,ref,ph:ph.map(q=>q*s),r,ib,n}}
 const num=v=>v>=100?Math.round(v).toString():v>=10?(Math.round(v*10)/10).toString():(Math.round(v*100)/100).toString();
 const dm=v=>v>=10?Math.round(v).toString():f1(v);
 const len=L=>L>=1000?num(L/1000)+' km':num(L)+' m';
 function draw(){
  const q=prep(kind),{m,ref}=q,top=[],Hp=i=>{const j=Math.min(i,q.ib);let H=m.a*q.r[j]**m.q;if(i>q.ib)H*=(1-i/((X1-X0)*2))/(1-q.ib/((X1-X0)*2))*.8;return H};
  const eta=i=>{const rr=Math.max(0,Math.min(1,(i/q.ib-.45)/.55)),e=((1+Math.cos(q.ph[i]-t*2*Math.PI))/2)**(1+rr*1.6),mean=.5/(1+rr*1.6)**.62;return Hp(i)*(e-mean)};
  for(let i=0;i<=q.n;i++)top.push([X0+i/2,y0-eta(i)]);
  const bed=v=>y0+D*(1-v),cs=[[0,y0+D],[X1,y0],[W,y0-6]];
  let s=G.P([...top,[X1,y0],[0,y0+D]],null,0,null,V('w2'),null,1)+G.P([...cs,[W,y0+D+14],[0,y0+D+14]],null,0,null,V('sand'),null,1)+G.P(top,V('sea'),2.2);
  const xb=X0+q.ib/2;s+=G.L(xb,24,xb,y0-26,V('path'),1.4,'4 3')+G.T(xb,18,'碎浪',V('path'),13.5,'middle',1);
  if(kind!=='tsu'){const vd=1-(ref.L/2/m.hm)**(1/m.p),xd=vd*X1;s+=G.L(xd,y0+22,xd,bed(vd),V('ink2'),1.2,'4 4')+G.T(xd+6,y0+D+6,'由此往右，海底開始影響波浪',V('ink'),12.5,'start')}
  else s+=G.T(14,y0+D+6,'波長遠大於水深，整段都受海底影響',V('ink'),12.5,'start');
  s+=G.A(12,24,72,24,V('sea'),2.4,null,10)+G.T(80,29,'波浪前進',V('sea'),13.5,'start',1);
  /* 觀察點 */
  const i=Math.round(u*(X1-X0)*2),x=X0+i/2,h=dep(m,u),a=at(m,h),br=i>=q.ib,H=br?.78*h:m.H*q.r[i],yy=y0-eta(i);
  s+=G.L(x,56,x,bed(u),V('ink'),1.5)+G.C(x,yy,5,V('path'),V('paper'),1.5);const lab='水深 '+dm(h)+' m',by=Math.abs(x-xb)<46,lx=by?Math.min(x,xb)-6:Math.max(48,x);s+=G.T(lx,yy<62?40:50,lab,V('ink'),13.5,by?'end':'middle',1,V('paper'));
  /* 和外海比較 */
  const Y=y0+D+42,rows=[['波速',a.c/ref.c,num(a.c*3.6)+' km/h'],['波長',a.L/ref.L,len(a.L)],['波高',H/m.H,num(H)+' m'],['週期',1,kind==='tsu'?'18 分鐘':m.T+' 秒']];
  s+=G.T(48,Y-10,'和外海比',V('ink2'),12.5,'start')+G.L(118,Y-4,118,Y+92,V('ink2'),1.1,'3 3')+G.T(118,Y-10,'100%',V('ink2'),12);
  rows.forEach(([n,v,x2],j)=>{const yb=Y+4+j*23,w=Math.min(170,70*v);s+=G.T(6,yb+13,n,V('ink'),14,'start',1)+`<rect x="48" y="${yb+2}" width="${f1(w)}" height="13" fill="${n==='波高'?V('path'):n==='週期'?V('ink2'):V('sea')}"/>`+(70*v>170?G.L(204,yb-1,210,yb+18,V('paper'),3):'')+G.T(236,yb+13,x2,V('ink'),14,'start')+G.T(414,yb+13,Math.round(v*100)+'%',V('ink'),14,'end')});
  st.innerHTML=svgWrap(W,Y+98,s,'波浪由外海傳到岸邊的剖面，以及觀察點的波速、波長、波高、週期');
  const deep=kind!=='tsu'&&h>ref.L/2,pc=v=>Math.round(v*100)+'%';
  rd.innerHTML=`<p><b>${m.n}，水深 ${dm(h)} m</b>。${br?'波高已經接近水深，波峰衝得比底部快，浪碎掉了，能量在這裡放出來。':deep?`水深大於半個波長（${num(ref.L/2)} m），海底影響不到它，各項都和外海一樣。`:`${kind==='tsu'?'':'水深小於外海波長的一半，海底已經影響到它。'}波速剩外海的 ${pc(a.c/ref.c)}，波長也剩 ${pc(a.L/ref.L)}，${H>m.H*1.03?`波高變成 <b>${num(H/m.H)} 倍</b>`:H<m.H*.97?`波高是 ${num(H/m.H)} 倍（剛進淺水時會先略降，靠近岸邊才明顯變高）`:'波高和外海差不多'}。`}週期一直是 ${kind==='tsu'?'18 分鐘':m.T+' 秒'}。</p>`;
 }
 const c=chips(ct,[['風浪 8 秒','wind'],['湧浪 14 秒','swell'],['海嘯 18 分鐘','tsu']],v=>{kind=v;s1.set(u);draw()});c.mark(kind);
 const s1=slider(ct,'觀察點（往右愈靠岸）',0,.96,.01,u,v=>'水深 '+dm(dep(K[kind],v))+' m',v=>{u=v;draw()});
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)playBtn(ct,dt=>{t=mod(t+dt/2.6,1);draw()});
 draw();
};

/* ===== 折射。波速 c＝√(gh)，外海以週期 10 秒的深水波速 15.6 m/s 為上限；沿波向線積分 dθ/dt＝−(∂c/∂x·cosθ＋∂c/∂y·sinθ)。
   畫面 1 px 相當於水深加 0.11 m。波峰線是「同一時刻」各波向線走到的位置連起來。 ===== */
SIM.refract=function(el,o){
 let kind=o.kind??'cape',th=o.th??0;const{st,rd,ct}=shell(el),W=420,Hh=300,ys=74,c0=15.6,hp=c0*c0/9.8/ .11;/* 超過 hp 像素就是深水 */
 const cst=x=>ys+(kind==='cape'?36*Math.cos(2*Math.PI*(x-210)/260):0);
 const dp=(x,y)=>Math.max(.8,y-ys-(kind==='cape'?36*Math.cos(2*Math.PI*(x-210)/260)*Math.exp(-Math.max(0,y-ys)/95):0));
 const cc=(x,y)=>Math.sqrt(9.8*.11*Math.min(hp,dp(x,y)));
 function ray(x,y,a){const p=[[x,y]],dt=.55;for(let i=0;i<520&&dp(x,y)>1.6&&x>-600&&x<1000;i++){const v=cc(x,y),cx=(cc(x+1,y)-cc(x-1,y))/2,cy=(cc(x,y+1)-cc(x,y-1))/2;x+=dt*v*Math.sin(a);y-=dt*v*Math.cos(a);a-=dt*(cx*Math.cos(a)+cy*Math.sin(a));p.push([x,y])}return{p,a,dt,hit:dp(x,y)<=1.6}}
 function draw(){
  const a0=th*RAD,gap=26,sub=4,yb=304,rays=[];for(let i=-80;i<=145;i++){const x=i*gap/sub+(210%(gap/sub));const r=ray(x,yb,a0);r.t0=x*Math.sin(a0)/c0;r.main=mod(i,sub)===0;rays.push(r)}
  let s=`<rect width="${W}" height="${Hh}" fill="${V('w1')}"/>`;const cl='rf'+(++UID),shal=[];for(let x=0;x<=W;x+=6){let y=30;while(y<299&&dp(x,y)<60)y++;shal.push([x,y])}
  s+=G.P([...shal,[W,0],[0,0]],null,0,null,V('w2'),null,1);
  const T0=Math.min(...rays.map(r=>r.t0)),step=4.2;for(let k=0;k<80;k++){const tm=T0+k*step;let ln=[];const fl=()=>{if(ln.length>1)s+=G.P(ln,V('sea'),1.3,null,'none',.75);ln=[]};rays.forEach(r=>{const j=(tm-r.t0)/r.dt;if(j>=0&&j<r.p.length-1){const f=Math.floor(j),e=j-f,q=[r.p[f][0]+(r.p[f+1][0]-r.p[f][0])*e,r.p[f][1]+(r.p[f+1][1]-r.p[f][1])*e];if(q[0]>-40&&q[0]<W+40)ln.push(q);else fl()}else fl()});fl()}
  const g=[];for(let x=0;x<=W;x+=5)g.push([x,cst(x)]);s+=G.P([...g,[W,0],[0,0]],null,0,null,V('land'),null,1)+G.P(g,V('ink'),1.8);
  rays.filter(r=>r.main&&r.p.some(q=>q[0]>0&&q[0]<W&&q[1]<Hh)).forEach(r=>{const p=r.p.filter((q,i)=>i%3===0);p.push(r.p[r.p.length-1]);s+=r.hit?G.PA(p,V('path'),1.7,null,8):G.P(p,V('path'),1.7)});
  s=`<defs><clipPath id="${cl}"><rect width="${W}" height="${Hh}"/></clipPath></defs><g clip-path="url(#${cl})">${s}</g>`;
  if(kind==='cape')s+=G.T(210,58,'岬角',V('ink'),15,'middle',1)+G.T(80,22,'海灣',V('ink'),15,'middle',1)+G.T(340,22,'海灣',V('ink'),15,'middle',1);else s+=G.T(210,44,'平直海岸',V('ink'),15,'middle',1);
  s+=G.T(8,290,'藍線：波峰線',V('sea'),13,'start',1,V('w1'))+G.T(412,290,'紅線：波浪前進方向',V('path'),13,'end',1,V('w1'));
  st.innerHTML=svgWrap(W,Hh,s,'波浪折射的俯視圖，陸地在上、海在下');
  const side=th>0?'左':'右';
  if(kind==='flat'){const near=Math.asin(Math.sqrt(9.8*2)/c0*Math.sin(Math.abs(a0)))/RAD;rd.innerHTML=th===0?'<p><b>波浪正對著海岸來</b>。前進方向本來就垂直海岸，所以一路不轉彎。</p>':`<p>外海的波浪從<b>${side}前方</b>來，和海岸的垂直線夾 ${Math.abs(th)}°；到了水深 2 公尺的地方，只剩約 <b>${Math.round(near)}°</b>。前進方向愈來愈接近垂直海岸，波峰線愈來愈接近平行海岸。</p>`}
  else{const arc=(a,b)=>{let L=0;for(let x=a;x<b;x+=2)L+=Math.hypot(2,cst(x+2)-cst(x));return L},cnt=(a,b)=>rays.filter(r=>{const e=r.p[r.p.length-1];return r.hit&&e[0]>=a&&e[0]<b}).length/arc(a,b),cape=cnt(170,250),bay=(cnt(40,120)+cnt(300,380))/2;rd.innerHTML=`<p>紅線在外海間隔相等，代表能量平均分布。靠岸後紅線往<b>岬角</b>擠，在<b>海灣</b>散開：同樣長的一段海岸，岬角前端收到的能量大約是海灣的 <b>${f1(cape/bay)} 倍</b>${th===0?'':`。就算波浪從${side}前方來，岬角還是最集中`}。</p>`}
 }
 const c=chips(ct,[['岬角與海灣','cape'],['平直海岸','flat']],v=>{kind=v;draw()});c.mark(kind);
 slider(ct,'外海波浪從哪裡來',-50,50,5,th,v=>v===0?'正前方':(v>0?'左':'右')+`前方 ${Math.abs(v)}°`,v=>{th=v;draw()});
 draw();
};

/* ===== 突堤效應。單線模型：沿岸輸沙 Q＝E·(a0＋繞射角−∂y/∂x)，海岸線 ∂y/∂t＝−∂Q/∂x；連岸的堤擋住沙，Q＝0。
   離岸堤後方波浪變弱（E 變小），波浪由兩端繞進堤後（繞射角）。時間與距離只是示意。 ===== */
SIM.jetty=function(el,o){
 let kind=o.kind??'groin',dir=o.dir??1,yr=o.yr??10,quiz=false;const{st,rd,ct}=shell(el),W=420,Hh=236,base=84,N=211,dx=2;
 function shore(){
  const wall=i=>kind==='groin'?i===105:kind==='river'&&i>=88&&i<=107,off=kind==='off',a0=dir*(off?.32:.6),y=new Array(N).fill(0),E=new Array(N).fill(1),al=new Array(N).fill(0);
  if(off)for(let i=0;i<N;i++){const u=(i*dx+1-210)/56;E[i]=1-.8*Math.exp(-(u**4));al[i]=-.9*u*Math.exp(-u*u)}
  const dt=1.6,n=Math.round(yr*(off?95:62)/dt);for(let k=0;k<n;k++){let p=0;for(let i=0;i<N-1;i++){const q=wall(i)?0:E[i]*(a0+al[i]-(y[i+1]-y[i])/dx);if(i>0)y[i]-=dt*(q-p)/dx;p=q}}
  return y.map((v,i)=>[i*dx,base+v])}
 function draw(){
  const ln=shore(),cl='jt'+(++UID);let s=`<rect width="${W}" height="${Hh}" fill="${V('w1')}"/>`;
  /* 波峰線與前進方向：波浪往上（向岸），dir＝1 時由左前方來 */
  if(!quiz){const a=dir*35*RAD;for(let k=-1;k<9;k++){const x=k*56+20,y=214,ux=Math.cos(a)*26,uy=Math.sin(a)*26;s+=G.L(x-ux,y-uy,x+ux,y+uy,V('sea'),1.5,null,.7)}
   const x=dir===1?52:dir===-1?368:52;s+=G.A(x-Math.sin(a)*30,196+Math.cos(a)*30,x+Math.sin(a)*24,196-Math.cos(a)*24,V('path'),4.5,null,14)+G.T(dir===-1?348:dir?92:64,190,'波浪',V('path'),14,dir===-1?'end':'start',1,V('w1'));
   if(dir)s+=dir===1?G.A(18,130,100,130,V('warm'),5,null,14)+G.T(18,152,'沿岸流',V('warm'),14,'start',1,V('w1')):G.A(402,130,320,130,V('warm'),5,null,14)+G.T(402,152,'沿岸流',V('warm'),14,'end',1,V('w1'))}
  s+=G.P([...ln,[W,0],[0,0]],null,0,null,V('sand'),null,1);
  const lab=[];[[1,'sun','堆積'],[-1,'w3','侵蝕']].forEach(([sg,col,nm])=>{let seg=[],best=null;const fl=()=>{if(seg.length>3){s+=G.P([[seg[0][0],base],...seg,[seg[seg.length-1][0],base]],null,0,null,V(col),null,1);const pk=seg.reduce((a,b)=>Math.abs(b[1]-base)>Math.abs(a[1]-base)?b:a);if(Math.abs(pk[1]-base)>3.5)lab.push([seg.reduce((a,q)=>a+q[0]*Math.abs(q[1]-base),0)/seg.reduce((a,q)=>a+Math.abs(q[1]-base),0),nm])}seg=[]};ln.forEach(q=>{(q[1]-base)*sg>.5?seg.push(q):fl()});fl()});
  if(kind==='river')s+=`<rect x="179" y="0" width="34" height="${base+30}" fill="${V('w2')}"/>`+G.T(196,16,'河',V('ink'),13);
  s+=`<rect width="${kind==='river'?177:W}" height="18" fill="${V('land')}"/>`+(kind==='river'?`<rect x="215" width="205" height="18" fill="${V('land')}"/>`:'');
  const w=p=>G.P(p,V('ink'),8).replace('stroke-linecap="round"','stroke-linecap="butt"');
  const half=kind==='river'?[ln.filter(q=>q[0]<=177),ln.filter(q=>q[0]>=215)]:kind==='groin'?[ln.filter(q=>q[0]<=210),ln.filter(q=>q[0]>=212)]:[ln];half.forEach(q=>s+=G.P(q,V('ink'),1.7));
  s+=G.L(0,base,W,base,V('ink2'),1.3,'5 4');
  if(kind==='groin')s+=w([[211,30],[211,150]]);if(kind==='river')s+=w([[177,52],[177,138]])+w([[215,52],[215,138]]);if(kind==='off')s+=w([[158,150],[262,150]]);
  if(!quiz)lab.forEach(([x,nm])=>{const sd=nm==='堆積'?44:114,wl=kind==='groin'?[211,211]:kind==='river'?[177,215]:null;if(wl)x=x<196&&kind==='river'||x<211&&kind==='groin'?Math.min(x,wl[0]-26):Math.max(x,wl[1]+28);s+=G.T(Math.max(20,Math.min(400,x)),kind==='off'&&nm==='堆積'?56:kind==='off'?66:sd===44?56:118,nm,nm==='堆積'?V('ink'):V('path'),14.5,'middle',1,nm==='堆積'||kind==='off'?V('sand'):V('w1'))});
  s=`<defs><clipPath id="${cl}"><rect width="${W}" height="${Hh}"/></clipPath></defs><g clip-path="url(#${cl})">${s}</g>`;
  st.innerHTML=svgWrap(W,Hh,s,'海岸平面圖，上方是陸地，虛線是原來的海岸線');
  if(quiz){rd.innerHTML='';return}
  const A=dir===1?'左':'右',B=dir===1?'右':'左',nm={groin:'連岸堤',river:'河口堤',off:'離岸堤',none:'沒有堤'}[kind];let m;
  if(kind==='none')m=dir?`沙一路往${B}送。每一段海岸送進來和送出去的沙一樣多，海岸線不變。`:'浪正面來，沒有沿岸流，海岸線不變。';
  else if(yr===0)m='剛蓋好，海岸線還沒有變化。把年數往右拉。';
  else if(kind==='off')m=dir?`堤的後面浪變弱，沙搬不動就堆下來；沿岸流到了${B}側少了沙，那一段開始侵蝕。`:'堤的後面浪變弱，沙從兩側聚過來，海岸往堤的方向長出去；兩旁被抽走沙，稍微後退。';
  else m=dir?`沿岸流往${B}，沙被堤擋在<b>${A}側</b>（來向），所以${A}側堆積；<b>${B}側</b>（去向）等不到沙，持續侵蝕。`:'浪正面來，幾乎沒有沿岸流，兩側海岸線沒什麼變化。突堤效應要有沿岸流才會發生。';
  rd.innerHTML=`<p><b>${nm}${kind==='none'?'':`，蓋好約 ${yr} 年`}</b>。${m}</p>`;
 }
 const c1=chips(ct,[['連岸堤','groin'],['河口堤','river'],['離岸堤','off'],['不蓋堤','none']],v=>{kind=v;draw()},'堤');c1.mark(kind);
 const c2=chips(ct,[['左前方',1],['正前方',0],['右前方',-1]],v=>{dir=v;draw()},'波浪來自');c2.mark(dir);
 const s1=slider(ct,'蓋好之後',0,15,1,yr,v=>v?`約 ${v} 年`:'剛蓋好',v=>{yr=v;draw()});
 const qz=document.createElement('div');qz.className='quiz';ct.append(qz);
 const go=x=>{const b=document.createElement('button');b.type='button';b.className='go';b.textContent=x;b.onclick=start;qz.append(b)};
 function start(){kind=Math.random()<.5?'groin':'river';dir=Math.random()<.5?1:-1;yr=6+Math.floor(Math.random()*10);quiz=true;draw();[c1.el,c2.el,s1.el].forEach(x=>x.hidden=true);
  qz.innerHTML='<p>黃色是新堆的沙，深色是被侵蝕的沙灘。這裡的沿岸流往哪個方向流？</p>';const r=document.createElement('div');r.className='chips';[['往左',-1],['往右',1]].forEach(([x,v])=>{const b=document.createElement('button');b.type='button';b.textContent=x;b.onclick=()=>{quiz=false;[c1.el,c2.el,s1.el].forEach(e=>e.hidden=false);c1.mark(kind);c2.mark(dir);s1.set(yr);draw();const A=dir===1?'左':'右',B=dir===1?'右':'左';qz.innerHTML=`<p class="${v===dir?'ok':'no'}"><b>${v===dir?'答對了':'是往'+B}</b>。${A}側堆積，代表沙從${A}邊來；${B}側侵蝕，是沙要去的方向。所以沿岸流往${B}。</p>`;go('再出一題')};r.append(b)});qz.append(r)}
 qz.innerHTML='<p>反過來想：只看海岸線，猜沿岸流的方向。</p>';go('隨機出題');draw();
};
