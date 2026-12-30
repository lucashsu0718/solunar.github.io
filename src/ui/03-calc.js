/* 科學計算機：按導覽列的圖示打開。手機從下面滑上來，上面還看得到題目；寬螢幕是右下角一張可以拖走的卡片。
   和 02-pages.js 一樣，這個檔和 03-calc.css 在 Tides、solunar 兩個網站要一模一樣，只差 Tides／Solunar 這個名字。

   算式是一串代號（T），游標（c）在第幾個代號前面。數字一個字一個代號；算過的結果是 {v: 數值}，畫面上只顯示 12 位，裡面留著全部位數。
     sin cos tan asin acos atan log ln   連同後面的左括號是一個代號
     sqrt cbrt   根號，只管緊跟在後面的那個數：√9+16 是 19，要算一整串就自己加括號
     sq cu inv !   平方、三次方、−1 次方、階乘，寫在數字後面
     E   ×10ⁿ，和前面的數字黏成一個數，所以 6×10³÷2×10³ 是 3      r   y√x      ^ 由右往左算
   紀錄、度或弧度存在 localStorage 的「鑰匙-calc」，和作答紀錄分開。 */
(() => {
  const btn = document.getElementById('btnCalc'); if (!btn) return;
  const KEY = document.documentElement.dataset.key + '-calc', mem = { rad: 0, sci: 0, used: 0, h: [] };
  try { Object.assign(mem, JSON.parse(localStorage.getItem(KEY))) } catch (e) { } if (!Array.isArray(mem.h)) mem.h = [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch (e) { } };

  /* 常數：數字以各章內容為準 */
  const CONST = [
    ['地球半徑', '6371', '公里'], ['地球到月球', '3.84E5', '公里'], ['1 天文單位（AU）', '1.5E8', '公里'], ['1 光年', '9.46E12', '公里'], ['1 秒差距', '3.26', '光年'], ['1 秒差距', '206265', 'AU'],
    ['光速', '3E5', '公里／秒'], ['重力加速度', '9.8', '公尺／秒²'], ['海水密度', '1.025', '公克／立方公分'], ['1 天', '86400', '秒']];

  /* ==================== 算 ==================== */
  const FN = { sin: 'sin(', cos: 'cos(', tan: 'tan(', asin: 'sin<sup>−1</sup>(', acos: 'cos<sup>−1</sup>(', atan: 'tan<sup>−1</sup>(', log: 'log(', ln: 'ln(' };
  const has = (s, x) => typeof x === 'string' && s.split(' ').includes(x), digit = x => typeof x === 'string' && /^\d$/.test(x), num = x => digit(x) || x === '.';
  const opens = x => x === '(' || typeof x === 'string' && x in FN, lead = x => has('sqrt cbrt', x), tail = x => has('sq cu inv !', x), whole = x => has('pi e', x) || typeof x === 'object';
  const starts = x => num(x) || opens(x) || lead(x) || whole(x), ends = x => num(x) || whole(x) || tail(x) || x === ')';      /* 可以當一個數的開頭、結尾 */
  const SAY = { more: '算式還沒打完', paren: '括號對不起來', zero: '不能除以 0', root: '負數不能開平方根', even: '負數不能開偶數次方根', log: '裡面的數要大於 0', tan: '這個角度的 tan 沒有定義', arc: '裡面的數要在 −1 到 1 之間', fact: '階乘只能算 0 到 170 的整數', pow: '負數不能算這種次方', none: '0 的 0 次方沒有定義', big: '數字太大，算不出來' };
  const no = why => { throw why }, ok = v => Number.isNaN(v) ? no('pow') : Number.isFinite(v) ? v : no('big');
  /* 二進位小數的誤差：1.1−1−0.1 要是 0。兩個整數相減不會有誤差，不用管 */
  const add = (a, b) => { const r = a + b; return Number.isInteger(a) && Number.isInteger(b) || Math.abs(r) > 1e-14 * Math.max(Math.abs(a), Math.abs(b)) ? ok(r) : 0 };
  /* 度：30° 的倍數直接給準確的值。弧度：sin π 這種差一點點的算成 0 */
  const sine = (x, rad) => { if (rad) { const s = Math.sin(x); return Math.abs(s) < 1e-15 * Math.max(1, Math.abs(x)) ? 0 : s } x %= 360; return x % 30 ? Math.sin(x * Math.PI / 180) : [0, .5, Math.sqrt(3) / 2, 1, Math.sqrt(3) / 2, .5, 0, -.5, -Math.sqrt(3) / 2, -1, -Math.sqrt(3) / 2, -.5][(x / 30 + 12) % 12] };
  const cosine = (x, rad) => { if (!rad) return sine(x % 360 + 90); const s = Math.cos(x); return Math.abs(s) < 1e-15 * Math.max(1, Math.abs(x)) ? 0 : s };
  function power(a, b) { if (a === 0) { if (b === 0) no('none'); if (b < 0) no('zero') } return ok(a ** b) }
  function root(n, x) { if (n === 0) no('zero'); if (x >= 0) return power(x, 1 / n); return Number.isInteger(n) && n % 2 ? -power(-x, 1 / n) : no('even') }
  const near = v => { const r = Math.round(v); return Math.abs(v - r) < 1e-12 * Math.max(1, Math.abs(r)) ? r : v };
  function fact(n) { n = near(n); if (!Number.isInteger(n) || n < 0 || n > 170) no('fact'); let r = 1; for (; n > 1; n--) r *= n; return r }
  function apply(f, x, rad) {
    const arc = v => rad ? v : v * 180 / Math.PI;
    if (f === '(') return x; if (f === 'sin') return sine(x, rad); if (f === 'cos') return cosine(x, rad); if (f === 'tan') { const c = cosine(x, rad); return c ? !rad && x % 45 === 0 ? sine(x) ? Math.sign(sine(x) * c) : 0 : sine(x, rad) / c : no('tan') }
    if (f === 'atan') return arc(Math.atan(x)); if (f === 'asin' || f === 'acos') return Math.abs(x) > 1 + 1e-12 ? no('arc') : arc(Math[f](Math.max(-1, Math.min(1, x))));
    if (f === 'sqrt') return x < 0 ? no('root') : Math.sqrt(x); if (f === 'cbrt') return Math.cbrt(x); return x > 0 ? f === 'log' ? Math.log10(x) : Math.log(x) : no('log');
  }
  /* 由鬆到緊：加減、乘除（省略的乘號也算）、正負號、次方與開方、寫在後面的 ²！、一個數。少打的右括號在最後補上 */
  function run(T, rad) {
    let i = 0; const eat = x => T[i] === x && ++i;
    const sum = () => { let a = prod(); for (; ;) if (eat('+')) a = add(a, prod()); else if (eat('-')) a = add(a, -prod()); else return a };
    const prod = () => { let a = sign(); for (; ;) if (eat('*')) a = ok(a * sign()); else if (eat('/')) { const b = sign(); if (!b) no('zero'); a = ok(a / b) } else if (starts(T[i])) a = ok(a * high()); else return a };
    const sign = () => eat('-') ? -sign() : eat('+') ? sign() : high();
    const high = () => { const a = post(); return eat('^') ? power(a, near(sign())) : eat('r') ? root(near(a), sign()) : a };
    const post = () => { let a = atom(); for (; ;) if (eat('sq')) a = ok(a * a); else if (eat('cu')) a = ok(a * a * a); else if (eat('inv')) a = a ? ok(1 / a) : no('zero'); else if (eat('!')) a = fact(a); else return a };
    const atom = () => {
      const x = T[i]; if (x === undefined) no('more'); if (x === ')') no(ends(T[i - 1]) ? 'paren' : 'more');
      if (typeof x === 'object') { i++; return x.v } if (eat('pi')) return Math.PI; if (eat('e')) return Math.E;
      if (lead(x)) { i++; const minus = eat('-'), v = post(); return apply(x, minus ? -v : v) }
      if (opens(x)) { i++; const v = apply(x, sum(), rad); if (i < T.length && !eat(')')) no('paren'); return v }
      let s = ''; while (num(T[i])) s += T[i++]; if (!/\d/.test(s) || s.split('.').length > 2) no('more');
      if (eat('E')) { s += 'e'; if (eat('-')) s += '-'; if (!digit(T[i])) no('more'); while (digit(T[i])) s += T[i++] } return ok(+s);
    };
    const v = sum(); return i < T.length ? no('paren') : v;
  }

  /* ==================== 顯示 ==================== */
  /* 12 位有效數字；很大或很小的數、或開著「科學記號」時寫成 a×10ⁿ。傳回 [a, n]，n 是 null 就是一般寫法 */
  function parts(v, sci) {
    const r = +v.toPrecision(12), a = Math.abs(r); let m = String(r), n = null; if (r && (sci || a >= 1e12 || a < 1e-4)) { [m, n] = r.toExponential(11).split('e'); m = String(+m); n = +n }
    const [w, d] = m.replace('-', '').split('.'); return [(r < 0 ? '−' : '') + w.replace(/\B(?=(\d{3})+$)/g, ',') + (d ? '.' + d : ''), n];
  }
  const neat = n => String(n).replace('-', '−'), html = (v, sci) => { const [m, n] = parts(v, sci); return m + (n === null ? '' : `<span class="calc-e">×10<sup>${neat(n)}</sup></span>`) }, speak = (v, sci) => { const [m, n] = parts(v, sci); return m.replace('−', '負') + (n === null ? '' : `乘以 10 的 ${neat(n).replace('−', '負')} 次方`) };

  /* 從 i 開始的一個數（次方的上面那一塊）到哪裡為止 */
  function after(T, i) {
    while (has('+ -', T[i]) || lead(T[i])) i++;
    if (num(T[i])) { while (num(T[i])) i++; if (T[i] === 'E') { i++; if (T[i] === '-') i++; while (digit(T[i])) i++ } } else if (whole(T[i])) i++; else if (opens(T[i])) i = close(T, i); else return i;
    while (tail(T[i])) i++; return has('^ r', T[i]) ? after(T, i + 1) : i;
  }
  const close = (T, i) => { for (let d = 0; i < T.length; i++) { if (opens(T[i])) d++; if (T[i] === ')' && !--d) return i + 1 } return i };
  /* 在 i 前面結束的一個數，從哪裡開始 */
  function before(T, i) { i = core(T, i); while (lead(T[i - 1])) i--; return i }
  function core(T, i) {
    while (tail(T[i - 1])) i--; if (T[i - 1] === ')') { for (let d = 0; i > 0;) { i--; if (T[i] === ')') d++; if (opens(T[i]) && !--d) break } return i }
    if (whole(T[i - 1])) return i - 1; let j = i; while (digit(T[j - 1])) j--; const k = T[j - 1] === '-' ? j - 1 : j; if (T[k - 1] === 'E') j = k - 1; while (num(T[j - 1])) j--; return j;
  }
  /* 算式 → HTML。次方寫成上標；數字加千分位（用樣式加，不是真的字）；c 是游標，不給就不畫。少打的右括號用淡色先補上 */
  const SIGN = { '+': '+', '-': '−', '*': '×', '/': '÷', pi: 'π', e: 'e', '!': '!', '(': '(', ')': ')', r: '√', sqrt: '√', cbrt: '<sup>3</sup>√' }, UP = { sq: '2', cu: '3', inv: '−1' }, BOX = '<span class="calc-o l1"></span>';
  /* 每個代號高幾層：0 是一般，1 是上標，2 是上標的上標 */
  function levels(T) {
    const up = T.map(() => 0), raise = (a, b) => { for (; a < b; a++) up[a]++ };
    T.forEach((x, i) => { if (x === '^') raise(i + 1, after(T, i + 1)); if (x === 'r') raise(before(T, i), i); if (x === 'E') { let j = i + 1; if (T[j] === '-') j++; while (digit(T[j])) j++; raise(i + 1, j) } }); return up;
  }
  function draw(T, c = -1) {
    const up = levels(T), lv = n => n ? ` l${Math.min(2, n)}` : '', p = T[c - 1]; let out = '', open = 0;
    const high = p === undefined ? 0 : num(p) ? up[c - 1] : levels([...T.slice(0, c), ends(p) ? '+' : '1'])[c];      /* 游標的高度：接著打的字會在哪一層 */
    const caret = i => { if (i === c) out += `<i class="calc-c${lv(high)}"></i>` };
    T.forEach((x, i) => {
      caret(i); const prev = T[i - 1], next = T[i + 1], bare = !(up[i + 1] > up[i]) && c !== i + 1; let t, k = '';
      if (opens(x)) open++; if (x === ')') open--;
      if (typeof x === 'object') { const n = parts(x.v)[1] !== null; t = html(x.v); k = 'calc-v'; if (tail(next) || next === '^' ? n || x.v < 0 : x.v < 0 && i && !opens(prev)) t = `(${t})` }
      else if (digit(x)) { t = x; let j = i, a = i; while (digit(T[j])) j++; while (digit(T[a - 1])) a--; if (i > a && (j - i) % 3 === 0 && T[a - 1] !== '.' && T[a - 1] !== 'E' && !(T[a - 1] === '-' && T[a - 2] === 'E')) k = 'calc-g' }
      else if (x === 'E') { t = '×10' + (bare ? BOX : ''); k = 'calc-e' } else if (x === '^') t = bare ? BOX : ''; else if (x in UP) t = `<sup>${UP[x]}</sup>`; else t = FN[x] || SIGN[x] || x;
      if (has('+ - * /', x) && (ends(prev) || !has('+ -', x))) k = 'calc-b';
      out += `<span data-i="${i}" class="${(k + lv(up[i])).trim()}">${t}</span>`;
    });
    caret(T.length); return out + (open > 0 ? `<span class="calc-q">${')'.repeat(open)}</span>` : '');
  }
  const WORD = { sq: '²', cu: '³', inv: '⁻¹', E: '×10^', cbrt: '3√' }, plain = T => T.map(x => typeof x === 'object' ? parts(x.v).filter(n => n !== null).join('×10^') : WORD[x] || SIGN[x] || (FN[x] || x).replace(/<\/?sup>/g, '')).join('');

  /* ==================== 面板 ==================== */
  /* 代號、鍵上的字、報讀的字；後三個是按了 2nd 以後的 */
  const sup = (a, b) => `${a}<sup>${b}</sup>`, F = [
    ['2nd', '2nd', '第二功能'], ['sin', 'sin', '正弦 sin', 'asin', sup('sin', '−1'), '反正弦'], ['cos', 'cos', '餘弦 cos', 'acos', sup('cos', '−1'), '反餘弦'], ['tan', 'tan', '正切 tan', 'atan', sup('tan', '−1'), '反正切'], ['(', '(', '左括號', '!', 'n!', '階乘'], [')', ')', '右括號', 'inv', sup('x', '−1'), '倒數'],
    ['sq', sup('x', 2), '平方', 'cu', sup('x', 3), '三次方'], ['^', sup('x', 'y'), '次方', 'r', '<sup>y</sup>√x', 'y 次方根，先輸入 y'], ['sqrt', '√', '平方根', 'cbrt', '<sup>3</sup>√', '立方根'], ['log', 'log', '以 10 為底的對數', 'p10', sup('10', 'x'), '10 的次方'], ['ln', 'ln', '自然對數', 'pe', sup('e', 'x'), 'e 的次方'], ['pi', 'π', '圓周率', 'e', 'e', '自然底數 e']];
  const DEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 5.5h10.2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8.6L3 12zM11.4 9.4l5.2 5.2M16.6 9.4l-5.2 5.2"/></svg>', N = [
    ['7'], ['8'], ['9'], ['del', DEL, '刪除'], ['ac', 'AC', '全部清除'], ['4'], ['5'], ['6'], ['*', '×', '乘'], ['/', '÷', '除以'], ['1'], ['2'], ['3'], ['+', '+', '加'], ['-', '−', '減'], ['0'], ['.', '.', '小數點'], ['E', sup('×10', 'n'), '乘以 10 的幾次方'], ['ans', 'Ans', '上一個答案'], ['=', '=', '等於']];
  const key = ([k, t, say]) => `<button type="button" data-k="${k}"${say ? ` aria-label="${say}"` : ''}>${t || k}</button>`;
  const box = document.createElement('section'); box.id = 'calc'; box.className = 'calc'; box.hidden = true; box.setAttribute('aria-label', '科學計算機');
  box.innerHTML = `<div class="calc-t"><button type="button" data-do="rad"></button><button type="button" data-do="sci">科學記號</button><button type="button" data-do="const" aria-expanded="false">常數</button><button type="button" data-do="past" aria-expanded="false">紀錄</button><button type="button" class="calc-m" data-do="fold"></button><button type="button" class="calc-z" data-do="shut" aria-label="關閉計算機"></button></div>
<div class="calc-d"><div class="calc-x" role="textbox" aria-readonly="true" tabindex="0"><div></div></div><div class="calc-r"></div><p class="vh" role="status"></p></div>
<div class="calc-k"><div class="calc-f" role="group" aria-label="函數">${F.map(key).join('')}</div><div class="calc-n" role="group" aria-label="數字與運算">${N.map(key).join('')}</div><div class="calc-l" hidden></div></div>`;
  document.body.append(box);
  const $ = s => box.querySelector(s), X = $('.calc-x'), line = X.firstChild, R = $('.calc-r'), tell = $('[role=status]'), pad = $('.calc-k'), list = $('.calc-l'), does = Object.fromEntries([...box.querySelectorAll('[data-do]')].map(b => [b.dataset.do, b]));
  const sheet = matchMedia('(max-width:43.99rem),(max-height:30rem)');      /* 和 03-calc.css 的條件一樣 */
  let T = [], c = 0, done = false, last = mem.h[0]?.v, second = false, view = '', fold = false, note = '';

  function paint() {
    line.innerHTML = draw(T, done ? -1 : c); X.setAttribute('aria-label', '算式 ' + (plain(T) || '空白')); box.classList.toggle('done', done);
    let v = null; if (done) v = last; else if (!note && T.some(x => !num(x) && typeof x !== 'object')) try { v = run(T, mem.rad) } catch (e) { }
    R.innerHTML = note || (v === null ? '' : (done ? '' : '= ') + html(v, mem.sci)); R.classList.toggle('calc-no', !!note); R.classList.toggle('long', R.textContent.length > 15);
    const k = line.querySelector('.calc-c'); if (k) { const a = k.getBoundingClientRect(), b = X.getBoundingClientRect(); if (a.left < b.left + 12) X.scrollLeft -= b.left + 12 - a.left; else if (a.right > b.right - 12) X.scrollLeft += a.right - b.right + 12 } else X.scrollLeft = X.scrollWidth;
  }
  function modes() {
    does.rad.textContent = mem.rad ? '弧度' : '度'; does.rad.setAttribute('aria-label', `角度單位：${mem.rad ? '弧度，按一下改用度' : '度，按一下改用弧度'}`); does.rad.classList.toggle('on', !!mem.rad); does.sci.setAttribute('aria-pressed', !!mem.sci);
    F.forEach(([k, t, say, k2, t2, say2], i) => { const b = pad.firstChild.children[i], on = second && k2; b.dataset.k = on ? k2 : k; b.innerHTML = on ? t2 : t; b.setAttribute('aria-label', on ? say2 : say); if (k === '2nd') b.setAttribute('aria-pressed', second) });
  }

  /* ---------- 按鍵 ---------- */
  const put = (...x) => { T.splice(c, 0, ...x); c += x.length }, cut = n => { T.splice(c - n, n); c -= n };
  /* 游標所在的這個數：從哪裡開始、有沒有小數點、有沒有 ×10ⁿ；power 是游標在那個 n 裡，只能打整數 */
  function number() { let a = c, b = c; while (num(T[a - 1])) a--; if (T[a - 1] === 'E' || T[a - 1] === '-' && T[a - 2] === 'E') return { a, power: true }; while (num(T[b])) b++; return { a, dot: T.slice(a, b).includes('.'), e: T[b] === 'E' } }
  /* 3² 再平方、6×10³ 再平方：上標會連在一起看錯，先把前面的括起來 */
  function wrap() { const a = before(T, c); if (has('sq cu inv', T[c - 1]) || num(T[c - 1]) && T.slice(a, c).includes('E')) { T.splice(c, 0, ')'); T.splice(a, 0, '('); c += 2 } }
  function press(k) {
    note = '';
    if (k === '2nd') { second = !second; return modes() } if (second) { second = false; modes() }
    if (k === '=') return equal(); if (k === 'ac') { T = []; c = 0; done = false; return paint() }
    if (k === 'del') { if (done) { done = false; c = T.length } else if (c) cut(1); return paint() }
    if (k === 'ans') { if (last === undefined) { note = '還沒有上一個答案'; return paint() } k = { v: last } }
    if (done) { done = false; T = has('+ - * / ^ r E', k) || tail(k) ? [{ v: last }] : []; c = T.length }
    const p = T[c - 1], n = number(), wait = p === 'E' || p === '-' && T[c - 2] === 'E';      /* wait：×10 的次方還沒打，只能接數字 */
    if (k === 'p10' || k === 'pe') { if (ends(p)) put('*'); if (!wait) put(...(k === 'pe' ? ['e'] : ['1', '0']), '^') }
    else if (digit(k)) { if (ends(p) && !num(p)) put('*'); if (p === '0' && c - n.a === 1 && !n.power) cut(1); put(k) }
    else if (k === '.') { if (!n.dot && !n.power) { if (ends(p) && !num(p)) put('*'); if (!digit(p)) put('0'); put('.') } }
    else if (k === 'E') { if (num(p)) { if (!n.e && !n.power) put('E') } else { if (ends(p)) put('*'); if (!wait) put('1', '0', '^') } }
    else if (k === '-') { if (has('+ -', p)) cut(1); if (!has('+ -', T[c - 1])) put('-') }
    else if (has('+ * /', k)) { while (has('+ - * /', T[c - 1])) cut(1); if (ends(T[c - 1])) put(k) }
    else if (k === ')') { let d = 0; for (const x of T.slice(0, c)) d += opens(x) - (x === ')'); if (d > 0 && ends(p)) put(')') }
    else if (tail(k) || k === '^') { if (ends(p)) { wrap(); put(k) } }
    else if (k === 'r') { if (ends(p)) put('r'); else note = '先輸入 y，再按這個鍵' }
    else if (!wait) { if (ends(p)) put('*'); put(k) }      /* 括號、函數、π、答案 */
    paint();
  }
  function equal() {
    if (done || !T.length) return;
    try { last = run(T, mem.rad); done = true; mem.h = [{ t: T.slice(), v: last }, ...mem.h].slice(0, 30); save(); tell.textContent = '等於 ' + speak(last, mem.sci) } catch (e) { if (!SAY[e]) throw e; note = SAY[e]; tell.textContent = note }
    paint();
  }

  /* ---------- 常數和紀錄：蓋在按鍵上面的清單，選一筆就填進算式 ---------- */
  function look(v) {
    view = v; if (v) setFold(false); list.hidden = !v; for (const k of ['const', 'past']) does[k].setAttribute('aria-expanded', v === k); for (const e of [...pad.children].slice(0, 2)) e.inert = !!v; if (!v) return;
    const item = (i, a, b) => `<li><button type="button" data-n="${i}">${a}${b}</button></li>`;
    if (v === 'const') list.innerHTML = '<ul>' + CONST.map(([t, n, u], i) => item(i, `<span>${t}</span>`, `<span><b>${html(+n, n.includes('E'))}</b> ${u}</span>`)).join('') + '</ul>';
    else list.innerHTML = mem.h.length ? '<ul>' + mem.h.map((x, i) => item(i, `<span class="calc-s">${draw(x.t)}</span>`, `<b>= ${html(x.v)}</b>`)).join('') + '</ul><button type="button" class="calc-w">清除紀錄</button>' : '<p>還沒有紀錄。按 = 算過的，都會留在這裡。</p>';
    list.scrollTop = 0;
  }
  function fill(x) {
    if (done) { T = []; c = 0; done = false } note = ''; const p = T[c - 1]; look('');
    if (has('E', p) || p === '-' && T[c - 2] === 'E') { note = '先把 ×10 的次方打完'; return paint() } if (ends(p)) put('*'); put(...x); paint();
  }
  list.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.matches('.calc-w')) { mem.h = []; save(); look('past') } else if (view === 'past') fill([{ v: mem.h[b.dataset.n].v }]); else fill([...CONST[b.dataset.n][1]]); X.focus({ preventScroll: true });
  });

  /* ---------- 打開、收起、關閉 ---------- */
  let back = null;
  const room = () => document.body.style.setProperty('--calc-h', box.hidden || !sheet.matches ? '0px' : box.offsetHeight - (fold ? pad.offsetHeight : 0) + 'px');      /* 內頁最下面多留這麼高，最後一題才捲得上來 */
  function setFold(v) { fold = v && sheet.matches; box.classList.toggle('fold', fold); box.style.setProperty('--fold', pad.offsetHeight + 'px'); pad.inert = fold; does.fold.setAttribute('aria-label', fold ? '展開按鍵' : '收起按鍵，只留答案'); room() }
  function open() {
    if (!box.hidden) return; box.hidden = false; btn.setAttribute('aria-expanded', 'true'); look(''); setFold(false); paint(); X.focus({ preventScroll: true });
    if (!mem.used) { mem.used = 1; save() }
    if (sheet.matches && 'CloseWatcher' in window) try { back = new CloseWatcher(); back.onclose = () => { back = null; shut() } } catch (e) { }      /* Android 的返回鍵：先關計算機，不離開這一頁 */
  }
  function shut() { if (box.hidden) return; const mine = box.contains(document.activeElement); box.hidden = true; box.style.removeProperty('--y'); btn.setAttribute('aria-expanded', 'false'); room(); const w = back; back = null; w?.destroy(); if (mine) btn.focus({ preventScroll: true }) }
  btn.addEventListener('click', () => box.hidden ? open() : shut());
  const DO = { shut, fold: () => { if (!fold && view) look(''); setFold(!fold) }, const: () => look(view === 'const' ? '' : 'const'), past: () => look(view === 'past' ? '' : 'past'), rad: () => { mem.rad = +!mem.rad; save(); modes(); if (done) { done = false; c = T.length } note = ''; paint() }, sci: () => { mem.sci = +!mem.sci; save(); modes(); paint() } };

  /* 手指一碰到就算按下去，兩隻拇指輪流按才跟得上；鍵盤和報讀軟體用 click。held：剛才已經算過的那個鍵。刪除鍵按住不放會一直刪 */
  let held = null, rep = 0; const stop = () => clearTimeout(rep);
  pad.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (!b || e.button) return; held = b; const k = b.dataset.k; press(k); stop(); if (k === 'del') { const again = () => { press(k); rep = setTimeout(again, 70) }; rep = setTimeout(again, 450) } });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, stop);
  pad.addEventListener('click', e => { const b = e.target.closest('[data-k]'), was = held; if (!b) return; held = null; if (!e.detail || was !== b) press(b.dataset.k) });
  box.addEventListener('mousedown', e => { if (e.target.closest('button') && !e.target.closest('.calc-l')) e.preventDefault() });      /* 用滑鼠按鍵時，焦點留在算式上，才能接著打字 */
  /* 首頁一滑一頁：在計算機上的手指、滾輪不算 */
  for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) box.addEventListener(t, e => e.stopPropagation(), { passive: true });
  box.addEventListener('wheel', e => { e.stopPropagation(); if (!e.ctrlKey && !list.contains(e.target)) e.preventDefault() }, { passive: false });

  /* 點算式的哪裡，游標就到哪裡 */
  function aim(x) { if (done) done = false; note = ''; c = 0; for (const s of line.querySelectorAll('[data-i]')) { const r = s.getBoundingClientRect(); if (x > r.left + r.width / 2) c = +s.dataset.i + 1 } paint() }

  /* 拖上面那一塊：手機往下拖是收起、再往下是關閉；寬螢幕是把卡片移開 */
  let drag = null, slid = 0, at = { x: 0, y: 0 };
  const place = () => { if (sheet.matches || box.hidden) { box.style.removeProperty('translate'); return } const r = box.getBoundingClientRect(), dx = r.left - at.x, dy = r.top - at.y; at.x = Math.min(innerWidth - r.width - 8 - dx, Math.max(8 - dx, at.x)); at.y = Math.min(innerHeight - r.height - 8 - dy, Math.max(56 - dy, at.y)); box.style.translate = `${at.x}px ${at.y}px` };
  box.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary || !e.target.closest('.calc-t,.calc-d')) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: at.x, y0: at.y, t: e.timeStamp, on: false, text: !!e.target.closest('.calc-x') } });
  addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.hypot(dx, dy) < 8) return; if (drag.text && Math.abs(dx) > Math.abs(dy)) { drag = null; return } drag.on = true; box.classList.add('drag') }
    if (sheet.matches) { const f = fold ? pad.offsetHeight : 0; drag.y1 = Math.max(-f, dy); box.style.setProperty('--y', drag.y1 + 'px') } else { at = { x: drag.x0 + dx, y: drag.y0 + dy }; box.style.translate = `${at.x}px ${at.y}px`; place() }
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => {
    if (e.pointerId !== drag?.id) return; const d = drag; drag = null; if (!d.on) { if (t === 'pointerup' && d.text) aim(e.clientX); return }
    slid = e.timeStamp; box.classList.remove('drag'); if (!sheet.matches) return; const y = d.y1, h = pad.offsetHeight, v = (e.clientY - d.y) / Math.max(1, e.timeStamp - d.t);      /* v：每毫秒幾像素，輕輕一甩也算 */
    if (t === 'pointercancel') { } else if (fold) { if (y < -h * .3 || v < -.4) setFold(false); else if (y > 36 || v > .4) shut() } else if (y > h + 24) shut(); else if (y > h * .3 || v > .4) { look(''); setFold(true) } box.style.removeProperty('--y');
  });
  box.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && e.timeStamp - slid > 80) DO[b.dataset.do]() });

  /* ---------- 鍵盤：數字、運算符號照打；sin、sqrt、pi、ans 這些直接打名字，E 是 ×10ⁿ ---------- */
  const TYPE = { ',': '.', 'x': '*', 'X': '*', '×': '*', '÷': '/', 'e': 'e', 'E': 'E', '=': '=', 'Backspace': 'del', 'Delete': 'ac' }, NAME = { sin: 'sin', cos: 'cos', tan: 'tan', log: 'log', ln: 'ln', sqrt: 'sqrt', pi: 'pi', ans: 'ans' }; let word = '';
  box.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; const k = e.key, onKey = e.target.closest('button'), eat = f => { e.preventDefault(); e.stopPropagation(); f?.() };
    if (/^(Arrow|Page|Home|End| )/.test(k)) { e.stopPropagation(); if (!list.contains(e.target) && !(k === ' ' && onKey)) e.preventDefault() }      /* 首頁的上下鍵是翻頁，在這裡不是 */
    if (k === 'Escape') return eat(view ? () => { look(''); X.focus({ preventScroll: true }) } : shut); if (view && list.contains(e.target)) return;
    const move = { ArrowLeft: c - 1, ArrowRight: c + 1, Home: 0, End: T.length }[k]; if (move !== undefined) return eat(() => { done = false; note = ''; c = Math.max(0, Math.min(T.length, move)); paint() });
    if (k === 'Enter') { if (!onKey) eat(() => press('=')); return }
    if (/^[0-9.+\-*/()^!]$/.test(k) || k in TYPE) { word = ''; if (view) look(''); return eat(() => press(TYPE[k] || k)) }
    if (/^[a-z]$/i.test(k)) { const fit = w => Object.keys(NAME).some(n => n.startsWith(w)), w = word + k.toLowerCase(); word = fit(w) ? w : fit(k.toLowerCase()) ? k.toLowerCase() : ''; if (word in NAME) { const n = NAME[word]; word = ''; if (view) look(''); press(n) } eat() }
  });

  addEventListener('resize', () => { if (box.hidden) return; if (!sheet.matches && fold) setFold(false); else setFold(fold); place() });
  sheet.addEventListener('change', () => { at = { x: 0, y: 0 }; box.style.removeProperty('translate') });
  /* 還沒用過的人：第一次捲到練習題時，圖示亮三下 */
  if (!mem.used && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); if (!mem.used) Solunar.hint(btn) }); document.querySelectorAll('.ex').forEach(e => io.observe(e)) }
  modes(); Solunar.calc = { open, shut };
})();
