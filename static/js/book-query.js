import { matchPattern } from './matches.js';

// Reuse both book indexes, only for an unfiltered full-text search.
const indexes = new Map();
for (const link of document.querySelectorAll('.book-query a')) {
  const path = link.pathname;
  link.addEventListener('click', () => {
    const q = document.getElementById('q').value.trim();
    link.href = path + (q ? '?q=' + encodeURIComponent(q) : '');
  });
}

export function searchBooks(query, signal) {
  const pattern = matchPattern(query);
  for (const link of document.querySelectorAll('.book-query a')) {
    const novel = link.pathname === '/salute-jonathan/';
    const url = novel ? '/jonathan/search.json' : '/libres/search.json';
    const label = novel ? 'Salute, Jonathan!' : 'Libres e documentes';
    link.textContent = label;
    if (!pattern) continue;
    if (!indexes.has(url)) {
      indexes.set(url, fetch(url).then(response => {
        if (!response.ok) throw Error();
        return response.json();
      }));
    }
    indexes.get(url).then(data => {
      if (signal.aborted) return;
      const count = Object.values(data).filter(entry =>
        (novel ? [entry] : entry).some(text => { pattern.lastIndex = 0; return pattern.test(text); })
      ).length;
      link.textContent = label + ' · ' + count + (novel ? ' capitules' : ' textus');
    }).catch(() => indexes.delete(url));
  }
}
