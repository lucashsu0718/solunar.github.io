/* 一段話照唸的速度一句一句亮起來；數字從 0 數上來 */
Solunar.add(() => {
  const p = document.querySelector('[data-say]'); if (!p) return;
  /* 以 <wbr> 為界切成一小句一小句，各包一個 span */
  const bits = []; let lit = -1;
  const wrap = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3 && c.data.trim()) { const s = document.createElement('span'); s.textContent = c.data; c.replaceWith(s); bits.push(s) } else if (c.nodeType === 1 && c.tagName !== 'WBR') wrap(c) }) }; wrap(p);
  Solunar.play(p, bits.length * .42, k => { const n = Math.ceil(k * bits.length); if (n === lit) return; lit = n; bits.forEach((b, i) => b.classList.toggle('on', i < n)); if (k === 1) p.closest('.band').querySelector('.down')?.classList.add('on') }, .35);
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; io.unobserve(e.target); const el = e.target, to = +el.dataset.count; if (Solunar.still.matches || !to) return;
    const t0 = performance.now(), run = t => { const k = Solunar.clamp((t - t0) / 1400), v = 1 - Math.pow(1 - k, 4); el.textContent = Math.round(to * v); if (k < 1) requestAnimationFrame(run) }; el.textContent = 0; requestAnimationFrame(run)
  }), { threshold: .6 });
  document.querySelectorAll('.home [data-count]').forEach(e => io.observe(e));
});
