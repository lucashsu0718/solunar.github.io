/* 再往外看：四張圖跟著捲動走。陽光在路上、太陽風繞過地球、金星離開太陽最遠到 47°、金星碰到月亮的暗緣。
   每一格有自己的進度：上緣從畫面下緣進來是 0，下緣從畫面上緣離開是 1；正在畫面中間是 0.5 */
Solunar.add(() => {
  const el = document.querySelector('.bento'); if (!el || Solunar.still.matches) return;
  const { clamp, ramp } = Solunar, venus = el.querySelector('.bento-vg'), [cx, cy, ex, ey] = venus.dataset.c.split(' ').map(Number);
  const orbit = v => { const t = .22 + .78 * v; venus.setAttribute('transform', `translate(${(2 * t * (1 - t) * cx + t * t * ex).toFixed(2)} ${(2 * t * (1 - t) * cy + t * t * ey).toFixed(2)})`); return t };      /* 沿著黃道那條二次曲線 */
  const L = [['.bento-sec', q => clamp((q - .26) / .5)],      /* 光走得一樣快，所以是等速 */
    ['.bento-mag', q => q], ['.bento-ven', q => orbit(ramp(q, .14, .48))], ['.bento-occ', q => ramp(q, .16, .52)]].map(([s, f]) => ({ e: el.querySelector(s), f, y: 0, h: 1, q: '' }));
  let H = 1, h = 1;
  const fit = () => { H = innerHeight; h = el.offsetHeight; for (const o of L) { o.y = 0; o.h = o.e.offsetHeight; for (let n = o.e; n && n !== el; n = n.offsetParent) o.y += n.offsetTop } me.redraw() };
  const me = Solunar.scene(el, {
    start() { new ResizeObserver(fit).observe(el); addEventListener('resize', fit) },
    frame(p) { const top = H - p * (H + h); for (const o of L) { const q = o.f(clamp((H - top - o.y) / (H + o.h))).toFixed(4); if (q !== o.q) o.e.style.setProperty('--bento-q', o.q = q) } }
  });
});
