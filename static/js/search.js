import { searchBooks } from './book-query.js';
import { issueMatches, matchPattern, phrase } from './matches.js';

const form = document.querySelector('.search-form');
const { q, serie, annu, textu } = form.elements;
const reset = form.querySelector('.reset-filters');
const intro = document.querySelector('#search-intro');
const status = document.querySelector('#search-status');
const list = document.querySelector('#search-results');
const pagers = document.querySelectorAll('.search-pages');
const years = Array.from(annu.options, opt => opt.value).filter(Boolean);
const indexes = new Map();
const pageSize = 10;
let request;
let previous;

function occurrenceLink(url, query, occurrence, index) {
  const target = new URL(url, location.origin);
  target.searchParams.set('trova', query);
  target.searchParams.set('occ', index + 1);
  target.hash = occurrence.anchor;
  return target.pathname + target.search + target.hash;
}

function addOccurrence(destination, url, query, occurrence) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = occurrenceLink(url, query, occurrence, occurrence.index);
  const title = document.createElement('span');
  title.className = 'search-article';
  title.textContent = occurrence.title.replace(/\s*\*$/, '');
  if (occurrence.ocr) {
    const badge = document.createElement('span');
    badge.className = 'ocr-label';
    badge.textContent = 'OCR';
    title.prepend(badge);
  }
  const excerpt = document.createElement('span');
  excerpt.className = 'search-excerpt';
  const before = occurrence.text.slice(0, occurrence.start).replace(/\s+/gu, ' ');
  const after = occurrence.text.slice(occurrence.end).replace(/\s+/gu, ' ');
  const mark = document.createElement('mark');
  mark.textContent = occurrence.text.slice(occurrence.start, occurrence.end).replace(/\s+/gu, ' ');
  excerpt.append(before.length > 65 ? '…' + before.slice(-65) : before, mark,
    after.length > 85 ? after.slice(0, 85) + '…' : after);
  if (title.textContent) link.append(title);
  link.append(excerpt);
  item.append(link);
  if (occurrence.facsimile) {
    const scan = document.createElement('a');
    scan.className = 'search-facsimile';
    scan.href = occurrence.facsimile;
    scan.textContent = 'Facsimile';
    const unlocated = occurrence.facsimile.includes('/lectura/') && !/\/p-\d+$/.test(scan.hash);
    if (unlocated) {
      const note = document.createElement('small');
      note.textContent = 'Sin zone';
      scan.append(note);
    }
    scan.setAttribute('aria-label', ['Facsimile', occurrence.title || 'Númere',
      'occurrentie ' + (occurrence.index + 1), unlocated ? 'sin zone' : ''].filter(Boolean).join(' · '));
    item.append(scan);
  }
  destination.append(item);
}

async function loadYear(year, signal) {
  if (!indexes.has(year)) {
    const response = await fetch('/sercha/' + year + '.json', { signal });
    if (!response.ok) throw Error('Índex ínaccessibil');
    indexes.set(year, await response.json());
  }
  return indexes.get(year);
}

// Scan the normalized blocks once per query. Only fetch full editions for
// snippets on the requested page. Never count the same mixed issue twice.
async function search(filters, signal) {
  const key = JSON.stringify(filters);
  if (previous?.key === key) return previous.hits;
  const pattern = matchPattern(filters.q);
  if (!pattern) return [];
  const selected = filters.annu ? [filters.annu] : years;
  const hits = [];
  for (let i = 0; i < selected.length; i += 6) {
    const batch = await Promise.all(selected.slice(i, i + 6).map(year => loadYear(year, signal)));
    if (signal.aborted) return [];
    for (const issue of batch.flat()) {
      if (filters.serie && issue.series !== filters.serie) continue;
      const editorial = filters.textu === 'ocr' ? 0 : (issue.transcription.match(pattern)?.length || 0);
      const ocr = filters.textu === 'editorial' ? 0 : (issue.ocr.match(pattern)?.length || 0);
      const count = editorial + ocr;
      if (count) hits.push({ url: issue.path, date: issue.date, reader: issue.reader, count });
    }
  }
  hits.sort((a, b) => b.count - a.count || a.date.localeCompare(b.date) || a.url.localeCompare(b.url));
  previous = { key, hits };
  return hits;
}

async function loadMatches(hit, filters, signal) {
  const response = await fetch(hit.url, { signal });
  if (!response.ok) throw Error('Edition ínaccessibil');
  const template = document.createElement('template');
  template.innerHTML = await response.text();
  const doc = template.content;
  const { title, period } = doc.querySelector('[data-title]').dataset;
  // Resolve the global occurrence number before filtering: the reader counts
  // the transcription first, then any OCR blocks appended to this issue.
  const matches = [];
  const fallback = doc.querySelector('a[href^="/facsimile/"]')?.getAttribute('href');
  const cursor = { text: 0, ocr: 0 };
  issueMatches(doc, filters.q).forEach(({ text, start, end, anchor, title, blockIndex }, index) => {
    const ocr = anchor.startsWith('ocr-');
    if (!filters.textu || ocr === (filters.textu === 'ocr')) {
      let facsimile = fallback;
      if (hit.reader) {
        const type = ocr ? 'ocr' : 'text';
        const ranges = hit.reader[type];
        while (ranges[cursor[type] + 1]?.[0] <= blockIndex) cursor[type]++;
        facsimile = '/lectura/' + hit.reader.id + '/#' + ranges[cursor[type]][1];
      }
      matches.push({ text, start, end, anchor, title, ocr, index, facsimile });
    }
  });
  if (matches.length !== hit.count) throw Error('Índex e edition ne concorda: ' + hit.url);
  return { ...hit, title, period, matches };
}

