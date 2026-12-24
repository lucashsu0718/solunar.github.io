/* 七個重點：左右滑是瀏覽器原生的捲動。這裡只做三件事：圓點、上一張／下一張、看到的卡片動一次 */
Solunar.add(() => {
  const el = document.querySelector('.highlights'), row = el?.querySelector('.hl-row'); if (!row) return;
  const cards = [...row.children], dots = el.querySelector('.hl-dots'), [prev, next] = el.querySelectorAll('.hl-ctl button'), full = cards.map(() => false); let a = 0, b = 0;
  const paint = () => { dots.style.setProperty('--hl-a', a); dots.style.setProperty('--hl-n', b - a + 1); prev.setAttribute('aria-disabled', a === 0); next.setAttribute('aria-disabled', b === cards.length - 1) };
  /* 整張都看得到的卡片算「現在這一張」。寬螢幕一次看得到好幾張，深色的膠囊就蓋住好幾個圓點 */
  const io = new IntersectionObserver(es => { es.forEach(e => full[cards.indexOf(e.target)] = e.intersectionRatio > .95); const i = full.indexOf(true); if (i < 0) return; a = i; b = full.lastIndexOf(true); paint() }, { root: row, threshold: [.94, .97, 1] });
  /* 卡片在畫面上露出一半，圖才動，而且只動一次 */
  const once = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('hl-on'); once.unobserve(e.target) } }), { threshold: .5 });
  cards.forEach(c => { io.observe(c); once.observe(c) });
  const go = i => { const c = cards[Solunar.clamp(i, 0, cards.length - 1)]; row.scrollTo({ left: c.offsetLeft - cards[0].offsetLeft, behavior: Solunar.still.matches ? 'auto' : 'smooth' }) };
  prev.addEventListener('click', () => { if (a > 0) go(a - 1) }); next.addEventListener('click', () => { if (b < cards.length - 1) go(a + 1) }); paint();
});
