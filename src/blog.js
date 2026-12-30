/* Blog pages: menu, reading progress, remembered language. Nothing here is needed to read a post. */
const $ = s => document.querySelector(s), menu = $('#menu'), bar = $('#bar'), prog = $('#progress');
const onScroll = () => { const max = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; bar.classList.toggle('is-solid', scrollY > 6); };
addEventListener('scroll', onScroll, { passive:true }); addEventListener('resize', onScroll); onScroll();
$('#menuOpen').addEventListener('click', () => menu.showModal());
$('#menuClose').addEventListener('click', () => menu.close());
$('#year').textContent = Math.max($('#year').textContent, new Date().getFullYear());
$('#up').addEventListener('click', e => { e.preventDefault(); scrollTo({ top:0, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('#main').focus({ preventScroll:true }); });
const keep = l => { try { localStorage.setItem('lang', l); } catch {} };
keep(document.documentElement.lang);
document.querySelectorAll('[data-lang]').forEach(a => a.addEventListener('click', () => keep(a.dataset.lang)));
