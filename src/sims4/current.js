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
