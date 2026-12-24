/* 靠近看、比一比：四個地方、三種年份。
   文字和數字只有一份，寫在 55-ensolab.html 的四張表（沒有 JavaScript 時直接看表）；這裡讀表，做成可以切換的畫面。 */
Tides.add(() => {
  const lab = document.querySelector('.ensolab-lab'), cmp = document.querySelector('.ensolab-cmp'); if (!lab || !cmp) return;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], YEAR = ['正常年', '聖嬰年', '反聖嬰年'];

  /* ---------- 讀表：T.w.rows['氣壓'][1] 是西太平洋聖嬰年的氣壓那一格 ---------- */
  const tables = $$('.ensolab-t', cmp), T = {};
  tables.forEach(t => {
    const rows = {}; $$('tbody tr', t).forEach(r => { rows[$('th', r).textContent] = $$('td', r) });
    T[t.dataset.p] = { name: $('caption b', t).textContent, sub: $('caption span', t).textContent, say: rows['一句話'].map(c => c.textContent), rows }; delete rows['一句話'];
    /* 手機版把表格排成格線，有些瀏覽器會因此不再把它當表格念出來，角色要自己補 */
    [['table', [t]], ['rowgroup', $$('thead,tbody,tfoot', t)], ['row', $$('tr', t)], ['columnheader', $$('thead th', t)], ['rowheader', $$('th[scope=row]', t)], ['cell', $$('td', t)]].forEach(([k, l]) => l.forEach(e => e.setAttribute('role', k)));
  });
  const P = Object.keys(T), at = { p: 'w', y: 0 };
  /* 表頭的縮圖也畫上雲和風，從大地圖複製過來 */
  const over = $$('.ensolab-over', lab); $$('.ensolab-mini', cmp).forEach((m, i) => m.firstChild.append(over[i % 3].cloneNode(true)));

  /* ---------- 小圖示：晴雨、氣壓計、風、溫度計。氣壓計和溫度計多畫一筆「平常在哪裡」 ---------- */
  const num = c => parseFloat($('small', c).textContent.replace(/[^\d.]/g, '')), path = (c, d, o = '') => `<path class="ensolab-${c}" d="${d}" ${o}/>`, use = (n, o = '') => `<use href="#ensolab-${n}" ${o}/>`;
  const RAIN = { w: [3, 1, 4], c: [1, 3, 0], e: [0, 3, 0], t: [2, 4, 2] };
  const sky = k => `<g transform="translate(0 -4)">${k ? (k === 1 ? use('sun', 'x="13" y="-9"') : '') + use('cloud') + path('d', Array.from({ length: k }, (_, i) => `M${29.5 + (i - (k - 1) / 2) * 8} 41l-3 9`).join('')) : use('sun')}</g>`;
  const dial = (v, v0) => { const pt = (v, r) => { const a = (v - 1012) * 14 * Math.PI / 180; return `${(28 + r * Math.sin(a)).toFixed(1)} ${(34 - r * Math.cos(a)).toFixed(1)}` }; return path('g', 'M9 41A20 20 0 1 1 47 41') + (v === v0 ? '' : path('a', `M${pt(v0, 20)}A20 20 0 0 ${+(v > v0)} ${pt(v, 20)}`)) + path('n', `M28 34L${pt(v, 13)}`) + '<circle class="ensolab-hub" cx="28" cy="34" r="3.4"/>' };
  const arrow = (a, b, y, w, dash) => { const k = Math.sign(a - b), h = 4 + 3.4 * w, o = `stroke-width="${1.7 + 1.7 * w}"`; return path('n', `M${a} ${y}H${b + k}`, o + (dash ? ' stroke-dasharray="3.5 5.5"' : '')) + path('n', `M${b + k * h} ${y - h}L${b} ${y}L${b + k * h} ${y + h}`, o) };
  const blow = (p, y) => y === 1 && p === 'w' ? arrow(48, 18, 18, .4) + arrow(8, 44, 38, .7, 1) : y === 1 && p === 'c' ? arrow(54, 34, 28, .8) + arrow(2, 22, 28, .8, 1) : [arrow(50, 6, 28, 1), arrow(46, 14, 28, .4), arrow(52, 4, 28, 2)][y];
  const tube = (f, f0, c) => { const Y = f => (37 - 27 * f).toFixed(1); return `<rect class="ensolab-tube" x="22.5" y="4" width="11" height="44" rx="5.5"/><circle class="ensolab-f ${c}" cx="28" cy="44" r="8.5"/>` + path(`f ${c}`, `M25 44V${Y(f)}a3 3 0 0 1 6 0V44Z`) + (f === f0 ? '' : path('t0', `M38 ${Y(f0)}h8`)) };
  const heat = v => v >= 28 ? 'ensolab-warm' : v <= 24 ? 'ensolab-cold' : '';      /* 和地圖同一套顏色：28°C 以上橘、24°C 以下藍 */
  const ICON = {
    '天氣': (p, y) => sky(RAIN[p][y]), '春雨': (p, y) => sky(RAIN.t[y]), '低空風向': blow, '氣壓': (p, y, c) => dial(num(c[y]), num(c[0])),
    '海溫': (p, y, c) => tube((num(c[y]) - 16) / 15, (num(c[0]) - 16) / 15, heat(num(c[y]))), '冬天氣溫': (p, y) => tube([.5, .78, .26][y], .5, ''),
    '東北季風': (p, y) => `<g transform="rotate(-40 28 28)">${[arrow(50, 6, 28, 1), arrow(46, 14, 28, .4), arrow(52, 4, 28, 2)][y]}</g>`,
    '颱風生成處': (p, y) => use('ty', 'x="9" y="0" width="44" height="44"')
  };

  /* ---------- 十二張讀數，每個地方、每種年份各一張 ---------- */
  const BIG = p => p === 't' ? ['冬天氣溫', '東北季風', '春雨', '颱風生成處'] : ['天氣', '氣壓', '低空風向', '海溫'], read = $('.ensolab-read', lab), panel = {};
  for (const p of P) YEAR.forEach((year, y) => {
    const { name, say, rows } = T[p], big = BIG(p), d = document.createElement('div');
    /* 東風的強弱併進風向那一格：方向沒變、風力變了，是最容易漏看的地方 */
    const east = c => y ? `<em class="${c.className}">東風${$('b', c).textContent}</em>` : `<small>東風${$('b', c).textContent}</small>`;
    const body = k => k === '低空風向' ? rows[k][y].innerHTML.replace('<small>吹東風</small>', '').replace(/(<small>|$)/, east(rows['東風'][y]) + '$1') : rows[k][y].innerHTML;
    const item = k => `<div class="${rows[k][y].className}"><dt>${k}</dt><dd>${body(k)}</dd>${big.includes(k) ? `<svg viewBox="0 0 56 56" aria-hidden="true" class="ensolab-i">${ICON[k](p, y, rows[k])}</svg>` : ''}</div>`;
    d.className = 'ensolab-panel'; d.dataset.y = y; d.innerHTML = `<div class="ensolab-head"><h3><span>${year}</span>的<wbr>${name}</h3><p class="ensolab-say">${say[y]}</p></div><dl class="ensolab-big">${big.map(item).join('')}</dl><dl class="ensolab-small">${Object.keys(rows).filter(k => !big.includes(k) && k !== '東風').map(item).join('')}</dl>`;
    read.append(d); panel[p + y] = d;
  });

  /* ---------- 單選鈕：方向鍵移動並選取，Tab 只停在選到的那一顆 ---------- */
  function radio(box, pick) {
    const b = $$('[role=radio]', box);
    box.addEventListener('click', e => { const i = b.indexOf(e.target.closest('[role=radio]')); if (i >= 0) pick(i) });
    box.addEventListener('keydown', e => { const i = b.indexOf(e.target), to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: b.length - 1 }[e.key]; if (i < 0 || to === undefined) return; e.preventDefault(); const k = (to + b.length) % b.length; pick(k); b[k].focus() });
    return i => b.forEach((x, k) => { x.setAttribute('aria-checked', k === i); x.tabIndex = k === i ? 0 : -1 });
  }
  const setYear = radio($('.ensolab-year', lab), y => show({ y }, lab)), setPlace = [lab, cmp].map(r => radio($('.ensolab-place', r), i => show({ p: P[i] }, r)));

  /* 兩段共用同一個地方；只念出使用者正在操作的那一段 */
  function show(o, from) {
    Object.assign(at, o); const { p, y } = at, t = T[p], i = P.indexOf(p), on = (l, f) => l.forEach((e, k) => e.classList.toggle('on', f(e, k)));
    lab.dataset.p = p; lab.dataset.y = y; setYear(y); setPlace.forEach(f => f(i));
    on($$('.ensolab-yr', lab), (e, k) => k === y); on($$('.ensolab-spot', lab), e => e.dataset.p === p); on(Object.values(panel), e => e === panel[p + y]); on(tables, e => e.dataset.p === p);
    if (from) $('[role=status]', from).textContent = from === lab ? `${YEAR[y]}的${t.name}：${BIG(p).map(k => k + $('b', t.rows[k][y]).textContent).join('，')}。` : `換成${t.name}，${t.sub}，三種年份的對照。`;
  }
  show({});

  /* 地圖也可以直接點；畫面外就停下動畫 */
  const map = $('.ensolab-map', lab), box = $$('.ensolab-spot i', lab);
  map.addEventListener('click', e => { const near = box.map(b => { const r = b.getBoundingClientRect(); return Math.hypot(e.clientX - (r.left + r.right) / 2, e.clientY - (r.top + r.bottom) / 2) }); show({ p: P[near.indexOf(Math.min(...near))] }, lab) });
  new IntersectionObserver(es => es.forEach(e => { lab.classList.toggle('ensolab-live', e.isIntersecting) })).observe(map);
  const near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { near.disconnect(); [lab, cmp].forEach(e => e.classList.add('ensolab-near')) } }, { rootMargin: '100% 0px' }); near.observe(lab); near.observe(cmp);
});
