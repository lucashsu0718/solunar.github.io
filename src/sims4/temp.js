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
