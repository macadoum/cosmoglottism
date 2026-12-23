const years = [...document.querySelectorAll('.swiss-years a')];
const sections = years.map(a => document.getElementById(a.hash.slice(1)));
let active;
function highlightYear() {
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const index = end ? years.length - 1 : sections.findLastIndex(s => s.getBoundingClientRect().top < 115);
  if (index === active) return;
  years[active]?.removeAttribute('aria-current');
  years[index]?.setAttribute('aria-current','location');
  active = index;
}
window.addEventListener('scroll', highlightYear, {passive:true});
window.addEventListener('resize', highlightYear);
highlightYear();
