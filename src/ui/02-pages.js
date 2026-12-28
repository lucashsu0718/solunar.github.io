/* 一頁一頁：滑一下只到下一頁；到了那一頁，動畫照自己的速度播完；播完控制列會亮，換你動手。
   手指碰著的時候由瀏覽器捲，放手以後、還有滾輪和鍵盤，由這裡一次翻一頁（下面「翻頁」那一段）。沒有 JavaScript 時是普通的長頁面。

   .scene 裡的每一個 .beat 是一頁。畫面的樣子全部由進度 p 決定，p 由時間推著走，不跟手指：
     data-at="起 迄"   這一頁的動畫從哪裡播到哪裡。上一頁的迄到這一頁的起，是鏡頭飛過來的路。
                       後面可以再寫一個數字：中間有一段畫面不動時，直接從那裡開始飛，才不會滑了卻沒有反應
     data-s="飛 播"    飛過來幾秒、播幾秒
     data-ask="…"      播完以後控制列上的字，例如「左右拖，改變緯度」。沒寫的那一頁就不能拖。寫成「早上｜傍晚」會分在把手的兩邊
     data-late=".4"    鏡頭飛了四成，字幕才出現（舊的標籤要先退場）。不寫數字就是飛到了才出現
     data-rest="p"     播完再慢慢走回 p 停著。最後一格不是最好看的那一格時用，例如太陽下山了要回到正午
     data-flip         畫面是往左走的：手指往左拖才是往前。沒寫就是往右拖往前
     data-quiet        控制列縮成右下角的一顆圓鈕
   還沒播完就滑走、往回滑、一次跳好幾頁：都不快轉，畫面暗一下，直接換過去。 */
