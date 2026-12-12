const form = document.querySelector('.search-form');
const input = document.querySelector('#q');
const status = document.querySelector('#search-status');
const list = document.querySelector('#search-results');
let request = 0;
const pagefind = import('/pagefind/pagefind.js');

function addExcerpt(parent, excerpt) {
  const parsed = new DOMParser().parseFromString(excerpt, 'text/html');
  for (const child of parsed.body.childNodes) {
    if (child.nodeName === 'MARK') {
      const mark = document.createElement('mark');
      mark.textContent = child.textContent;
      parent.append(mark);
    } else {
      parent.append(document.createTextNode(child.textContent));
    }
  }
}

async function search(query) {
  const current = ++request;
  list.replaceChildren();
  if (!query) {
    status.textContent = '';
    return;
  }
  status.textContent = 'Sercha in curs…';
  try {
    const index = await pagefind;
    const phrase = query.replaceAll('"', '').trim();
    const { results } = phrase ? await index.search(`"${phrase}"`) : { results: [] };
    const details = await Promise.all(results.slice(0, 30).map(result => result.data()));
    if (current !== request) return;
    status.textContent = results.length ? `${results.length} resultates` : 'Null resultate.';
    for (const result of details) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = result.url;
      link.textContent = result.meta.title;
      const excerpt = document.createElement('p');
      addExcerpt(excerpt, result.excerpt);
      item.append(link, excerpt);
      list.append(item);
    }
  } catch {
    if (current === request) status.textContent = 'Li índex ne es disponibil.';
  }
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const query = input.value.trim();
  const url = new URL(location.href);
  if (query) url.searchParams.set('q', query);
  else url.searchParams.delete('q');
  history.replaceState(null, '', url);
  search(query);
});
input.value = new URLSearchParams(location.search).get('q') || '';
if (input.value.trim()) search(input.value.trim());
