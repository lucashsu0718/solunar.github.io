/* 一頁一頁：滑一下只到下一頁；到了那一頁，動畫照自己的速度播完；播完控制列會亮，換你動手。
   停靠是瀏覽器的 scroll-snap，手指怎麼滑都不攔截。只有滑鼠滾輪例外：一小格捲不到半頁，瀏覽器會彈回原位，所以由這裡一次翻一頁。

   .scene 裡的每一個 .beat 是一頁。畫面的樣子全部由進度 p 決定，p 由時間推著走，不跟手指：
     data-at="起 迄"   這一頁的動畫從哪裡播到哪裡。上一頁的迄到這一頁的起，是鏡頭飛過來的路。
                       後面可以再寫一個數字：中間有一段畫面不動時，直接從那裡開始飛，才不會滑了卻沒有反應
     data-s="飛 播"    飛過來幾秒、播幾秒
     data-ask="…"      播完以後控制列上的字，例如「左右拖，改變緯度」。沒寫的那一頁就不能拖
     data-late=".4"    鏡頭飛了四成，字幕才出現（舊的標籤要先退場）。不寫數字就是飛到了才出現
     data-quiet        控制列縮成右下角的一顆圓鈕
   還沒播完就滑走、往回滑、一次跳好幾頁：都不快轉，畫面暗一下，直接換過去。 */
