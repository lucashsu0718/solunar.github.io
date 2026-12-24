/* 首頁下方「今天的海」的潮位曲線，和各節開頭的進度。app.js 換頁時會呼叫 COVER.home()、COVER.opener()。
   日、月的位置由 sims.js 的 skyAt 計算；時刻用臺灣時間。
   潮位是只考慮日、月引潮力的「理想潮汐」（平衡潮），沒有算地形和海水流動的延遲，不能拿來看實際潮時。 */
const COVER = (() => {
  const EXAM = Date.UTC(2027, 0, 22) / 864e5;            /* 116 學測第一天。換年度時和 moon.js 一起改 */
  const TW = 288e5, DAY = 864e5, $ = (s, r = document) => r.querySelector(s);
  const now = () => (Date.now() + TW) / DAY, dayNow = () => Math.floor(now());
  const julian = d => d - TW / DAY + 2440587.5 - 2451545;      /* d：1970 年起算的臺灣日數（可以有小數） */
  const md = d => { const x = new Date(d * DAY); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}` };
  /* 引潮力和「質量÷距離³」成正比：以月球平均距離時為 1，太陽約 0.46。月球近地點時較大 */
  function level(d) { const J = julian(d), q = skyAt(J), r = 1 - .0545 * Co(134.963 + 13.064993 * J), p = v => (3 * v[2] * v[2] - 1) / 2; return p(q.moon.v) / r ** 3 + .46 * p(q.sun.v) }
  /* 大潮小潮只看日、月方向的夾角。0：朔或望，90：弦月 */
  const apart = e => { const a = mod(e, 180); return Math.min(a, 180 - a) };
  const kind = e => { const a = apart(e); return a < 25 ? '大潮' : a > 65 ? '小潮' : mod(e, 180) < 90 ? '大潮剛過，潮差一天比一天小' : '小潮剛過，潮差一天比一天大' };

  let drawn = -1;
  function curve() {
    const d0 = dayNow(), box = $('.tides'); if (drawn === d0 || !box) return; drawn = d0;
    const left = EXAM - d0, soon = left >= 0 && left <= 60, end = soon ? EXAM + 3 : d0 + 31, days = end - d0, ex = kind(skyAt(julian(EXAM + .5)).e);
    $('.until .big').innerHTML = !soon ? '接下來一個月的<wbr>潮汐。' : left === 0 ? '今天就是學測。' + (ex === '大潮' ? '<wbr>海上正逢大潮。' : '') : ex === '大潮' ? `再 ${left} 天學測。<wbr>那天剛好大潮。` : `再 ${left} 天<wbr>就是學測。`;
    const wd = 720, ht = 250, X = d => (d - d0) / days * wd, y0 = 172, Y = v => y0 - 44 * v, pts = [], hot = [];
    for (let i = 0; i <= days * 24; i++) { const d = d0 + i / 24, q = `${X(d).toFixed(1)} ${Y(level(d)).toFixed(1)}`; pts.push(q); if (soon && d >= EXAM) hot.push(q) }
    let s = `<defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f6fb8" stop-opacity=".95"/><stop offset="1" stop-color="#06203a" stop-opacity="0"/></linearGradient></defs><path class="sea" d="M0 ${ht}L${pts.join('L')}L${wd} ${ht}Z"/><path class="ln" d="M${pts.join('L')}"/>` + (hot.length ? `<path class="hot" d="M${hot.join('L')}"/>` : ''), li = '';
    /* 朔、上弦、望、下弦：從新月起每 90° 一個 */
    for (let i = 0, a = skyAt(julian(d0)).e; i < days * 24; i++) {
      const d = d0 + (i + 1) / 24, b = skyAt(julian(d)).e, n = Math.floor(b / 90) % 4;
      if (Math.floor(a / 90) !== Math.floor(b / 90)) { const x = X(d) / wd * 100; if (x > 4 && x < 96) li += `<li style="left:${x.toFixed(1)}%"><i class="ph k${n}"></i>${['大潮', '小潮'][n % 2]}<b>${md(Math.floor(d))}</b></li>` }
      a = b;
    }
    box.innerHTML = `<ol>${li}</ol><svg viewBox="0 78 ${wd} ${ht - 78}" preserveAspectRatio="none" role="img" aria-label="從今天到${soon ? '學測' : '一個月後'}的理想潮位曲線，朔、望附近起伏最大，弦月附近最小">${s}</svg><p><span>今天 ${md(d0)}</span><span${soon ? ' class="xm">學測 ' + md(EXAM) + '～' + md(EXAM + 2).split('/')[1] : '>' + md(end)}</span></p>`;
  }
  function home() {
    Tides.begin(); Tides.wake(); curve();
    const q = skyAt(julian(now())), k = skyNow(), el = $('.until .now'); if (el) el.textContent = `今天農曆${LUN[k.lunar]}，${kind(q.e)}。月亮每天晚約 50 分鐘中天，滿潮也跟著晚。這條曲線只算日、月的引潮力，實際潮時要看中央氣象署的潮汐預報。`;
  }
  /* 各節開頭的進度：做了幾題 */
  function opener(id, count) {
    const art = $(`#s${id} .art`); if (!art) return; let f = 0, t = '';
    if (id === 'W') { const n = count.wrong; f = n ? Math.max(.06, 1 - n / 12) : 1; t = n ? `還有 <b>${n}</b> 題要重做` : '目前沒有錯題' }
    else if (count[id]) { const [a, b] = count[id]; f = a / b; t = !a ? `<b>${b}</b> 題練習` : a < b ? `做了 <b>${a}</b> / ${b} 題` : `<b>${b}</b> 題全部做完` }
    else return;
    if (!$('.meter', art)) art.innerHTML = '<span class="meter"><i></i></span><small></small>';
    $('.meter', art).style.setProperty('--f', f.toFixed(3)); $('small', art).innerHTML = t;
  }
  const atHome = () => document.body.classList.contains('at-home') && !document.hidden;
  setInterval(() => { if (atHome()) home() }, 6e4); document.addEventListener('visibilitychange', () => { if (atHome()) home() });
  return { home, opener };
})();
