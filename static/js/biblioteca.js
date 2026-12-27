import {phrase, matchPattern} from './matches.js';

const form = document.querySelector('.shelf-head form');
const status = document.getElementById('lib-status');
const clear = document.getElementById('clear');
const cards = [...document.querySelectorAll('[data-book], [data-digital]')];
const topics = [...document.querySelectorAll('.shelves section:not(#revues)')];
let index;
form.hidden = false;
for (const filter of document.querySelectorAll('.digital-filter')) filter.hidden = false;
form.elements.q.value = new URLSearchParams(location.search).get('q')?.slice(0,160) || '';

async function search() {
  const q = phrase(form.elements.q.value);
  const pattern = matchPattern(q);
  if (!pattern) return;
  document.getElementById('periodical-query').href = '/sercha/?q=' + encodeURIComponent(q);
  clear.hidden = false;
  status.textContent = 'Sercha…';
  try {
    const response = await fetch('/libres/search.json');
    if (!response.ok) throw Error();
    index = await response.json();
  } catch {
    status.textContent = 'Sercha in li textus índisponibil. Solmen titules e autores.';
  }
  let total = 0;
  let found = 0;
  for (const card of cards) {
    const name = card.querySelector('h3').textContent + ' ' + card.querySelector('p').textContent + ' ' + (card.dataset.ebookMeta || '');
    const metadata = name.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’‘ʼ]/g,"'").replace(/[‐‑–]/g,'-');
    const hits = [];
    let occurrence = 0;
    for (const [i,text] of (index?.[card.dataset.book] || []).entries()) {
      const matches = text.match(pattern);
      if (!matches) continue;
      hits.push({n:i+1, occurrence:occurrence+1, count:matches.length});
      occurrence += matches.length;
    }
    card.hidden = !metadata.match(pattern) && hits.length === 0;
    if (card.hidden) continue;
    found++;
    if (!hits.length) continue;
    total += occurrence;
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = occurrence + (occurrence===1 ? ' occurrentie' : ' occurrenties');
    details.append(summary);
    details.open = hits.length < 4;
    for (const hit of hits) {
      const row = document.createElement('div');
      const scan = document.createElement('a');
      scan.href = card.querySelector('.volume').pathname + '#art-'+hit.n+'/p-'+hit.n;
      scan.textContent = 'Págine '+hit.n;
      const link = document.createElement('a');
      link.href = card.querySelector('.access a').pathname + '?trova='+encodeURIComponent(q)+'&occ='+hit.occurrence+'#ocr-art-'+hit.n;
      link.textContent = 'Textu ('+hit.count+')';
      row.append(scan,link);
      details.append(row);
    }
    card.append(details);
  }
  for (const section of topics) {
    const nav = document.querySelector('.stacks nav a[href="#'+section.id+'"]');
    const n = section.querySelectorAll('li:not([hidden])').length;
    nav.querySelector('small').textContent = n;
    section.hidden = nav.hidden = !n;
  }
  if (index) status.textContent = found ? found + (found===1?' ovre':' ovres') + ' · '+total+' in li textus' : 'Null resultate.';
}
search();
