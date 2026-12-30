import { matches } from './years.js';

const shelf = document.querySelector('.shelf');
const form = shelf.querySelector('form');
const input = form.elements.q;
const report = shelf.querySelector('.results');
const strip = shelf.querySelector('.year-strip');
const all = location.pathname === '/annus/';
const years = [...shelf.querySelectorAll('.annual')].map(section => ({
  section, year:section.dataset.year,
  jump:strip.querySelector('[data-jump="'+section.dataset.year+'"]'),
  items:[...section.querySelectorAll('li[data-id]')],
  cells:[...section.querySelectorAll('.calendar-issue')]
}));
const option = name => shelf.querySelector('input[name="'+name+'"]:checked')?.value;
const params = new URLSearchParams(location.search);
for (const name of ['vista','serie']) {
  const control = [...shelf.querySelectorAll('input[name="'+name+'"]')].find(el => el.value === params.get(name));
  if (control) control.checked = true;
}
if (all) input.value = params.get('q') || '';
form.hidden = false;
const filters = shelf.querySelector('.series-filter');
if (filters) filters.hidden = false;

let selected;
function highlight() {
  const visible = years.filter(y => !y.section.hidden);
  const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
  const active = end ? visible.at(-1) : visible.findLast(y =>
    y.section.getBoundingClientRect().top <= strip.offsetHeight + 55) || visible[0];
  if (!active || active === selected) return;
  selected = active;
  for (const link of shelf.querySelectorAll('[data-annual],[data-jump]')) {
    if ((link.dataset.annual || link.dataset.jump) === active.year) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
  if (active.jump.offsetLeft < strip.scrollLeft + 35 ||
      active.jump.offsetLeft + active.jump.offsetWidth > strip.scrollLeft + strip.clientWidth) {
    strip.scrollLeft = active.jump.offsetLeft - strip.clientWidth/2;
  }
}

function update() {
  const vista = option('vista');
  const series = option('serie') || 'omni';
  const query = all ? input.value.trim() : '';
  let total = 0;
  for (const {section,year,items,cells,jump} of years) {
    const found = new Set();
    for (const li of items) {
      li.hidden = !matches(li.dataset,year,query,series);
      if (!li.hidden) found.add(li.dataset.id);
    }
    for (const cell of cells) cell.hidden = !found.has(cell.dataset.id);
    for (const tr of section.querySelectorAll('tbody tr')) tr.hidden = !tr.querySelector('a[data-id]:not([hidden])');
    jump.hidden = section.hidden = !found.size;
    total += found.size;
  }
  strip.hidden = !total;
  report.hidden = !query && series === 'omni';
  report.textContent = total ? total+' fascicules' : 'Null fascicul por ti selection.';
  const state = new URL(location.href);
  if (query && document.getElementById(state.hash.slice(1))?.hidden) state.hash = '';
  for (const [key,value] of [['vista',vista === shelf.dataset.view ? '' : vista],['serie',series === 'omni' ? '' : series],['q',query]]) {
    if (value) state.searchParams.set(key,value);
    else state.searchParams.delete(key);
  }
  history.replaceState(null,'',state);
  // Normal links handle history, deep links, new tabs and navigation without scripts.
  for (const link of shelf.querySelectorAll('.archive-pages a, .density a, .year-strip a:not([href^="#"]), [data-annual], .year-head h2 a')) {
    const url = new URL(link.href);
    const initial = url.pathname === '/annus/' ? 'calendarium' : 'facsimiles';
    if (vista !== initial) url.searchParams.set('vista',vista);
    else url.searchParams.delete('vista');
    if (series !== 'omni' && link.closest('.archive-pages,.density')) url.searchParams.set('serie',series);
    else url.searchParams.delete('serie');
    url.searchParams.delete('q');
    link.href = url;
  }
  highlight();
}
shelf.querySelector('.catalogue-tools').addEventListener('change', update);
if (all) input.addEventListener('input',update);
form.addEventListener('submit', event => {
  event.preventDefault();
  if (all) { update(); return; }
  const url = new URL(form.action);
  url.searchParams.set('q',input.value);
  url.searchParams.set('vista',option('vista'));
  location.assign(url);
});
window.addEventListener('scroll',highlight,{passive:true});
window.addEventListener('resize',highlight);
window.addEventListener('pageshow',update);
function reveal() {
  const gap = shelf.querySelector('.gap');
  gap.hidden = true;
  const target = location.hash.match(/^#annu-(\d{4})$/)?.[1];
  if (!target) return;
  const link = shelf.querySelector('[data-annual="'+target+'"]');
  const section = document.getElementById('annu-'+target);
  if (!section && link) { location.replace(link.href); return; }
  const group = (link || section)?.closest('details');
  if (group) group.open = true;
  if (section?.matches('.decade-years span')) {
    gap.textContent = target+' · Sin document in ti collection.';
    gap.hidden = false;
  }
  if (section?.hidden) {
    input.value = '';
    if (filters) filters.querySelector('input').checked = true;
    update();
    section.scrollIntoView();
  }
}
update();
reveal();
window.addEventListener('hashchange',reveal);
