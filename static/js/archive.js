const form = document.querySelector('.catalogue-controls');
const { serie, annu, ordine } = form.elements;
const feedback = document.querySelector('.no-results');
const nav = document.querySelector('.archive-pages');
const title = document.querySelector('#catalogue-title');
const strip = document.querySelector('.swiss-years');
const sorted = document.querySelector('.sorted');
const groups = [...document.querySelectorAll('.swiss-line section')].map(section => ({
  section, year:section.dataset.year, list:section.querySelector('ol'),
  items:[...section.querySelectorAll('li')]
}));
const items = groups.flatMap(group => group.items);
const yearsPerPage = 3;
const pageSize = 12;
const byDate = (a,b) => a.dataset.date.localeCompare(b.dataset.date) ||
  a.dataset.series.localeCompare(b.dataset.series) || a.dataset.number-b.dataset.number;
const orders = {
  series:(a,b) => a.dataset.series.localeCompare(b.dataset.series) || byDate(a,b),
  number:(a,b) => a.dataset.number-b.dataset.number || byDate(a,b)
};
let current = [];


function address(page) {
  const url = new URL(location.href);
  for (const select of form.elements) {
    if (select.selectedIndex > 0) url.searchParams.set(select.name, select.value);
    else url.searchParams.delete(select.name);
  }
  if (page > 1) url.searchParams.set('page', page);
  else url.searchParams.delete('page');
  return url.pathname + url.search + '#numeros';
}

function paginate(page, last) {
  nav.replaceChildren();
  nav.hidden = last < 2;
  if (nav.hidden) return;
  function link(n, text, label) {
    const a = document.createElement('a');
    a.href = address(n);
    a.setAttribute('aria-label', label);
    if (n === page) a.setAttribute('aria-current', 'page');
    a.textContent = text;
    nav.append(a);
  }
  if (page > 1) link(page - 1, '←', 'Págine precedent');
  let prior = 0;
  for (let n = 1; n <= last; n++) {
    if (n !== 1 && n !== last && Math.abs(n - page) > 1) continue;
    if (n > prior + 1) nav.append('…');
    link(n, n, 'Págine ' + n);
    prior = n;
  }
  if (page < last) link(page + 1, '→', 'Págine secuent');
}

function highlight() {
  if (strip.hidden) return;
  const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const active = bottom ? current.at(-1) : current.findLast(g =>
    g.section.getBoundingClientRect().top <= strip.offsetHeight + 62) || current[0];
  for (const link of strip.querySelectorAll('[data-year]')) {
    if (link.dataset.year === active.year) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}

function yearLinks(page,last) {
  strip.replaceChildren();
  strip.hidden = current.length < 2;
  if (strip.hidden) return;
  function step(n,label,arrow) {
    const link = document.createElement('a');
    link.textContent = arrow;
    link.setAttribute('aria-label',label);
    if (n >= 1 && n <= last) link.href = address(n);
    else link.setAttribute('aria-disabled','true');
    strip.append(link);
  }
  step(page-1,'Págine precedent','←');
  for (const {year,section} of current) {
    const a = document.createElement('a');
    a.href = '#'+section.id;
    a.dataset.year = year;
    a.textContent = year;
    strip.append(a);
  }
  step(page+1,'Págine secuent','→');
  highlight();
}

function update(requested) {
  const timeline = ordine.value === 'date';
  const matches = item => (!serie.value || item.dataset.series === serie.value) &&
    (!annu.value || item.dataset.year === annu.value);
  const filtered = items.filter(matches);
  const years = groups.filter(g => g.items.some(matches) ||
    (!g.items.length && !serie.value && (!annu.value || annu.value === g.year)));
  const size = timeline ? yearsPerPage : pageSize;
  const last = Math.max(1,Math.ceil((timeline ? years.length : filtered.length)/size));
  const page = Math.min(requested,last);
  const start = (page-1)*size;
  if (page !== requested) history.replaceState(null,'',address(page));
  current = timeline ? years.slice(start,start+size) : [];
  sorted.hidden = timeline;
  for (const group of groups) {
    group.section.hidden = !current.includes(group);
    if (timeline) {
      if (group.items[0]?.parentNode === sorted) group.list.append(...group.items);
      for (const item of group.items) item.hidden = !matches(item);
    }
  }
  if (!timeline) {
    const visible = new Set(filtered.sort(orders[ordine.value]).slice(start,start+size));
    for (const item of items) item.hidden = !visible.has(item);
    sorted.append(...[...items].sort(orders[ordine.value]));
  }
  feedback.hidden = Boolean(filtered.length || current.length);
  yearLinks(page,last);
  paginate(page,last);
}

function restore() {
  const params = new URLSearchParams(location.search);
  for (const select of form.elements) {
    select.value = params.get(select.name) || '';
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }
  const page = Number(params.get('page'));
  update(Number.isSafeInteger(page) && page > 0 ? page : 1);
  // A shared year link may have been copied without the pagination query.
  const target = groups.find(g => '#'+g.section.id === location.hash);
  if (target && target.section.hidden) {
    form.reset();
    const n = Math.floor(groups.indexOf(target)/yearsPerPage)+1;
    history.replaceState(null,'',address(n).split('#')[0]+location.hash);
    update(n);
    target.section.scrollIntoView();
  }
}

function turn(event) {
  const a = event.target.closest('a[href]');
  if (!a || a.dataset.year || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (a.hasAttribute('aria-current')) return;
  history.pushState(null,'',a.href);
  restore();
  title.focus({preventScroll:true});
  document.getElementById('numeros').scrollIntoView();
}

form.hidden = false;
form.addEventListener('change', () => {
  history.pushState(null,'',address(1));
  update(1);
});
form.addEventListener('submit', event => event.preventDefault());
nav.addEventListener('click',turn);
strip.addEventListener('click',turn);
window.addEventListener('scroll',highlight,{passive:true});
window.addEventListener('resize',highlight);
window.addEventListener('popstate',restore);
restore();
