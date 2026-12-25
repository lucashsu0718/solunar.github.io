/* 再往外看：四張圖，看到哪一格，哪一格就自己播一次。陽光在路上、太陽風繞過地球、金星離開太陽最遠到 47°、金星碰到月亮的暗緣 */
Solunar.add(() => {
  const el = document.querySelector('.bento'); if (!el) return;
  const { ramp, play } = Solunar, venus = el.querySelector('.bento-vg'), [cx, cy, ex, ey] = venus.dataset.c.split(' ').map(Number);
  const orbit = v => { const t = .22 + .78 * v; venus.setAttribute('transform', `translate(${(2 * t * (1 - t) * cx + t * t * ex).toFixed(2)} ${(2 * t * (1 - t) * cy + t * t * ey).toFixed(2)})`); return t };      /* 沿著黃道那條二次曲線 */
  for (const [s, T, f] of [['.bento-sec', 6, q => q],      /* 光走得一樣快，所以是等速 */
    ['.bento-mag', 7, q => q], ['.bento-ven', 4.5, q => orbit(ramp(q, 0, 1))], ['.bento-occ', 5, q => ramp(q, 0, 1)]]) { const e = el.querySelector(s); play(e, T, q => e.style.setProperty('--bento-q', f(q).toFixed(4)), .6) }
});
