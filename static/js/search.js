import { findMatches, phrase } from './matches.js';

const form = document.querySelector('.search-form');
const input = document.querySelector('#q');
const status = document.querySelector('#search-status');
const list = document.querySelector('#search-results');
let request = 0;
const pagefind = import('/pagefind/pagefind.js');

function occurrenceLink(url, query, occurrence, index) {
  const target = new URL(url, location.origin);
  target.searchParams.set('trova', query);
  target.searchParams.set('occ', index + 1);
  target.hash = occurrence.anchor;
  return target.pathname + target.search + target.hash;
}

function addOccurrence(destination, url, query, occurrence, index) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = occurrenceLink(url, query, occurrence, index);
  const title = document.createElement('span');
  title.className = 'search-article';
  title.textContent = occurrence.title.replace(/\s*\*$/, '');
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
  destination.append(item);
}

async function loadMatches(result, query) {
  const data = await result.data();
  const response = await fetch(data.url);
  if (!response.ok) throw new Error('Edition ínaccessibil');
  const issue = new DOMParser().parseFromString(await response.text(), 'text/html');
  return { data, matches: findMatches(issue.querySelector('.transcription'), query) };
}

function renderIssue(data, matches, query) {
  const item = document.createElement('li');
  const label = document.createElement('h2');
  label.textContent = data.meta.title;
  const occurrences = document.createElement('ol');
  occurrences.className = 'search-occurrences';
  matches.slice(0, 4).forEach((match, index) => addOccurrence(occurrences, data.url, query, match, index));
  item.append(label, occurrences);
  if (matches.length > 4) {
    const more = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `Altri occurrenties (${matches.length - 4})`;
    const remaining = document.createElement('ol');
    remaining.className = 'search-occurrences';
    const append = () => matches.slice(4).forEach((match, index) =>
      addOccurrence(remaining, data.url, query, match, index + 4));
    more.addEventListener('toggle', append, { once: true });
    more.append(summary, remaining);
    item.append(more);
  }
  list.append(item);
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
    const term = phrase(query);
    const { results } = term ? await index.search(`"${term}"`) : { results: [] };
    const details = await Promise.all(results.slice(0, 30).map(result => loadMatches(result, term)));
    if (current !== request) return;
    const count = details.reduce((sum, issue) => sum + issue.matches.length, 0);
    status.textContent = count ? `${count} occurrenties` : 'Null resultate.';
    for (const { data, matches } of details) if (matches.length) renderIssue(data, matches, term);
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
