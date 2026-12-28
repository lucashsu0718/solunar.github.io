/* 首頁下方的月曆、點選那天的月亮，和各節開頭會變圓的月亮。app.js 換頁時呼叫 COVER.home()、COVER.opener()。
   日、月的位置由 sims.js 的 skyAt、skyNow 計算；時刻一律用臺灣時間，地點是臺北。 */
const COVER = (() => {
  const EXAM = Date.UTC(2027, 0, 22) / 864e5;            /* 116 學測第一天。換年度只要改這裡 */
  const TW = 288e5, DAY = 864e5, WEEK = '日一二三四五六', $ = (s, r = document) => r.querySelector(s);
  const dayNow = () => Math.floor((Date.now() + TW) / DAY), julian = (d, min) => (d * DAY - TW + min * 6e4) / DAY + 2440587.5 - 2451545;      /* d：1970 年起算的臺灣日數 */
  const date = d => { const x = new Date(d * DAY); return { m: x.getUTCMonth() + 1, d: x.getUTCDate(), w: x.getUTCDay() } };
  const memo = {}, lunar = d => (memo[d] ??= skyNow(new Date(d * DAY - TW + DAY / 2))).lunar;
  const phaseAt = d => skyAt(julian(d, 1200)).e;         /* 用晚上八點的月相代表那一天 */
  const frame = e => Math.round(mod(e, 360) / 12) % 30, exam = d => d >= EXAM && d < EXAM + 3;

  /* ---------- 點選那天：從中午到隔天中午，太陽和月亮有多高 ---------- */
  const W = 720, H = 200, X = m => m / 1440 * W, Y = a => H - a * 1.9;      /* m：從中午起算幾分鐘；a：仰角 */
  const nights = {};
  function night(d) {
    if (nights[d]) return nights[d];
    const sun = [], moon = [], events = [], o = { sun, moon, events, high: -99 }; let p, next = false;
    const add = (m, t) => { const late = m >= 720 && !next; next ||= late; events.push((late ? '隔天 ' : '') + hhmm(12 + m / 60) + '\u00a0' + t) };
    for (let m = 0; m <= 1440; m += 2) {
      const q = skyAt(julian(d, 720 + m)), a = q.moon.alt, s = q.sun.alt;
      if (p) {
        const b = p.moon.alt, turn = q.moon.H - p.moon.H;
        if (b < .12 && a >= .12) add(m, '升起'); if (p.moon.H < 0 && q.moon.H >= 0 && turn < 90) add(m, '中天'); if (b >= .12 && a < .12) add(m, '落下');
        if (p.sun.alt >= -.8 && s < -.8) o.dusk = m; if (p.sun.alt < -.8 && s >= -.8) o.dawn = m;
      }
      if (m % 10 === 0) { sun.push([m, s]); moon.push([m, a]) }
      if (a > o.high) { o.high = a; o.at = m } p = q;
    }
    return nights[d] = o;
  }
  function chart(d) {
    const o = night(d), line = a => 'M' + a.map(([m, h]) => X(m).toFixed(1) + ' ' + Y(h).toFixed(1)).join('L'), a = o.dusk / 1440, b = o.dawn / 1440, w = .05, c = date(d);
    const stop = (at, on) => `<stop offset="${at.toFixed(3)}" stop-color="#16233c" stop-opacity="${on}"/>`, box = `M0 0H${W}V${H}H0Z`;
    const defs = `<defs><clipPath id="day-up"><path d="M-9 -60H${W + 9}V${H}H-9Z"/></clipPath><linearGradient id="day-n">${stop(a - w, 0)}${stop(a + w, 1)}${stop(b - w, 1)}${stop(b + w, 0)}</linearGradient><linearGradient id="day-f" x2="0" y2="1"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient><mask id="day-k"><path d="${box}" fill="url(#day-f)"/></mask></defs>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${c.m} 月 ${c.d} 日中午到隔天中午，月亮和太陽在地平線上的高度">${defs}<path d="${box}" fill="url(#day-n)" mask="url(#day-k)"/><g clip-path="url(#day-up)"><path class="day-s" d="${line(o.sun)}"/><path class="day-m" d="${line(o.moon)}"/></g><path class="day-g" d="M0 ${H}H${W}"/></svg>`
      + `<i class="ph" style="--k:${frame(phaseAt(d))};left:${(X(o.at) / W * 100).toFixed(2)}%;top:${(Y(o.high) / H * 100).toFixed(2)}%"></i><p class="day-x" aria-hidden="true"><span>中午</span><span>傍晚</span><span>半夜</span><span>清晨</span><span>中午</span></p>`;
  }
  function day(d) {
    if (!$('.day')) return; const c = date(d);
    $('.day-h').textContent = `${c.m} 月 ${c.d} 日，${phaseName(phaseAt(d))}`;
    $('.day-t').innerHTML = `星期${WEEK[c.w]}，農曆${LUN[lunar(d)]}${exam(d) ? `，學測第${'一二三'[d - EXAM]}天` : ''}。<span class="day-e"><br>月亮 ${night(d).events.join('，<wbr>')}。</span>`;
    $('.day-c').innerHTML = chart(d);
    document.querySelectorAll('.moons button').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.d === d)));
  }

  /* ---------- 月曆：從今天排到學測最後一天；考完或離考試還很久，就排一個月 ---------- */
  let drawn = -1, reel;
  function calendar() {
    const d0 = dayNow(), box = $('.moons'); if (!box || drawn === d0) return; drawn = d0;
    const left = EXAM - d0, soon = left >= 0 && left <= 60, full = soon && [15, 16].includes(lunar(EXAM)), last = soon ? EXAM + 2 : d0 + 30;
    $('.until .big').innerHTML = !soon ? '接下來一個月的<wbr>月亮。' : left === 0 ? '今天就是學測。' + (full ? '<wbr>今晚是滿月。' : '') : full ? '學測第一天，<wbr>剛好是滿月。' : `再 ${left} 天<wbr>就是學測。`;
    let h = [...WEEK].map(w => `<span class="wk" aria-hidden="true">${w}</span>`).join('') + '<span></span>'.repeat(date(d0).w);
    for (let d = d0; d <= last; d++) {
      const c = date(d), e = phaseAt(d);
      h += `<button type="button" data-d="${d}" class="${d === d0 ? 'td' : ''}${exam(d) ? ' xm' : ''}" aria-pressed="false" aria-label="${c.m} 月 ${c.d} 日，${phaseName(e)}${d === d0 ? '，今天' : ''}${exam(d) ? '，學測' : ''}"><i class="ph" style="--k:${frame(e)}"></i><b>${d === d0 || c.d === 1 ? c.m + '/' : ''}${c.d}</b></button>`;
    }
    box.innerHTML = h; day(d0); if (!reel) {
      /* 沒有人動手時，從今天一天一天走到最後一天，這時只換日期和月相，幾點升落停下來才寫（樣式裡的 .day-e），不然來不及看；點了哪一天就停在那一天 */
      const t = $('.day-t'), on = () => +$('.moons [aria-pressed=true]').dataset.d, end = () => +$('.moons button:last-of-type').dataset.d;
      reel = Solunar.reel(box, $('.day'), 1, { name: '播放月亮', at: .5, next() { t.setAttribute('aria-live', 'off'); const d = on() + 1; if (d > end()) return false; day(d) }, again: () => day(dayNow()) }); Solunar.hint(box);
    }
  }
  document.addEventListener('click', e => { const b = e.target.closest('.moons button'); if (!b) return; reel?.stop(); $('.day-t').setAttribute('aria-live', 'polite'); day(+b.dataset.d) });
  function home() { Solunar.begin(); Solunar.wake(); calendar() }

  /* ---------- 各節開頭：做完這一節的題目，月亮就圓。打開時從新月一格一格亮到現在的進度 ---------- */
  let timer = 0;
  function opener(id, count) {
    const art = $(`#s${id} .art`); if (!art) return; let k = 15, t = '';
    if (id === 'W') { const n = count.wrong; if (n) k = Math.max(2, 15 - n); t = n ? `還有 <b>${n}</b> 題要重做` : '目前沒有錯題' }
    else if (count[id]) { const [a, b] = count[id]; k = Math.round(a / b * 15); t = !a ? `做完 <b>${b}</b> 題，<wbr>月亮就圓` : a < b ? `做了 <b>${a}</b> / ${b} 題` : `<b>${b}</b> 題做完，<wbr>月圓了` }
    else return;
    if (!$('.ph', art)) art.innerHTML = '<i class="ph"></i><small></small>';
    const ph = $('.ph', art), put = v => { ph.dataset.k = v; ph.style.setProperty('--k', v) };
    const step = () => { const v = +ph.dataset.k; if (v === k) return; put(v + Math.sign(k - v)); timer = setTimeout(step, 55) };
    $('small', art).innerHTML = t; clearTimeout(timer); if (Solunar.still.matches) put(k); else { if (!ph.dataset.k) put(0); step() }
  }
  const atHome = () => document.body.classList.contains('at-home') && !document.hidden;
  setInterval(() => { if (atHome()) home() }, 6e4); document.addEventListener('visibilitychange', () => { if (atHome()) home() });
  return { home, opener };
})();
