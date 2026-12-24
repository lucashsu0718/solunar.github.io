/* 首頁下方的月曆、點選那天的月亮，和各節開頭會變圓的月亮。app.js 換頁時呼叫 COVER.home()、COVER.opener()。
   日、月的位置由 sims.js 的 skyAt、skyNow 計算；時刻一律用臺灣時間，地點是臺北。 */
const COVER = (() => {
  const EXAM = Date.UTC(2027, 0, 22) / 864e5;            /* 116 學測第一天。換年度只要改這裡 */
  const TW = 288e5, DAY = 864e5, WEEK = '日一二三四五六', $ = (s, r = document) => r.querySelector(s);
  const dayNow = () => Math.floor((Date.now() + TW) / DAY), minNow = () => Math.floor((Date.now() + TW) % DAY / 6e4);
  const julian = (d, min) => (d * DAY - TW + min * 6e4) / DAY + 2440587.5 - 2451545;      /* d：1970 年起算的臺灣日數 */
  const date = d => { const x = new Date(d * DAY); return { m: x.getUTCMonth() + 1, d: x.getUTCDate(), w: x.getUTCDay() } };
  const memo = {}, info = d => memo[d] ??= skyNow(new Date(d * DAY - TW + DAY / 2));
  const phaseAt = d => skyAt(julian(d, 1200)).e;         /* 用晚上八點的月相代表那一天 */
  const frame = e => Math.round(mod(e, 360) / 12) % 30, md = d => { const c = date(d); return `${c.m} 月 ${c.d} 日` };
  const exam = d => d >= EXAM && d < EXAM + 3;

  /* ---------- 點選那天：從中午到隔天中午，太陽和月亮有多高 ---------- */
  const W = 720, H = 300, Y0 = 208, X = m => m / 1440 * W, Y = a => Y0 - a * 2;      /* m：從中午起算幾分鐘；a：仰角 */
  function sky(d) {
    const sun = [], moon = []; let top = { alt: -99 };
    for (let m = 0; m <= 1440; m += 10) { const q = skyAt(julian(d, 720 + m)); sun.push([m, q.sun.alt]); moon.push([m, q.moon.alt]); if (q.moon.alt > top.alt) top = { m, alt: q.moon.alt } }
    const line = a => 'M' + a.map(([m, h]) => `${X(m).toFixed(1)} ${Y(h).toFixed(1)}`).join('L'), at = a => a.findIndex(([, h], i) => i && a[i - 1][1] >= -.8 !== h >= -.8), cross = (a, from) => { for (let i = from; i < a.length; i++) if ((a[i - 1][1] >= -.8) !== (a[i][1] >= -.8)) return i; return -1 };
    const s1 = at(sun), s2 = cross(sun, s1 + 1), k = frame(phaseAt(d)), x = X(top.m), y = Y(top.alt);
    const say = { 0: '中午', 360: '傍晚 6 點', 720: '半夜 12 點', 1080: '清晨 6 點' };
    let s = `<defs><clipPath id="day-up"><path d="M0 -40H${W}V${Y0}H0Z"/></clipPath><linearGradient id="day-n" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#0e1a30" stop-opacity="0"/><stop offset=".12" stop-color="#0e1a30"/><stop offset=".88" stop-color="#0e1a30"/><stop offset="1" stop-color="#0e1a30" stop-opacity="0"/></linearGradient></defs>`;
    s += `<rect x="${X(sun[s1][0]) - 24}" y="0" width="${X(sun[s2][0] - sun[s1][0]) + 48}" height="${Y0}" fill="url(#day-n)"/>`;
    s += `<path class="day-s lo" d="${line(sun)}"/><path class="day-m lo" d="${line(moon)}"/><g clip-path="url(#day-up)"><path class="day-s" d="${line(sun)}"/><path class="day-m" d="${line(moon)}"/></g><path class="day-g" d="M0 ${Y0}H${W}"/>`;
    for (const [m, t] of Object.entries(say)) s += `<path class="day-k" d="M${X(m)} ${Y0}v7"/><text x="${X(m)}" y="${Y0 + 26}"${m === '0' ? ' text-anchor="start"' : ''}>${t}</text>`;
    s += `<text class="day-r" x="${W}" y="${Y0 + 26}" text-anchor="end">隔天中午</text>`;
    return `<svg viewBox="0 0 ${W} ${Y0 + 36}" role="img" aria-label="${md(d)}中午到隔天中午，月亮和太陽在地平線上的高度">${s}</svg><i class="ph" style="--k:${k};left:${(x / W * 100).toFixed(2)}%;top:${(y / (Y0 + 36) * 100).toFixed(2)}%"></i>`;
  }

  let pick = null, drawn = '';
  function day(d) {
    pick = d; const k = info(d), e = phaseAt(d), c = date(d), box = $('.day'); if (!box) return;
    const t = [[k.moon.rise, '升起'], [k.moon.noon, '中天'], [k.moon.set, '落下']].filter(x => x[0] !== undefined).sort((a, b) => a[0] - b[0]).map(x => `${hhmm(x[0])} ${x[1]}`);
    $('.day-h').textContent = `${c.m} 月 ${c.d} 日，${phaseName(e)}`;
    $('.day-t').textContent = `星期${WEEK[c.w]}，農曆${LUN[k.lunar]}。月亮 ${t.join('，')}。` + (exam(d) ? `學測第${'一二三'[d - EXAM]}天。` : '');
    $('.day-c').innerHTML = sky(d);
    document.querySelectorAll('.moons button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.d === d)));
  }

  function calendar() {
    const d0 = dayNow(), box = $('.moons'); if (!box || drawn === d0) return; drawn = d0;
    const left = EXAM - d0, soon = left >= 0 && left <= 60, full = soon && [15, 16].includes(info(EXAM).lunar);
    $('.until .big').innerHTML = !soon ? '接下來一個月的<wbr>月亮。' : left === 0 ? '今天就是學測。' + (full ? '<wbr>今晚是滿月。' : '') : full ? '學測第一天，<wbr>剛好是滿月。' : `再 ${left} 天<wbr>就是學測。`;
    const last = soon ? EXAM + 2 : d0 + 30; let h = [...WEEK].map(w => `<span class="wk" aria-hidden="true">${w}</span>`).join('');
    for (let i = date(d0).w; i > 0; i--) h += '<span></span>';
    for (let d = d0; d <= last; d++) { const c = date(d), e = phaseAt(d); h += `<button type="button" data-d="${d}" class="${d === d0 ? 'td' : ''}${exam(d) ? ' xm' : ''}" aria-pressed="false" aria-label="${md(d)}，${phaseName(e)}${d === d0 ? '，今天' : ''}${exam(d) ? '，學測' : ''}"><i class="ph" style="--k:${frame(e)}"></i><b>${d === d0 || c.d === 1 ? c.m + '/' : ''}${c.d}</b></button>` }
    box.innerHTML = h; day(d0);
  }
  document.addEventListener('click', e => { const b = e.target.closest('.moons button'); if (b) day(+b.dataset.d) });
  function home() { Solunar.begin(); Solunar.wake(); calendar() }

  /* ---------- 各節開頭：做完這一節的題目，月亮就圓。打開時從新月一格一格亮到現在的進度 ---------- */
  let timer = 0;
  function opener(id, count) {
    const art = $(`#s${id} .art`); if (!art) return; let k = 15, t = '';
    if (id === 'W') { const n = count.wrong; if (n) k = Math.max(2, 15 - n); t = n ? `還有 <b>${n}</b> 題要重做` : '目前沒有錯題' }
    else if (count[id]) { const [a, b] = count[id]; k = Math.round(a / b * 15); t = !a ? `做完 <b>${b}</b> 題，<wbr>月亮就圓` : a < b ? `做了 <b>${a}</b> / ${b} 題` : `<b>${b}</b> 題做完，<wbr>月圓了` }
    else return;
    if (!$('.ph', art)) art.innerHTML = '<i class="ph"></i><small></small>';
    const ph = $('.ph', art), put = v => { ph.dataset.k = v; ph.style.setProperty('--k', v) }, step = () => { const v = +ph.dataset.k; if (v === k) return; put(v + Math.sign(k - v)); timer = setTimeout(step, 55) };
    $('small', art).innerHTML = t; clearTimeout(timer); if (Solunar.still.matches) put(k); else { if (!ph.dataset.k) put(0); step() }
  }
  const atHome = () => document.body.classList.contains('at-home') && !document.hidden;
  setInterval(() => { if (atHome()) home() }, 6e4); document.addEventListener('visibilitychange', () => { if (atHome()) home() });
  return { home, opener };
})();
