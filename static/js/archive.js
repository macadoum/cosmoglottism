const form = document.querySelector('.catalogue-controls');
const list = document.querySelector('.issue-list');
const feedback = document.querySelector('.no-results');
const items = Array.from(list.children);
const tieBreak = (a, b) => a.dataset.date.localeCompare(b.dataset.date) ||
  a.dataset.series.localeCompare(b.dataset.series) ||
  Number(a.dataset.number) - Number(b.dataset.number);
const orders = {
  date: tieBreak,
  series: (a, b) => a.dataset.series.localeCompare(b.dataset.series) || tieBreak(a, b),
  number: (a, b) => Number(a.dataset.number) - Number(b.dataset.number) || tieBreak(a, b)
};

const nav = document.querySelector('.archive-pages');
const title = document.querySelector('#catalogue-title');
const pageSize = 10;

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

function update(page) {
  const { serie, annu, ordine } = form.elements;
  const start = (page - 1) * pageSize;
  let count = 0;
  for (const item of items.sort(orders[ordine.value])) {
    const match = (!serie.value || item.dataset.series === serie.value) &&
      (!annu.value || item.dataset.year === annu.value);
    item.hidden = !match || count < start || count >= start + pageSize;
    if (match) count++;
    list.append(item);
  }
  const last = Math.max(1, Math.ceil(count / pageSize));
  if (page > last) {
    history.replaceState(null, '', address(last));
    return update(last);
  }
  feedback.hidden = count > 0;
  paginate(page, last);
}

function restore() {
  const params = new URLSearchParams(location.search);
  for (const select of form.elements) {
    select.value = params.get(select.name) || '';
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }
  const page = Number(params.get('page'));
  update(Number.isSafeInteger(page) && page > 0 ? page : 1);
}

form.hidden = false;
form.addEventListener('change', () => {
  history.pushState(null, '', address(1));
  update(1);
});
form.addEventListener('submit', event => event.preventDefault());
nav.addEventListener('click', event => {
  const a = event.target.closest('a');
  if (!a || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (a.hasAttribute('aria-current')) return;
  history.pushState(null, '', a.href);
  restore();
  title.focus({ preventScroll: true });
  title.scrollIntoView();
});
window.addEventListener('popstate', restore);
restore();
