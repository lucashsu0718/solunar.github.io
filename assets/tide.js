/* 潮：首頁會漲退的水面、到學測那天的潮汐、各節開頭的水尺。
   日、月的位置由 sims.js 的 ephem、skyAt 計算；時刻一律用臺灣時間、地點用臺北。
   潮位是只考慮日、月引潮力的「理想潮汐」（平衡潮），沒有算地形和海水流動的延遲，不能拿來看實際潮時。 */
const COVER = (() => {
const EXAM = Date.UTC(2027, 0, 22) / 864e5;            /* 116 學測第一天。換年度時和 moon.js 一起改 */
const TW = 288e5, DAY = 864e5, NS = 'http://www.w3.org/2000/svg';
const $ = (s, r = document) => r.querySelector(s);
const still = matchMedia('(prefers-reduced-motion:reduce)');
const now = () => (Date.now() + TW) / DAY, dayNow = () => Math.floor(now());
const julian = d => d - TW / DAY + 2440587.5 - 2451545;      /* d：1970 年起算的臺灣日數（可以有小數） */
const md = d => { const x = new Date(d * DAY); return `${x.getUTCMonth() + 1}/${x.getUTCDate()}` };

/* 引潮力和「質量÷距離³」成正比：以月球平均距離時為 1，太陽約 0.46。月球近地點時較大 */
function level(d) {
  const J = julian(d), q = skyAt(J), r = 1 - .0545 * Co(134.963 + 13.064993 * J), p = v => (3 * v[2] * v[2] - 1) / 2;
  return p(q.moon.v) / r ** 3 + .46 * p(q.sun.v);
}
/* 大潮小潮只看日、月方向的夾角 */
const apart = e => { const a = mod(e, 180); return Math.min(a, 180 - a) };             /* 0：朔或望，90：弦月 */
function kind(e) {
  const a = apart(e);
  return a < 25 ? '大潮' : a > 65 ? '小潮' : mod(e, 180) < 90 ? '大潮剛過，潮差一天比一天小' : '小潮剛過，潮差一天比一天大';
}

/* ---------- 首頁上半：水面依現在的潮位升降，輕輕起伏 ---------- */
let raf = 0, last = 0;
function water(t) {
  const h = $('.hero'), W = h.clientWidth, H = h.clientHeight; if (!W) return;
  const base = H * (.53 - .05 * Math.max(-1, Math.min(1, level(now()) / 1.2))), a = Math.min(7, W * .012), p = [];
  for (let x = 0; x <= W + 12; x += 12) p.push(`${x} ${(base + a * Math.sin(x / 74 + t / 1500) + a * .5 * Math.sin(x / 31 - t / 1100)).toFixed(1)}`);
  const d = `path("M0 ${H}L${p.join('L')}L${W + 12} ${H}Z")`;
  $('.hero .deep').style.clipPath = d; $('.ming span:last-child').style.clipPath = d; h.style.setProperty('--wl', base.toFixed(1) + 'px');
}
function loop(t) {
  raf = 0; if (!atHome() || still.matches || scrollY > innerHeight) return;
  if (t - last > 48) { last = t; water(t) }
  raf = requestAnimationFrame(loop);
}
const wake = () => { if (!atHome()) return; water(performance.now()); if (!raf && !still.matches) raf = requestAnimationFrame(loop) };

/* 真實月面影像，照今天的月相打光 */
const photo = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = '../assets/moon.webp' });
let lit = null;
async function moon(e) {
  e = Math.round(e > 180 ? 360 - e : e); if (e === lit) return; lit = e;
  const img = await photo, cv = $('.hero .moon'); if (!img) return;
  const n = cv.width, c = cv.getContext('2d', { willReadFrequently: true }); c.clearRect(0, 0, n, n); c.drawImage(img, 0, 0, n, n);
  const I = c.getImageData(0, 0, n, n), p = I.data, R = n / 2 - 1, sx = S(e), sz = -Co(e);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = (x - n / 2 + .5) / R, Y = (y - n / 2 + .5) / R, r2 = X * X + Y * Y; if (r2 >= 1.01) continue;
    const Z = Math.sqrt(Math.max(0, 1 - r2)), m = X * sx + Z * sz, i = (y * n + x) * 4, f = m <= 0 ? 0 : Math.pow(m, .5);
    for (let k = 0; k < 3; k++) p[i + k] = Math.round(p[i + k] * f * .92 + (1 - f) * [150, 166, 178][k]);      /* 暗的部分融進天空的顏色 */
  }
  c.putImageData(I, 0, 0);
}