(() => {
  const { clamp, mix, still } = Solunar, root = document.documentElement, nums = s => (s || '').split(' ').filter(Boolean).map(Number);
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
    if (s.at >= g.T) { s.todo.shift(); s.at = 0; s.from = s.p = g.to; if (!s.todo.length && s.mode === 'play') finish(s) }
  }
  /* 播完了。第一次播完時自己往回動一下再回來，讓人看到畫面跟著控制列走 */
  function finish(s) { s.mode = 'done'; const q = s.pages[s.i]; if (!q.ask || s.taught || still.matches) return; s.taught = true; start(s, { to: s.p, T: .9 }, { to: mix(q.z, q.a, .2), T: 1.1 }, { to: q.z, T: 1.1 }) }
  function dip(s, to, ...todo) { s.cut = { t: 0, to, todo, done: false }; s.todo = []; s.goal = null; wake() }

  function turn(s, i) {
    const old = s.i, q = s.pages[i], b = s.pages[old], end = s.pages[s.n].z; s.i = i; s.mode = 'play'; s.frozen = false; s.off = s.p;
    if (still.matches) { s.p = q.z; s.todo = []; s.goal = null; s.mode = 'done' }
    else if (old < 0) { if (i === s.n && s.p >= end) { s.todo = []; s.mode = 'done' } else { s.p = q.a; start(s, { to: q.a, T: .55 }, film(q)) } }
    else if (i === old + 1 && s.p > mix(b.a, b.z, .94)) { if (s.p < q.off) s.p = q.off; s.off = s.p; start(s, { to: q.a, T: q.fly }, film(q)) }
    else if (i > old) dip(s, q.a, film(q)); else { dip(s, q.z); s.mode = 'done' }
    s.dots.forEach((e, k) => e.classList.toggle('on', k === i));
  }

  /* ---------- 場景 ---------- */
  const watch = new IntersectionObserver(es => { es.forEach(e => { const s = list.find(x => x.el === e.target); s.near = e.isIntersecting; if (s.near && !s.ready) { s.ready = true; if (s.o.start?.() === false) s.pages.forEach(q => q.ask = '') } if (!s.near) s.o.rest?.() }); wake() }, { rootMargin: '60% 0px' });
  /* o：start 第一次快看到時叫一次（傳回 false 表示沒有會動的畫面，控制列就不叫人拖）、frame(p, t, dt) 畫一格、live 不播的時候也要一直畫、rest 離開畫面時 */
  function scene(el, o) {
    if (!el || (only && !el.matches('.' + only))) return;
    const pages = [...el.querySelectorAll('.beat')].map(e => { const [a, z, off = 0] = nums(e.dataset.at), [fly = 1.2, run = 4] = nums(e.dataset.s); return { e, a, z, off, fly, run, ask: e.dataset.ask || '', late: 'late' in e.dataset ? +e.dataset.late || 1 : 0, quiet: 'quiet' in e.dataset } });
    const s = { el, o, pages, n: pages.length - 1, pin: el.querySelector('.pin'), i: -1, p: pages[0].a, off: 0, t: 8, todo: [], at: 0, from: 0, goal: null, cut: null, mode: '', near: false, ready: false, dirty: true, taught: false, frozen: false };
    control(s); list.push(s); watch.observe(el);
    /* 場景裡自己的按鈕用。to：停下自動播放，走到這一頁的進度 p（now：直接換過去，不走）。page：換到第 i 頁 */
    return {
      redraw() { s.dirty = true; wake() }, get p() { return s.p },
      to(p, now) { Object.assign(s, { mode: 'stop', frozen: false, taught: true, todo: [], cut: null, goal: p }); if (now) s.p = p; s.veil.style.opacity = 0; wake() },
      page(i) { scrollTo({ top: scrollY + el.getBoundingClientRect().top + i * s.pin.offsetHeight, behavior: Math.abs(i - s.i) === 1 && !still.matches ? 'smooth' : 'instant' }) }
    };
  }
  /* 一格。傳回 true：還在動，要再畫下一格 */
  function show(s, dt) {
    const H = innerHeight, r = s.el.getBoundingClientRect(), h = s.pin.offsetHeight;
    if (r.bottom <= 0 || r.top >= H) { if (s.i >= 0) Object.assign(s, { i: -1, todo: [], goal: null, cut: null, mode: '', dirty: true }); s.p = r.top >= H ? s.pages[0].a : s.pages[s.n].z; s.veil.style.opacity = 0; return false }
    const pos = clamp(-r.top / h, 0, s.n); if (r.top < H * .45 && r.bottom > H * .55) { const i = s.i < 0 || Math.abs(pos - s.i) > .55 ? Math.round(pos) : s.i; if (i !== s.i) turn(s, i) }
    words(s, pos, h); if (s.i >= 0) advance(s, dt); if (fix !== null) s.p = fix;
    const live = s.o.live && !still.matches && !s.frozen; if (live) s.t += dt;
    if (s.p !== s.was || live || s.dirty) { s.was = s.p; s.dirty = false; s.o.frame(s.p, s.t, dt) } panel(s);
    return live || !!s.cut || s.goal !== null && s.goal !== s.p || s.todo.length > 0 && s.mode !== 'stop';
  }
  /* 字幕跟著手指走一小段，畫面本身不動：手指一碰就有反應，才知道正在翻頁 */
  function words(s, pos, h) {
    s.pages.forEach((q, j) => {
      const d = pos - j, k = clamp((Math.abs(d) - .06) / .34), v = +((1 - k * k * (3 - 2 * k)) * (q.late && j === s.i && s.p < q.a ? clamp(((s.p - s.off) / (q.a - s.off) - q.late) / .15 + 1) : 1)).toFixed(3), y = still.matches || !v ? 0 : +(-d * h * .42).toFixed(1); if (v === q.v && y === q.y) return; q.v = v; q.y = y;
      q.e.style.opacity = v; q.e.style.transform = y ? `translate3d(0,${y}px,0)` : 'none'; q.e.style.visibility = v < .01 ? 'hidden' : 'visible';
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
    s.box.querySelector('.remote-next').addEventListener('click', () => go(1));
    const seek = k => { const q = s.pages[s.i]; s.goal = mix(q.a, q.z, clamp(k)); wake() }, hold = () => { if (s.mode !== 'drag') s.after = s.mode === 'play' && part(s) < 1 ? 'play' : ''; s.mode = 'drag'; s.frozen = false; s.todo = []; s.cut = null; s.veil.style.opacity = 0; s.taught = true };
    /* 放手：剛才還在播的就接著播，不然停在放手的地方 */
    const drop = () => { if (s.mode !== 'drag') return; const q = s.pages[s.i], k = (s.goal - q.a) / (q.z - q.a); s.mode = k > .995 ? 'done' : 'stop'; if (s.after && k <= .995) { s.mode = 'play'; start(s, { ...film(q), T: Math.max(.8, q.run * (1 - part(s))) }) } wake() };
    s.bar.addEventListener('input', () => { hold(); seek(+s.bar.value) }); s.bar.addEventListener('change', drop);
    /* 直接在畫面上左右拖也可以。上下滑還是翻頁：樣式裡寫了 touch-action:pan-y */
    let id = null, on = false, x0 = 0, y0 = 0, k0 = 0, slid = 0;
    s.pin.addEventListener('pointerdown', e => { const q = s.pages[s.i]; if (e.button || !q?.ask || s.cut || s.p < q.a - 1e-6 || e.target.closest('a,button,label')) return; id = e.pointerId; on = false; x0 = e.clientX; y0 = e.clientY });
    s.pin.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const dx = e.clientX - x0;
      if (!on) { if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; on = true; x0 = e.clientX; k0 = part(s); try { s.pin.setPointerCapture(id) } catch (x) { } hold(); s.el.classList.add('held') }
      seek(k0 + (e.clientX - x0) / (s.pin.clientWidth * .8));
    });
    for (const t of ['pointerup', 'pointercancel']) s.pin.addEventListener(t, e => { if (e.pointerId !== id) return; id = null; if (on) { slid = e.timeStamp; s.el.classList.remove('held'); drop() } });
    /* 點一下畫面：播放中就停、停著就接著播；播完了就讓控制列再亮一次，告訴人手要放在哪裡 */
    s.pin.addEventListener('click', e => { if (e.timeStamp - slid < 60 || e.target.closest('a,button,label') || getSelection()?.toString()) return; if (s.mode === 'done') s.box.lastElementChild.getAnimations().forEach(a => { a.cancel(); a.play() }); else s.go.click() });
  }
  function panel(s) {
    const q = s.pages[s.i], m = q ? s.mode : 'play', k = !q ? 0 : +(s.goal === null ? part(s) : (s.goal - q.a) / (q.z - q.a)).toFixed(4), id = m + (q ? s.i : '');
    if (id !== s.shown) { s.shown = id; s.box.dataset.play = m; s.el.dataset.page = q ? s.i : ''; s.el.dataset.done = m === 'done' ? s.i : ''; s.box.classList.toggle('free', !!q?.ask); s.box.classList.toggle('mini', !!q?.quiet); s.box.classList.toggle('off', !q); s.ask.textContent = q?.ask || ''; s.go.setAttribute('aria-label', SAY[m] || SAY.play); s.bar.disabled = !q?.ask }
    if (k !== s.k) { s.k = k; s.pin.style.setProperty('--k', k); if (m !== 'drag') s.bar.value = k }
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
    if (busy) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) } };
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { list.forEach(s => s.dirty = true); wake() }); document.addEventListener('visibilitychange', wake);

  /* ---------- 翻頁 ---------- */
  /* 每一個停靠點的捲動位置，由上到下 */
  const parts = () => [...document.querySelectorAll('.home>:is(.scene,.band)')];
  function stops() {
    const out = [], H = innerHeight, max = root.scrollHeight - H;
    for (const e of parts()) { const r = e.getBoundingClientRect(), y = r.top + scrollY, n = e.matches('.scene') ? e.querySelectorAll('.snap').length : 1; for (let i = 0; i < n; i++) out.push(y + i * r.height / n); if (e.matches('.tall')) out.push(y + r.height - H) }
    return [...new Set(out.map(y => Math.round(Math.min(y, max))))].sort((a, b) => a - b);
  }
  const after = (d, y, all = stops()) => d > 0 ? all.find(v => v > y + 3) : all.reverse().find(v => v < y - 3);      /* 從 y 往下（d 是負的就往上）的下一個停靠點 */
  let aim = null;
  const glideTo = y => { aim = y; clearTimeout(glideTo.t); glideTo.t = setTimeout(() => aim = null, 700); scrollTo({ top: y, behavior: still.matches ? 'auto' : 'smooth' }) };
  function go(d) { const y = after(d, aim ?? scrollY); if (y !== undefined) glideTo(y) }
  /* 停掉瀏覽器自己的慣性：整頁有兩格的時間不能捲 */
  const halt = () => { root.style.overflow = 'hidden'; root.offsetHeight; requestAnimationFrame(() => requestAnimationFrame(() => root.style.overflow = '')) };
  const middle = () => parts().find(x => { const r = x.getBoundingClientRect(); return r.top <= innerHeight / 2 && r.bottom > innerHeight / 2 }), inside = (e, d) => { const r = e?.getBoundingClientRect(); return !!e?.matches('.tall') && (d > 0 ? r.bottom > innerHeight + 6 : r.top < -6) };      /* inside：在比畫面高的段落裡，往那個方向還有東西沒看到 */
  const paged = () => root.classList.contains('paged') && !document.body.style.overflow;
  /* 手指：平常的一滑由瀏覽器自己翻頁，停得最順。兩種情況由這裡接手：
     太慢　瀏覽器會彈回原來那一頁，好像沒反應。放手時還在往同一個方向走、也走了一小段，就照他的意思翻過去
     太快　瀏覽器要過大約 0.1 秒才開始找停靠點，很用力滑的時候已經衝過下一頁了，一次就翻兩頁。先停掉慣性，再翻一頁。iPhone 沒有這個問題 */
  let from = null, trail = [], at = null; const ios = CSS.supports('-webkit-touch-callout', 'none');
  addEventListener('touchstart', e => { from = e.touches.length === 1 && paged() ? scrollY : null; trail = [[e.timeStamp, e.touches[0].clientY]]; at = from === null ? null : middle() }, { passive: true });
  addEventListener('touchmove', e => { if (from !== null && trail.push([e.timeStamp, e.touches[0].clientY]) > 6) trail.shift() }, { passive: true });
  addEventListener('touchend', e => {
    if (from === null || trail.length < 2 || (window.visualViewport?.scale ?? 1) > 1.01) return; const y = scrollY, d = y - from, s = Math.sign(d), last = trail[trail.length - 1], v = (trail[0][1] - last[1]) / Math.max(8, e.timeStamp - trail[0][0]) * s; if (Math.abs(d) < 32 || v < .1) return;      /* v：每毫秒幾像素，往翻頁的方向是正的 */
    /* 這一滑該停在哪裡：下一個停靠點。比畫面高的段落還沒看完時照平常捲，最遠只到它的頭或尾 */
    const all = stops(), r = at?.matches('.tall') && at.getBoundingClientRect(), edge = r && y + (s > 0 ? r.bottom - innerHeight : r.top), inner = r && (edge - from) * s > 80, to = inner ? edge : after(s, r ? edge : all.reduce((a, b) => Math.abs(b - from) < Math.abs(a - from) ? b : a), all); if (to === undefined) return;
    if (!ios && root.clientWidth === innerWidth && v * 110 > (to - y) * s) { halt(); return glideTo(to) } if (inner) return;
    if (Math.abs(d) + v * 330 < innerHeight * .56 || e.timeStamp - last[0] > 32) return glideTo(to);      /* 放開之前停了 32 毫秒以上，瀏覽器會當成沒有速度 */
    setTimeout(() => { if ((scrollY - y) * s < 0) glideTo(to) }, 90);      /* 交給瀏覽器；要是它還是往回彈，再接手 */
  }, { passive: true });
  /* 滾輪和觸控板：撥一下翻一頁。撥完以後的慣性愈來愈小，不算；又變大，或者滾輪一直穩定地轉，才算下一次。比畫面高的段落裡照平常捲，到頭先停住，再撥一次才翻頁 */
  let past = 0, was = 0, busy = 0, sum = 0, used = false, goal = null;
  const roll = () => { if (goal === null) return; const d = goal - scrollY; if (Math.abs(d) < 1) { goal = null; return } scrollTo({ top: scrollY + Math.sign(d) * Math.max(1, Math.abs(d) * .24), behavior: 'instant' }); requestAnimationFrame(roll) };
  addEventListener('wheel', e => {
    if (!paged() || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault();
    const by = e.deltaY * (e.deltaMode ? 30 : 1), d = Math.sign(by), now = e.timeStamp, size = Math.abs(by), here = middle();
    if (now - past > 160 || d !== Math.sign(was) || now > busy + 400 && size > Math.abs(was) + 12 || now > busy + 650 && size > 49 && size === Math.abs(was)) { used = false; sum = 0 } past = now; was = by;
    if (goal === null ? inside(here, d) : here.matches('.tall')) { const r = here.getBoundingClientRect(), to = clamp((goal ?? scrollY) + by, scrollY + r.top, scrollY + r.bottom - innerHeight), idle = goal === null; goal = to; busy = now; used = true; if (idle) roll(); return }
    sum += by; if (used || Math.abs(sum) < 24) return; used = true; busy = now; go(d);
  }, { passive: false });
  document.addEventListener('click', e => { if (e.target.closest('[data-next]')) go(1); if (e.target.closest('.hl-card,.bento-t')) root.classList.add('knows') });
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
