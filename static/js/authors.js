const tools = document.querySelector('.guide-tools');
const query = document.querySelector('#author-query');
const filter = document.querySelector('#author-filter');
const reset = tools.querySelector('button');
const count = document.querySelector('.guide-count');
const letters = document.querySelectorAll('.alphabet a');
const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[.\s]+/g, '');
const entries = [...document.querySelectorAll('.person')].map(person => ({
  person, name: fold(person.querySelector('.by-name').textContent),
  counter: person.querySelector('.work-count'),
  portrait: !!person.querySelector('img'),
  bio: !!person.querySelector('.biography'),
  works: [...person.querySelectorAll('li')].map(li => ({li, text: fold(li.textContent)}))
}));

function update() {
  const q = fold(query.value);
  const scope = filter.value;
  const visible = new Set();
  let total = 0;
  for (const entry of entries) {
    const {person, works, name, counter} = entry;
    const matchName = name.includes(q);
    let n = 0;
    for (const {li, text} of works) {
      li.hidden = (!matchName && !text.includes(q)) ||
        (['A','B','H','M','I','G','C'].includes(scope) && li.dataset.series !== scope);
      if (!li.hidden) n++;
    }
    person.hidden = !n || (scope === 'portrait' && !entry.portrait) || (scope === 'bio' && !entry.bio);
    counter.textContent = n;
    person.open = !person.hidden && !matchName;
    if (!person.hidden) {
      visible.add(person.dataset.letter);
      total++;
    }
  }
  for (const a of letters) {
    a.hidden = !visible.has(a.textContent);
    document.getElementById('lit-' + a.textContent).hidden = a.hidden;
  }
  count.textContent = total ? total + (total === 1 ? ' signatura' : ' signatures') : 'Null resultate.';
  reset.hidden = !scope && !query.value;
}

function restore() {
  const params = new URLSearchParams(location.search);
  query.value = params.get('q') || '';
  filter.value = params.get('filtre') || '';
  if (filter.selectedIndex < 0) filter.selectedIndex = 0;
  update();
  let anchor;
  try { anchor = decodeURIComponent(location.hash.slice(1)); } catch { return; }
  const person = document.getElementById(anchor);
  if (person?.matches('.person')) {
    if (person.hidden) {
      query.value = filter.value = '';
      update();
    }
    person.open = true;
    person.scrollIntoView();
  }
}

function search() {
  const url = new URL(location.pathname, location.origin);
  if (query.value) url.searchParams.set('q', query.value);
  if (filter.value) url.searchParams.set('filtre', filter.value);
  history.replaceState(null, '', url);
  update();
}

query.addEventListener('input', search);
filter.addEventListener('change', search);
reset.addEventListener('click', () => {
  query.value = filter.value = '';
  search();
  query.focus();
});
document.querySelector('.portrait-strip').addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState(null, '', link.href);
  restore();
});
window.addEventListener('popstate', restore);
tools.hidden = false;
restore();
