/* 月亮：首頁右半邊的月面、到學測那天的月曆、各節開頭會變圓的月亮。
   位置由 sims.js 的 skyAt、skyNow 計算，時刻一律用臺灣時間、地點用臺北。 */
const COVER = (() => {
const EXAM = Date.UTC(2027, 0, 22) / 864e5;            /* 116 學測第一天。換年度改這一行 */
const TW = 288e5, DAY = 864e5, WEEK = '日一二三四五六';
const $ = (s, r = document) => r.querySelector(s);
const dayNow = () => Math.floor((Date.now() + TW) / DAY);
const minNow = () => { const n = new Date(Date.now() + TW); return n.getUTCHours() * 60 + n.getUTCMinutes() };
const julian = (d, min) => (d * DAY - TW + min * 6e4) / DAY + 2440587.5 - 2451545;
const memo = {}, info = d => memo[d] ??= skyNow(new Date(d * DAY - TW + DAY / 2));
const date = d => { const x = new Date(d * DAY); return { m: x.getUTCMonth() + 1, d: x.getUTCDate(), w: x.getUTCDay() } };
const phaseAt = d => skyAt(julian(d, 1200)).e;         /* 用晚上八點的月相代表那一天 */
const sprite = e => `<i class="ph" style="--k:${Math.round(mod(e, 360) / 12) % 30}"></i>`;
const compass = a => ['北', '東北', '東', '東南', '南', '西南', '西', '西北'][Math.round(a / 45) % 8];

function where(q) {
  const m = q.moon; if (m.alt <= .1) return '月亮在地平線下';
  const a = Math.max(0, Math.round(m.alt - .95 * Co(m.alt)));   /* 扣掉月球太近造成的視差 */
  const side = q.sun.alt <= -.8 ? '' : Math.min(q.e, 360 - q.e) < 20 ? '，被陽光蓋住' : '，白天也看得到';
  return `月亮在${a > 82 ? '頭頂附近' : compass(m.az) + '方'}，仰角 ${a}°${side}`;
}

/* 真實月面影像乘上今天每一點受光的程度；e 是月亮和太陽的夾角 */
const photo = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'assets/moon.webp' });
async function shade(cv, e) {
  const img = await photo; if (!img) return;
  const S = cv.width, c = cv.getContext('2d', { willReadFrequently: true }); c.clearRect(0, 0, S, S); c.drawImage(img, 0, 0, S, S);
  const I = c.getImageData(0, 0, S, S), p = I.data, R = S / 2 - 1, t = e * Math.PI / 180, sx = Math.sin(t), sz = -Math.cos(t);
  for (let y = 0; y < S; y++) { const Y = (y - S / 2 + .5) / R;
    for (let x = 0; x < S; x++) {
      const X = (x - S / 2 + .5) / R, r2 = X * X + Y * Y; if (r2 >= 1.01) continue;
      const Z = Math.sqrt(Math.max(0, 1 - r2)), m = X * sx + Z * sz, i = (y * S + x) * 4;
      const f = m <= 0 ? 0 : Math.pow(2 * m / (m + Math.max(.02, Z)) * .62 + m * .38, .46);
      p[i] = Math.max(p[i] * f, p[i] * .09 + 7); p[i + 1] = Math.max(p[i + 1] * f, p[i + 1] * .1 + 10); p[i + 2] = Math.max(p[i + 2] * f, p[i + 2] * .13 + 20);
    } }
  c.putImageData(I, 0, 0);
}

let lit = '';
function home() {
  const d0 = dayNow(), min = minNow(), q = skyAt(julian(d0, min)), k = info(d0), cv = $('.hero .moon'), up = q.moon.alt > .1;
  /* 在天上時，亮面朝實際的方向；在地平線下時放正 */
  const tilt = up ? -litAngle(q.moon.v, q.sun.v) : q.e > 180 ? 180 : 0, key = Math.round(q.e) + ',' + Math.round(tilt / 3);
  if (key !== lit) { lit = key; shade(cv, q.e > 180 ? 360 - q.e : q.e); cv.style.setProperty('--r', tilt.toFixed(1) + 'deg') }
  const left = EXAM - d0, soon = left >= 0 && left <= 60, full = soon && [15, 16].includes(info(EXAM).lunar);
  $('.until .big').textContent = !soon ? '接下來三十天的月亮。' : left === 0 ? '今天就是學測。' + (full ? '今晚是滿月。' : '') : full ? '學測第一天，剛好是滿月。' : `再 ${left} 天就是學測。`;
  const last = soon ? EXAM + 2 : d0 + 30; let h = [...WEEK].map(w => `<li class="wk">${w}</li>`).join('');
  for (let d = d0 - date(d0).w; d <= last + 6 - date(last).w; d++) {
    if (d < d0 || d > last) { h += '<li></li>'; continue }
    const c = date(d), e = phaseAt(d), xm = d >= EXAM && d < EXAM + 3;
    h += `<li class="${d === d0 ? 'td' : ''}${xm ? ' xm' : ''}" aria-label="${c.m} 月 ${c.d} 日，${phaseName(e)}${xm ? '，學測' : ''}">${sprite(e)}<b>${d === d0 || c.d === 1 ? c.m + '/' : ''}${c.d}</b></li>`;
  }
  $('.moons').innerHTML = h;
  const t = [[k.moon.rise, '升起'], [k.moon.noon, '中天'], [k.moon.set, '落下']].filter(x => x[0] !== undefined).sort((a, b) => a[0] - b[0]).map(x => `${hhmm(x[0])} ${x[1]}`).join('，');
  $('.until .now').textContent = `今天農曆${LUN[k.lunar]}，月亮 ${t}。現在 ${hhmm(min / 60)}，${where(q)}。`;
}

/* 各節開頭的月亮：這一節做了幾題，就亮到哪裡；沒有題目的附錄直接是滿月 */
function opener(id, count) {
  const art = $(`#s${id} .art`); if (!art) return;
  let k = 15, t = '';
  if (id === 'W') { const n = count.wrong; if (n) k = 15 - Math.min(13, n); t = n ? `還有\u00a0${n}\u00a0題<wbr>要重做。` : '目前沒有錯題。' }
  else if (count[id]) { const [a, b] = count[id]; k = Math.round(a / b * 15); t = !a ? `做完\u00a0${b}\u00a0題，<wbr>月亮就圓。` : a < b ? `${b}\u00a0題<wbr>做了\u00a0${a}\u00a0題。` : '圓滿。' }
  art.innerHTML = `<i class="ph" style="--k:${k}"></i>${t ? `<small>${t}</small>` : ''}`;
}

const atHome = () => document.body.classList.contains('at-home') && !document.hidden;
setInterval(() => { if (atHome()) home() }, 6e4);
document.addEventListener('visibilitychange', () => { if (atHome()) home() });
return { home, opener };
})();
