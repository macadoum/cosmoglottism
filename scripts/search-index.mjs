import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';
import { readerLinks } from './reader-links.mjs';
import { searchText } from '../static/js/matches.js';

// Count matches using the same text as the destination page. Keep OCR separate
// because some issues also contain an editorial transcription.
const catalogue = JSON.parse(readFileSync('data/catalogue.json', 'utf8'));
const supplements = JSON.parse(readFileSync('data/ocr.json', 'utf8'));
const readers = existsSync('data/readers.json');
const years = new Map();
let count = 0;
for (const { id, path, series, year, date, transcript } of catalogue) {
  const { document } = parseHTML(readFileSync(join('_site', path, 'index.html'), 'utf8'));
  const transcription = searchText(document.querySelector('.transcription'));
  const ocr = searchText(document.querySelector('.ocr-supplement'));
  if ((transcript && !transcription.trim()) || (supplements[id] && !ocr.trim())) {
    throw Error('Missing searchable text for ' + id);
  }
  if (!transcription && !ocr) continue;
  if (!years.has(year)) years.set(year, []);
  const reader = readers ? readerLinks(id, document, supplements[id]) : undefined;
  years.get(year).push({ path, series, date, transcription, ocr, reader });
  count++;
}
mkdirSync('_site/sercha', { recursive: true });
for (const [year, issues] of years) {
  writeFileSync(`_site/sercha/${year}.json`, JSON.stringify(issues));
}
console.log(`Exact search: ${count} issues across ${years.size} years`);