/* ---------- 到學測那天的潮汐 ---------- */
let drawn = -1;
function curve() {
  const d0 = dayNow(); if (drawn === d0) return; drawn = d0;
  const left = EXAM - d0, soon = left >= 0 && left <= 60, end = soon ? EXAM + 3 : d0 + 31, days = end - d0, ex = kind(skyAt(julian(EXAM + .5)).e);
  $('.until .big').textContent = !soon ? '接下來一個月的潮汐。' : left === 0 ? '今天就是學測。' + (ex === '大潮' ? '海上正逢大潮。' : '') : ex === '大潮' ? '學測第一天，剛好是大潮。' : `再 ${left} 天就是學測。`;
  const wd = 720, ht = 250, X = d => (d - d0) / days * wd, y0 = 172, Y = v => y0 - 44 * v, pts = [], hot = [];
  for (let i = 0; i <= days * 24; i++) { const d = d0 + i / 24, q = `${X(d).toFixed(1)} ${Y(level(d)).toFixed(1)}`; pts.push(q); if (soon && d >= EXAM) hot.push(q) }
  let s = `<path class="sea" d="M0 ${ht}L${pts.join('L')}L${wd} ${ht}Z"/><path class="ln" d="M${pts.join('L')}"/>` + (hot.length ? `<path class="hot" d="M${hot.join('L')}"/>` : ''), li = '';
  /* 朔、上弦、望、下弦：從新月起每 90° 一個 */
  for (let i = 0, a = skyAt(julian(d0)).e; i < days * 24; i++) {
    const d = d0 + (i + 1) / 24, b = skyAt(julian(d)).e, n = Math.floor(b / 90) % 4;
    if (Math.floor(a / 90) !== Math.floor(b / 90)) { const x = X(d) / wd * 100; if (x > 3 && x < 97) li += `<li style="left:${x.toFixed(1)}%"><i class="ph" style="--k:${[0, 7, 15, 22][n]}"></i>${['大潮', '小潮'][n % 2]}<b>${md(Math.floor(d))}</b></li>` }
    a = b;
  }
  $('.tides').innerHTML = `<ol>${li}</ol><svg viewBox="0 0 ${wd} ${ht}" preserveAspectRatio="none" role="img" aria-label="從今天到${soon ? '學測' : '一個月後'}的理想潮位曲線，朔、望附近起伏最大，弦月附近最小">${s}</svg><p><span>今天 ${md(d0)}</span><span${soon ? ' class="xm">學測 ' + md(EXAM) + '～' + md(EXAM + 2).split('/')[1] : '>' + md(end)}</span></p>`;
}

function home() {
  const q = skyAt(julian(now())), k = skyNow();
  moon(q.e); curve(); wake();
  $('.until .now').textContent = `今天農曆${LUN[k.lunar]}，${kind(q.e)}。月亮每天晚約 50 分鐘中天，滿潮也跟著晚。這條曲線只算日、月的引潮力，實際潮時要看中央氣象署的潮汐預報。`;
}

/* ---------- 各節開頭的水尺：做幾題，水就漲多高 ---------- */
function opener(id, count) {
  const art = $(`#s${id} .art`); if (!art) return;
  let f = 1, t = '';
  if (id === 'W') { const n = count.wrong; if (n) f = Math.max(.06, 1 - n / 12); t = n ? `還有\u00a0${n}\u00a0題<wbr>要重做。` : '目前沒有錯題。' }
  else if (count[id]) { const [a, b] = count[id]; f = a / b; t = !a ? `做完\u00a0${b}\u00a0題，<wbr>就滿潮。` : a < b ? `${b}\u00a0題<wbr>做了\u00a0${a}\u00a0題。` : '滿潮。' }
  if (!$('.staff', art)) art.innerHTML = '<div class="staff"><i></i></div><small></small>';
  $('.staff', art).style.setProperty('--f', f.toFixed(3)); $('small', art).innerHTML = t;
}

const atHome = () => document.body.classList.contains('at-home') && !document.hidden;
setInterval(() => { if (atHome()) home() }, 6e4);
document.addEventListener('visibilitychange', () => { if (atHome()) home() });
addEventListener('resize', wake); addEventListener('scroll', () => { if (!raf && scrollY < innerHeight) wake() }, { passive: true });
return { home, opener };
})();