(() => {
  const { clamp, mix, ramp, still } = Solunar, root = document.documentElement, nums = s => (s || '').split(' ').filter(Boolean).map(Number);
  const list = [], acts = new Set(), reels = [], query = new URLSearchParams(location.search), only = query.get('only'), fix = only && query.has('at') ? +query.get('at') : null;      /* 開發用：網址加 ?only=sky，只跑 .sky 那一個場景；再加 &at=.25，畫面就停在進度 .25 */
  let raf = 0, last = 0;

  /* 播放、暫停、重播是同一顆鈕。外層的 data-play 是 play（正在播）、stop（停著）、drag（正在拖）、done（播完），決定露出哪一個圖案 */
  const GO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="go-1" d="M8.6 5.4v13.2L19 12z"/><path class="go-2" d="M7.4 5.6h3.3v12.8H7.4zM13.3 5.6h3.3v12.8h-3.3z"/><path class="go-3" d="M18.4 8.2A7.4 7.4 0 1 0 19.4 12M18.9 4.2v4.4h-4.4"/></svg>', SAY = { play: '暫停動畫', stop: '繼續播放', drag: '繼續播放', done: '重播動畫' };

  /* ---------- 時間 ---------- */
  /* 前 a 秒慢慢加速、中間等速、最後 b 秒慢慢停。t 從 0 走到 T，傳回 0 到 1 */
  function glide(t, T, a, b) {
    if (t >= T) return 1; const k = Math.min(1, T / (a + b)), f = u => u * u * u * (1 - u / 2); a *= k; b *= k;
    const v = 1 / (T - (a + b) / 2); return t <= 0 ? 0 : t < a ? v * a * f(t / a) : t > T - b ? 1 - v * b * f((T - t) / b) : v * (t - a / 2);
  }
  /* 接下來要走的路，一段一段。to 走到哪、T 幾秒 */
  const start = (s, ...todo) => { s.todo = todo; s.at = 0; s.from = s.p; s.goal = null; wake() };
  const film = q => ({ to: q.z, T: q.run, a: Math.min(.9, q.run * .3), b: Math.min(1.4, q.run * .4) }), part = s => { const q = s.pages[s.i]; return q && q.z > q.a ? clamp((s.p - q.a) / (q.z - q.a)) : 1 };

  function advance(s, dt) {
    if (s.cut) {      /* 暗一下，換過去 */
      const c = s.cut; c.t += dt; if (c.t >= .17 && !c.done) { c.done = true; s.p = c.to } s.veil.style.opacity = clamp(c.t < .2 ? c.t / .17 : 1 - (c.t - .2) / .34).toFixed(3);
      if (c.t > .54) { s.cut = null; start(s, ...c.todo) } return;
    }
    /* 用手拖：畫面追著手指走，但是再快也只到平常的四倍半，不會一下衝過去 */
    if (s.goal !== null) { const q = s.pages[s.i], d = s.goal - s.p, v = (q.z - q.a) / Math.max(.8, q.run * .22) * dt; s.p = Math.abs(d) < 2e-4 ? s.goal : s.p + clamp(d * (1 - Math.exp(-dt * 16)), -v, v); if (s.p === s.goal && s.mode !== 'drag') s.goal = null; return }
    const g = s.todo[0]; if (!g || s.mode === 'stop') return;
    s.at += dt; s.p = mix(s.from, g.to, glide(s.at, g.T, g.a ?? g.T * .45, g.b ?? g.T * .55));
    if (s.at >= g.T) { s.todo.shift(); s.at = 0; s.from = s.p = g.to; if (!s.todo.length && s.mode === 'play') finish(s); if (!s.todo.length) ahead(s) }
  }
  /* 播完了。第一次播完時自己往回動一下再回來，讓人看到畫面跟著控制列走 */
  function finish(s) { s.mode = 'done'; const q = s.pages[s.i]; if (still.matches) return; if (q.rest !== q.z) return start(s, { to: s.p, T: .8 }, { to: q.rest, T: 2.6 }); if (!q.ask || s.taught) return; s.taught = true; start(s, { to: s.p, T: .9 }, { to: mix(q.z, q.a, .2), T: 1.1 }, { to: q.z, T: 1.1 }) }
  function dip(s, to, ...todo) { s.cut = { t: 0, to, todo, done: false }; s.todo = []; s.goal = null; wake() }

  function turn(s, i) {
    const old = s.i, q = s.pages[i], b = s.pages[old], end = s.pages[s.n].z; s.i = i; s.mode = 'play'; s.frozen = false; s.off = s.p;
    if (still.matches) { s.p = q.rest; s.todo = []; s.goal = null; s.mode = 'done' }
    else if (old < 0) { if (i === s.n && s.p >= end) { s.todo = []; s.mode = 'done' } else { s.p = q.a; start(s, { to: q.a, T: .55 }, film(q)) } }
    else if (i === old + 1 && s.p > mix(b.a, b.z, .94)) { if (s.p < q.off) s.p = q.off; s.off = s.p; start(s, { to: q.a, T: q.fly }, film(q)) }
    else if (i > old) dip(s, q.a, film(q)); else { dip(s, q.rest); s.mode = 'done' }
    s.dots.forEach((e, k) => e.classList.toggle('on', k === i));
  }

  /* ---------- 場景 ---------- */
  /* 準備 3D 的程式和圖片要零點幾秒，這段時間整頁會卡住。所以前一個場景播完、停著看的時候，就先準備下一個，滑過去才會順。滑得比這還快的，快看到時再準備 */
  const prepare = s => { if (!s || s.ready) return; s.ready = true; if (s.o.start?.() === false) s.pages.forEach(q => q.ask = '') }, idle = window.requestIdleCallback || (f => setTimeout(f, 300)), ahead = s => idle(() => prepare(list[list.indexOf(s) + 1]));
  const watch = new IntersectionObserver(es => { es.forEach(e => { const s = list.find(x => x.el === e.target); s.near = e.isIntersecting; if (s.near) prepare(s); else s.o.rest?.() }); wake() }, { rootMargin: '60% 0px' });
  /* o：start 第一次快看到時叫一次（傳回 false 表示沒有會動的畫面，控制列就不叫人拖）、frame(p, t, dt) 畫一格、live 不播的時候也要一直畫、rest 離開畫面時 */
  function scene(el, o) {
    if (!el || (only && !el.matches('.' + only))) return;
    const pages = [...el.querySelectorAll('.beat')].map(e => { const [a, z, off = 0] = nums(e.dataset.at), [fly = 1.2, run = 4] = nums(e.dataset.s); return { e, a, z, off, fly, run, rest: +(e.dataset.rest || z), way: 'flip' in e.dataset ? -1 : 1, ask: e.dataset.ask || '', late: 'late' in e.dataset ? +e.dataset.late || 1 : 0, quiet: 'quiet' in e.dataset } });
    const s = { el, o, pages, n: pages.length - 1, pin: el.querySelector('.pin'), i: -1, p: pages[0].a, off: 0, t: 8, todo: [], at: 0, from: 0, goal: null, cut: null, mode: '', near: false, ready: false, dirty: true, taught: false, frozen: false, calm: 0 };
    pages.forEach((q, j) => q.e.addEventListener('focusin', () => { if (j !== s.i) me.page(j) }));      /* 用 Tab 走到別頁的連結：翻過去 */
    control(s); list.push(s); watch.observe(el);
    /* 場景裡自己的按鈕用。to：停下自動播放，走到這一頁的進度 p（now：直接換過去，不走）。page：換到第 i 頁 */
    const me = {
      redraw() { s.dirty = true; wake() }, get p() { return s.p },
      to(p, now) { Object.assign(s, { mode: 'stop', frozen: false, taught: true, todo: [], cut: null, goal: p }); if (now) s.p = p; s.veil.style.opacity = 0; wake() },
      page(i) { scrollTo({ top: scrollY + el.getBoundingClientRect().top + i * s.pin.offsetHeight, behavior: Math.abs(i - s.i) === 1 && !still.matches ? 'smooth' : 'instant' }) }
    }; return me;
  }
  /* 一格。傳回 true：還在動，要再畫下一格 */
  function show(s, dt) {
    const H = innerHeight, r = s.el.getBoundingClientRect(), h = s.pin.offsetHeight;
    if (r.bottom <= 0 || r.top >= H) { if (s.i >= 0) Object.assign(s, { i: -1, todo: [], goal: null, cut: null, mode: '', dirty: true }); s.p = r.top >= H ? s.pages[0].a : s.pages[s.n].z; s.veil.style.opacity = 0; return false }
    const pos = clamp(-r.top / h, 0, s.n); if (r.top < H * .45 && r.bottom > H * .55) { const i = s.i < 0 || Math.abs(pos - s.i) > .55 ? Math.round(pos) : s.i; if (i !== s.i) turn(s, i) }
    words(s, pos, h); if (s.i >= 0) advance(s, dt); if (fix !== null) s.p = fix;
    /* 海浪、日冕這種一直會動的：播完、停下來以後兩秒開始慢下來，五秒就靜止。不搶注意力，也不耗電；再動手或翻頁就又活過來 */
    s.calm = s.mode === 'play' || s.mode === 'drag' || s.cut || s.goal !== null || s.todo.length ? 0 : s.calm + dt; const pace = 1 - ramp(s.calm, 2, 5), live = s.o.live && !still.matches && !s.frozen && pace > 0; if (live) s.t += dt * pace;
    if (s.p !== s.was || live || s.dirty) { s.was = s.p; s.dirty = false; s.o.frame(s.p, s.t, live ? dt * pace : dt) } panel(s);
    return live || !!s.cut || s.goal !== null && s.goal !== s.p || s.todo.length > 0 && s.mode !== 'stop';
  }
  /* 字幕跟著手指走一小段，畫面本身不動：手指一碰就有反應，才知道正在翻頁 */
  function words(s, pos, h) {
    s.pages.forEach((q, j) => {
      const d = pos - j, k = clamp((Math.abs(d) - .06) / .34), v = +((1 - k * k * (3 - 2 * k)) * (q.late && j === s.i && s.p < q.a ? clamp(((s.p - s.off) / (q.a - s.off) - q.late) / .15 + 1) : 1)).toFixed(3), y = still.matches || !v ? 0 : +(-d * h * .42).toFixed(1); if (v === q.v && y === q.y) return; q.v = v; q.y = y;
      q.e.style.opacity = v; q.e.style.transform = y ? `translate3d(0,${y}px,0)` : 'none'; q.e.classList.toggle('away', v < .01);      /* 看不到的只是變透明，螢幕閱讀器還是可以一路唸下去 */
    });
  }

  /* ---------- 控制列：播放中是一顆小膠囊；播完展開、發亮，換你拖。右邊的箭頭是下一頁 ---------- */
  function control(s) {
    const safe = s.pin.querySelector('.safe');
    safe.insertAdjacentHTML('beforeend', `<i class="veil" aria-hidden="true"></i><p class="leaves" aria-hidden="true">${'<i></i>'.repeat(s.n + 1)}</p><div class="remote" role="group" aria-label="這一頁的動畫"><button type="button" class="remote-go">${GO}</button><label class="remote-bar"><span class="remote-ask" aria-hidden="true"></span><i class="remote-knob" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/></svg></i><input type="range" min="0" max="1" step=".001" value="0" aria-label="拖曳來控制這一頁的動畫"></label><button type="button" class="remote-next" aria-label="下一頁"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.4l6 6 6-6"/></svg></button><i class="ring" aria-hidden="true"></i></div>`);
    s.veil = safe.querySelector('.veil'); s.dots = [...safe.querySelectorAll('.leaves i')]; s.box = safe.querySelector('.remote'); s.go = s.box.querySelector('.remote-go'); s.ask = s.box.querySelector('.remote-ask'); s.bar = s.box.querySelector('input');
    s.go.addEventListener('click', () => {
      const q = s.pages[s.i]; if (!q || s.cut) return; s.frozen = s.mode === 'play'; if (s.frozen) s.mode = 'stop'; else if (s.mode === 'stop') { s.mode = 'play'; if (!s.todo.length) start(s, { ...film(q), T: Math.max(.8, q.run * (1 - part(s))) }) } else { s.mode = 'play'; dip(s, q.a, film(q)) } wake();
    });
    s.box.querySelector('.remote-next').addEventListener('click', onward);
    const seek = k => { const q = s.pages[s.i]; s.goal = mix(q.a, q.z, clamp(k)); wake() }, hold = () => { if (s.mode !== 'drag') s.after = s.mode === 'play' && part(s) < 1 ? 'play' : ''; s.mode = 'drag'; s.frozen = false; s.todo = []; s.cut = null; s.veil.style.opacity = 0; s.taught = true };
    /* 放手：剛才還在播的就接著播，不然停在放手的地方 */
    const drop = () => { if (s.mode !== 'drag') return; const q = s.pages[s.i], k = (s.goal - q.a) / (q.z - q.a); s.mode = k > .995 ? 'done' : 'stop'; if (s.after && k <= .995) { s.mode = 'play'; start(s, { ...film(q), T: Math.max(.8, q.run * (1 - part(s))) }) } wake() };
    s.bar.addEventListener('input', () => { hold(); seek(+s.bar.value) }); s.bar.addEventListener('change', drop);
    s.bar.addEventListener('keydown', e => { if (s.mode === 'play' && /^(Arrow|Page|Home|End)/.test(e.key)) s.mode = 'stop'; const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = clamp(+s.bar.value + d * .05); hold(); s.bar.value = k; seek(k); drop() });      /* 鍵盤一次走百分之五；正在播的話先停下來，不然馬上又往前播，看不出按了 */
    /* 直接在畫面上左右拖也可以。上下滑還是翻頁：樣式裡寫了 touch-action:pan-y。已經播到底又往前拖：暗一下，從頭跟著手指再走一次 */
    let id = null, on = false, x0 = 0, y0 = 0, k0 = 0, way = 1, slid = 0;
    s.pin.addEventListener('pointerdown', e => { const q = s.pages[s.i]; if (!e.isPrimary || e.button || !q?.ask || s.cut || s.p < q.a - 1e-6 || e.target.closest('a,button,label')) return; id = e.pointerId; on = false; x0 = e.clientX; y0 = e.clientY });
    s.pin.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const dx = e.clientX - x0;
      if (!on) { if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; on = true; x0 += Math.sign(dx) * 7; way = s.pages[s.i].way; k0 = part(s); try { s.pin.setPointerCapture(id) } catch (x) { } hold(); s.el.classList.add('held'); if (k0 > .97 && dx * way > 0) { k0 = 0; s.p = s.pages[s.i].a; s.veil.animate({ opacity: [.9, 0] }, { duration: 420, easing: 'ease-out' }) } }
      const k = clamp(k0 + way * (e.clientX - x0) / (s.pin.clientWidth * .8)); s.bar.value = k; seek(k);
    });
    for (const t of ['pointerup', 'pointercancel']) s.pin.addEventListener(t, e => { if (e.pointerId !== id) return; id = null; if (on) { slid = e.timeStamp; s.el.classList.remove('held'); drop() } });
    /* 點一下畫面：播放中就停、停著就接著播；播完了就讓控制列再亮一次，告訴人手要放在哪裡 */
    s.pin.addEventListener('click', e => { if (e.timeStamp - slid < 60 || e.target.closest('a,button,label') || getSelection()?.toString()) return; if (s.mode === 'done') s.box.lastElementChild.getAnimations().forEach(a => { a.cancel(); a.play() }); else s.go.click() });
  }
  function panel(s) {
    const q = s.pages[s.i], m = q ? s.mode : 'play', k = !q ? 0 : +(s.goal === null ? part(s) : (s.goal - q.a) / (q.z - q.a)).toFixed(4), id = m + (q ? s.i : '');
    if (id !== s.shown) { s.shown = id; s.box.dataset.play = m; s.el.dataset.page = q ? s.i : ''; s.el.dataset.done = m === 'done' ? s.i : ''; s.box.classList.toggle('free', !!q?.ask); s.box.classList.toggle('mini', !!q?.quiet); s.box.classList.toggle('off', !q); const [w, x] = (q?.ask || '').split('｜'); s.ask.textContent = w; if (x) s.ask.innerHTML = `<b>${w}</b><b>${x}</b>`; s.box.classList.toggle('two', !!x); s.go.setAttribute('aria-label', SAY[m] || SAY.play); s.bar.disabled = !q?.ask }
    if (k !== s.k) { s.k = k; s.pin.style.setProperty('--k', k); if (m !== 'drag') s.bar.value = k; const n = Math.round(k * 20) * 5; if (n !== s.said && m !== 'play') s.bar.setAttribute('aria-valuetext', (s.said = n) + '%') }
  }

  /* ---------- 沒有黏住的段落：el 露出 at 這麼多時，花 T 秒把 f 從 0 播到 1，只播一次。減少動態時直接給 1 ---------- */
  function play(el, T, f, at = .5) {
    if (!el) return; if (still.matches) return f(1); f(0); const a = { T, f, t: 0 }, io = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; io.disconnect(); acts.add(a); wake() }, { threshold: at }); io.observe(el);
  }

  /* 一張一張、一天一天往下播：el 露出 at 這麼多時才計時，每 T 秒叫一次 next()，next 傳回 false 就是播到底了。
     box 是放播放鈕的那一塊，按鈕由這裡加進去；tick(k) 拿到這一格播了幾成；again() 是重播之前要做的事。使用者自己動手時叫 stop() */
  function reel(el, box, T, { next, tick, again, at = .6, where = 'afterbegin', name = '自動播放' }) {
    const a = { T, t: 0, see: false, m: '', tick, next }, b = document.createElement('button'); b.type = 'button'; b.className = 'go'; b.innerHTML = GO; box.insertAdjacentElement(where, b);
    const set = m => { if (m === a.m) return; a.m = box.dataset.play = m; b.setAttribute('aria-label', { play: '暫停', stop: '開始', done: '重新' }[m] + name); if (m !== 'play') tick?.(1); else { a.t = 0; wake() } }; a.end = () => set('done');
    b.addEventListener('click', () => { if (a.m === 'done') again?.(); set(a.m === 'play' ? 'stop' : 'play') });
    new IntersectionObserver(es => { a.see = es[es.length - 1].isIntersecting; if (a.see) wake() }, { threshold: at }).observe(el); reels.push(a); set(still.matches ? 'stop' : 'play'); return { stop() { if (a.m === 'play') set('stop') } };
  }

  function tick(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000); last = now; if (document.hidden) return; let busy = false;
    for (const s of list) if (s.near && show(s, dt)) busy = true;
    for (const a of acts) { a.t += dt; a.f(clamp(a.t / a.T)); if (a.t >= a.T) acts.delete(a); busy = true }
    for (const a of reels) if (a.m === 'play' && a.see) { a.t += dt; a.tick?.(clamp(a.t / a.T)); if (a.t >= a.T) { a.t = 0; if (a.next() === false) a.end() } busy = true }
    if (busy && !raf) raf = requestAnimationFrame(tick);      /* 上面的場景自己叫過 wake 的話，下一格已經排好了；再排一次會愈疊愈多 */
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { list.forEach(s => s.dirty = true); wake() }); document.addEventListener('visibilitychange', wake);

  /* ---------- 翻頁 ---------- */
  const parts = () => [...document.querySelectorAll('.home>:is(.scene,.band)')];
  /* 一個停靠點：哪一段 e 的第幾頁 i（共 n 頁），end 是比畫面高的段落的尾。place 算它現在的捲動位置：手機轉了方向、網址列收起來以後再算一次，還是同一頁 */
  const place = q => { if (!q.e) return q.y; const r = q.e.getBoundingClientRect(); return Math.round(Math.min(scrollY + (q.end ? r.bottom - innerHeight : r.top + q.i * r.height / q.n), root.scrollHeight - innerHeight)) };
  /* 所有的停靠點，由上到下；y 是捲動位置 */
  function stops() {
    const all = parts().flatMap(e => { const n = e.matches('.scene') ? e.querySelectorAll('.snap').length : 1, a = Array.from({ length: n }, (_, i) => ({ e, i, n })); return e.matches('.tall') ? [...a, { e, end: true }] : a });
    all.forEach(q => q.y = place(q)); return all.filter((q, i) => !i || q.y > all[i - 1].y);
  }
  const after = (d, y) => { const all = stops(); return d > 0 ? all.find(q => q.y > y + 3) : all.reverse().find(q => q.y < y - 3) };      /* 從 y 往下（d 是負的就往上）的下一個停靠點 */
  /* aim：正要去的停靠點。run：這一次滑行的編號，換號碼就是停掉。free 停掉並還原；keep：瀏覽器自己的停靠先不要開，不然滑到一半會馬上跳到最近的一頁 */
  let aim = null, run = 0, timer = 0; const free = keep => { run++; aim = null; clearTimeout(timer); Object.assign(root.style, { scrollSnapType: keep ? 'none' : '', overflow: '', scrollbarGutter: '' }) };
  /* 按箭頭、滾輪、鍵盤：平順地捲過去 */
  const glideTo = q => { free(); aim = q; timer = setTimeout(() => aim = null, 700); scrollTo({ top: q.y, behavior: still.matches ? 'auto' : 'smooth' }) };
  function go(d) { const q = after(d, aim ? place(aim) : scrollY); if (q) glideTo(q) }
  /* 手指放開以後：不讓瀏覽器自己滑，從手指的速度 v（每毫秒幾像素）接下去，慢慢停在 q 這一頁，不會頓一下。瀏覽器的慣性停不掉，只能讓整頁暫時不能捲，等它過去（不到一秒；手指再碰到就馬上放開）。
     to：q 的捲動位置。e、u：離 to 還有多遠、現在多快。手機正忙、瀏覽器已經多滑了一段的話，就從真正的位置接下去。減少動態時直接到 */
  function coast(q, v) {
    free(); const me = run, t0 = performance.now(); aim = q; Object.assign(root.style, { scrollSnapType: 'none', overflow: 'hidden', scrollbarGutter: 'stable' }); let to = place(q), W = innerWidth, H = innerHeight, e, u = v * 1000, w, last;
    const step = now => {
      if (me !== run) return; if (innerWidth !== W || innerHeight !== H) { W = innerWidth; H = innerHeight; to = place(q) }
      const y = scrollY - to, dt = last ? clamp((now - last) / 1000, 0, .05) : .016, held = now - t0; last = now; if (!paged() || held > 1e3 && Math.abs(y) < 1 || held > 1800) return free();
      if (!w || Math.abs(y - e) > 2) { e = y; if (e * u > 0) u = 0 } if (still.matches) e = u = 0; w ||= clamp(Math.abs(u / (e || 1)), 11, 40);
      const c = (u + w * e) * dt, k = Math.exp(-w * dt); e = (e + c) * k; u = (u - w * c) * k; if (Math.abs(e) < .6) { e = u = 0; aim = null } if (Math.abs(y - e) >= .5) scrollTo({ top: to + e, behavior: 'instant' }); requestAnimationFrame(step);
    }; requestAnimationFrame(() => requestAnimationFrame(step));
  }
  const middle = () => parts().find(x => { const r = x.getBoundingClientRect(); return r.top <= innerHeight / 2 && r.bottom > innerHeight / 2 }), inside = (e, d) => { const r = e?.getBoundingClientRect(); return !!e?.matches('.tall') && (d > 0 ? r.bottom > innerHeight + 6 : r.top < -6) };      /* inside：在比畫面高的段落裡，往那個方向還有東西沒看到 */
  /* 兩指放大來看的時候不翻頁，讓人隨便移動 */
  window.visualViewport?.addEventListener('resize', () => root.classList.toggle('zoomed', visualViewport.scale > 1.01));
  const paged = () => root.classList.contains('paged') && !root.classList.contains('zoomed') && !document.body.style.overflow;
  /* 手指：碰著的時候由瀏覽器捲，不攔截；放手以後由 coast 接手，再用力也只翻一頁，輕輕滑也翻得過去。瀏覽器自己的停靠留著當備用：手機正忙、程式慢了一步的時候，由它先擋住（只靠它不夠：很用力滑會衝過兩頁，滑得慢又會彈回去）。
     比畫面高的段落（.tall）裡照平常捲，快到頭或尾的時候才接手，讓它停在那裡。iPhone 自己停得很準，不用接手 */
  let base = null, y0 = 0, trail = [], at = null; const ios = CSS.supports('-webkit-touch-callout', 'none');
  addEventListener('touchstart', e => {
    const to = aim; if (e.touches.length > 1 || ios || !paged()) { if (base) free(); base = null; return }
    free(!!to); y0 = scrollY; at = middle(); trail = [[e.timeStamp, e.touches[0].clientX, e.touches[0].clientY]];
    base = to || (at?.matches('.tall') ? { y: y0 } : stops().reduce((a, b) => Math.abs(b.y - y0) < Math.abs(a.y - y0) ? b : a));      /* 還在滑的時候又滑一下：從正要去的那一頁算起 */
  }, { passive: true });
  addEventListener('touchmove', e => { if (!base) return; if (at?.matches('.held')) { free(); base = null; return } if (trail.push([e.timeStamp, e.touches[0].clientX, e.touches[0].clientY]) > 8) trail.splice(1, 1) }, { passive: true });
  const lift = e => {
    if (!base || e.touches.length) return; const from = base, y1 = place(from); base = null;
    const [first, last] = [trail[0], trail[trail.length - 1]], y = scrollY, d = y - y0, dx = last[1] - first[1], dy = first[2] - last[2], tap = Math.abs(d) < 8 && (Math.abs(dy) < 12 || Math.abs(dx) > Math.abs(dy)), s = Math.sign(Math.abs(d) < 8 ? dy : d);      /* tap：整頁沒有動，只是點一下或左右滑 */
    const near = trail.filter(q => last[0] - q[0] < 130), a = near.length > 1 ? near[0] : trail[trail.length - 2] || first, v = (a[2] - last[2]) / Math.max(8, e.timeStamp - a[0]) * s, rest = e.timeStamp - last[0] > 60, turn = !tap && (Math.abs(dy) > 20 && v > .1 || Math.abs(dy) > innerHeight * .18 && v > -.05);
    const edge = at?.matches('.tall') && !tap && { e: at, i: 0, n: 1, end: s > 0 }, y2 = edge && place(edge);
    if (edge && (y2 - y0) * s > 80) { if ((y2 - y) * s < Math.max(0, v * 450)) coast(edge, rest ? 0 : v * s); else if (root.style.scrollSnapType) free(); return }
    const to = turn ? after(s, edge ? y2 : y1) : edge || from; if (Math.abs(y - y1) < 1 && (tap || !to)) return free(); coast(to || edge || from, rest || !turn ? 0 : v * s);      /* 點一下，或已經到頭到尾：什麼都不用做 */
  };
  addEventListener('touchend', lift, { passive: true }); addEventListener('touchcancel', lift, { passive: true });
  /* 滾輪和觸控板：撥一下翻一頁。撥完以後的慣性愈來愈小，不算；又變大，或者滾輪一直穩定地轉，才算下一次。比畫面高的段落裡照平常捲，到頭先停住，再撥一次才翻頁 */
  let past = 0, was = 0, speed = 0, busy = 0, sum = 0, used = false, goal = null;
  const roll = () => { if (goal === null || !paged()) { goal = null; return } const d = goal - scrollY; if (Math.abs(d) < 1) { goal = null; return } scrollTo({ top: scrollY + Math.sign(d) * Math.max(1, Math.abs(d) * .24), behavior: 'instant' }); requestAnimationFrame(roll) };
  addEventListener('wheel', e => {
    if (!paged() || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault();
    const by = e.deltaY * (e.deltaMode ? 30 : 1), d = Math.sign(by), now = e.timeStamp, gap = now - past, rate = Math.abs(by) / clamp(gap, 8, 160), here = middle();      /* rate：每毫秒幾像素。畫面忙的時候好幾個事件會併成一個，看單次的大小會看錯 */
    if (gap > 160 || d !== Math.sign(was) || now > busy + 400 && rate > speed * 1.6 + .5 || now > busy + 650 && by === was && Math.abs(by) > 49) { used = false; sum = 0 } past = now; was = by; speed = rate;
    if (goal === null ? inside(here, d) : here.matches('.tall')) { const r = here.getBoundingClientRect(), to = clamp((goal ?? scrollY) + by, scrollY + r.top, scrollY + r.bottom - innerHeight), idle = goal === null; goal = to; busy = now; used = true; if (idle) roll(); return }
    sum += by; if (used || Math.abs(sum) < 24) return; used = true; busy = now; go(d);
  }, { passive: false });
  /* 鍵盤：上下鍵、PageUp／PageDown、空白鍵也是按一下翻一頁，按著不放就一頁一頁慢慢翻。在輸入框、滑桿、選項上的時候不管，比畫面高的段落裡照平常捲 */
  addEventListener('keydown', e => {
    const d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
    if (!d || !paged() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,select,textarea,dialog,[role=radio],[role=slider]' + (e.key === ' ' ? ',button,summary' : '')) || inside(middle(), d)) return; e.preventDefault(); if (!e.repeat || aim === null) go(d);
  });
  /* 下一頁。用鍵盤按的（detail 是 0），焦點要跟著到新的那一段，不然會掉回整頁的開頭 */
  const onward = e => { go(1); if (e.detail) return; setTimeout(() => { const p = middle(), t = p?.querySelector('.remote-go') || p; if (!p || p.contains(document.activeElement)) return; if (t === p) p.tabIndex = -1; t.focus({ preventScroll: true }) }, 900) };
  document.addEventListener('click', e => { if (e.target.closest('[data-next]')) onward(e); if (e.target.closest('.hl-card,.bento-t')) root.classList.add('knows') });
  /* <button data-to="idx">：到 id 是 idx 的那一段。隔很遠時不一路捲過去：暗一下，直接換位置 */
  document.addEventListener('click', e => {
    const to = document.getElementById(e.target.closest('[data-to]')?.dataset.to), home = to?.closest('.home'); if (!to) return; e.preventDefault(); const y = scrollY + to.getBoundingClientRect().top;
    if (still.matches) scrollTo(0, y); else if (Math.abs(y - scrollY) < innerHeight * 2) scrollTo({ top: y, behavior: 'smooth' });
    else home.animate({ opacity: [1, 0] }, { duration: 180, fill: 'forwards' }).onfinish = a => { scrollTo({ top: y, behavior: 'instant' }); a.target.cancel(); home.animate({ opacity: [0, 1] }, 420) };
  });

  /* ---------- 亮框：看到的時候慢慢亮三下，意思是「這裡可以動手」。動過手就不再亮 ----------
     el 要有 position。o：on 動哪裡才算（預設 el）、by 哪些事件、at 露出多少才亮、wait 晚幾秒、page 場景裡的按鈕用，那一頁播完才亮 */
  function hint(el, o = {}) {
    if (!el) return; const ring = document.createElement('i'); ring.className = 'ring'; ring.setAttribute('aria-hidden', 'true'); if (o.wait) ring.style.setProperty('--wait', o.wait + 's'); el.append(ring);
    const s = el.closest('.scene'), io = o.page === undefined ? new IntersectionObserver(es => ring.classList.toggle('on', es[es.length - 1].isIntersecting), { threshold: o.at ?? .7 }) : new MutationObserver(() => ring.classList.toggle('on', s.dataset.done === '' + o.page));
    o.page === undefined ? io.observe(el) : io.observe(s, { attributes: true, attributeFilter: ['data-done'] });
    const off = () => { io.disconnect(); ring.remove() }; for (const t of o.by || ['click', 'input']) (o.on || el).addEventListener(t, off, { once: true }); return off;
  }

  Object.assign(Solunar, { scene, play, reel, hint, go, wake });
  Solunar.add(() => {
    document.querySelectorAll('.home>.scene').forEach(e => { const n = e.querySelectorAll('.beat').length; e.style.setProperty('--n', n); e.insertAdjacentHTML('beforeend', Array.from({ length: n }, (_, i) => `<i class="snap" style="--i:${i}"></i>`).join('')) });
    const bands = [...document.querySelectorAll('.home>.band')], fit = () => bands.forEach(e => e.classList.toggle('tall', e.offsetHeight > innerHeight + 24)), ro = new ResizeObserver(fit); bands.forEach(e => { e.insertAdjacentHTML('beforeend', '<i class="snap end"></i>'); ro.observe(e) }); addEventListener('resize', fit); fit();
  });
})();