function renderIssue({ url, title, period, matches }, query) {
  const item = document.createElement('li');
  const label = document.createElement('h2');
  label.textContent = title;
  const date = document.createElement('span');
  date.textContent = period;
  const count = document.createElement('span');
  count.textContent = occurrencesLabel(matches.length);
  label.append(date, count);
  const occurrences = document.createElement('ol');
  occurrences.className = 'search-occurrences';
  const append = (dest, group) => group.forEach(match =>
    addOccurrence(dest, url, query, match));
  append(occurrences, matches.slice(0, 4));
  item.append(label, occurrences);
  if (matches.length > 4) {
    const more = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `Altri occurrenties (${matches.length - 4})`;
    const remaining = document.createElement('ol');
    remaining.className = 'search-occurrences';
    more.addEventListener('toggle', () => append(remaining, matches.slice(4)), { once: true });
    more.append(summary, remaining);
    item.append(more);
  }
  list.append(item);
}

function occurrencesLabel(count) {
  return String(count).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + (count === 1 ? ' occurrentie' : ' occurrenties');
}

function address(filters, page) {
  const url = new URL(form.action);
  for (const [key, value] of Object.entries(filters)) if (value) url.searchParams.set(key, value);
  if (page > 1) url.searchParams.set('page', page);
  return url.pathname + url.search;
}

function paginate(filters, page, last) {
  if (last < 2) return;
  for (const nav of pagers) {
    function link(n, text, label) {
      const a = document.createElement('a');
      a.href = address(filters, n);
      a.textContent = text;
      a.setAttribute('aria-label', label);
      if (n === page) a.setAttribute('aria-current', 'page');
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
    nav.hidden = false;
  }
}

async function show(page = 1, mode = 'pushState', focusResults = false) {
  request?.abort();
  request = new AbortController();
  const { signal } = request;
  const filters = { q: phrase(q.value.slice(0, 250)), serie: serie.value, annu: annu.value, textu: textu.value };
  searchBooks(filters.serie || filters.annu || filters.textu ? '' : filters.q, signal);
  if (!filters.q) page = 1;
  const url = address(filters, page);
  if (url !== location.pathname + location.search) history[mode](null, '', url);
  reset.hidden = !filters.serie && !filters.annu && !filters.textu;
  intro.hidden = !!filters.q;
  list.replaceChildren();
  for (const nav of pagers) {
    nav.hidden = true;
    nav.replaceChildren();
  }
  status.textContent = '';
  if (!filters.q) return;
  status.textContent = 'Sercha in curs…';
  try {
    const hits = await search(filters, signal);
    if (signal.aborted) return;
    const last = Math.max(1, Math.ceil(hits.length / pageSize));
    if (page > last) {
      page = last;
      history.replaceState(null, '', address(filters, page));
    }
    if (!hits.length) {
      status.textContent = 'Null resultate.';
      return;
    }
    const start = (page - 1) * pageSize;
    const details = await Promise.all(hits.slice(start, start + pageSize)
      .map(hit => loadMatches(hit, filters, signal)));
    if (signal.aborted) return;
    const total = hits.reduce((sum, hit) => sum + hit.count, 0);
    status.textContent = occurrencesLabel(total) + ' in ' + hits.length +
      (hits.length === 1 ? ' númere' : ' númeres') +
      (last > 1 ? ' · Págine ' + page + ' de ' + last : '');
    paginate(filters, page, last);
    for (const issue of details) renderIssue(issue, filters.q);
    if (focusResults) {
      status.focus({ preventScroll: true });
      status.scrollIntoView({ block: 'start' });
    }
  } catch (error) {
    if (signal.aborted) return;
    request.abort();
    console.error(error);
    status.textContent = 'Li sercha ne es disponibil. Ples reprovar.';
  }
}

function restore(focusResults = false) {
  const params = new URLSearchParams(location.search);
  q.value = (params.get('q') || '').slice(0, 250);
  for (const select of [serie, annu, textu]) {
    select.value = params.get(select.name) || '';
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }
  const page = Number(params.get('page'));
  show(Number.isSafeInteger(page) && page > 0 ? page : 1, 'replaceState', focusResults);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  show();
});
for (const select of [serie, annu, textu]) select.addEventListener('change', () => show());
reset.addEventListener('click', () => {
  for (const select of [serie, annu, textu]) select.value = '';
  serie.focus();
  show();
});
for (const nav of pagers) nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.hasAttribute('aria-current')) return;
  history.pushState(null, '', link.href);
  restore(true);
});
window.addEventListener('popstate', () => restore());
restore();
