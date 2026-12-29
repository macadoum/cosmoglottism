import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';
import { readerLinks } from './reader-links.mjs';
import { blocks, searchText } from '../static/js/matches.js';

// Count matches using the same text as the destination page. Keep OCR separate
// because some issues also contain an editorial transcription.
const catalogue = JSON.parse(readFileSync('data/catalogue.json', 'utf8'));
catalogue.push(...JSON.parse(readFileSync('data/helvetia.json','utf8')));
catalogue.push(...JSON.parse(readFileSync('data/periodica.json','utf8')));
catalogue.push(...JSON.parse(readFileSync('data/continuation.json','utf8')));
// Narod supplied either web transcriptions or scans, never a paired reader.
const narod = JSON.parse(readFileSync('data/narod.json','utf8')).filter(n => n.transcript);
const unpaired = new Set(narod.map(n => n.id));
catalogue.push(...narod);
const supplements = JSON.parse(readFileSync('data/ocr.json', 'utf8'));
const reviewed = JSON.parse(readFileSync('data/kosmoglott.json', 'utf8'));
for (const id of Object.keys(reviewed)) delete supplements[id];
const provisional = JSON.parse(readFileSync('data/facsimile_ocr.json', 'utf8'));
for (const [id, info] of Object.entries(provisional)) if (info.tab !== id) delete provisional[id];
catalogue.push(...Object.values(provisional).filter(i => i.path));
const revisions = JSON.parse(readFileSync('data/relectures.json','utf8'));
for (const id of Object.keys(revisions)) {
  delete supplements[id];
  delete provisional[id];
}
const readers = existsSync('_site/lectura/catalog.json');
const years = new Map();
const destinations = new Map();
let count = 0;
for (const { id, path, series, year, date, transcript } of catalogue) {
  const { document } = parseHTML(readFileSync(join('_site', path, 'index.html'), 'utf8'));
  const transcription = searchText(document.querySelector('.transcription'));
  const ocr = searchText(document.querySelector('.ocr-supplement'));
  if (((transcript || reviewed[id] || revisions[id]) && !transcription.trim()) || ((supplements[id] || provisional[id]) && !ocr.trim())) {
    throw Error('Missing searchable text for ' + id);
  }
  if (!transcription && !ocr) continue;
  if (!years.has(year)) years.set(year, []);
  const citations = new Map();
  const reader = !unpaired.has(id) && (readers || ['H','M','I','G','C'].includes(series)) ? readerLinks(id, document, supplements[id] || provisional[id], citations) : undefined;
  if (reader) {
    for (const [anchor, article] of citations) {
      destinations.set(path + '#' + anchor, '/lectura/' + id + '/#' + article);
      if (reviewed[id] || revisions[id]) destinations.set(path + '#ocr-' + anchor, '/lectura/' + id + '/#' + article);
    }
    const dir = join('_site', 'lectura', id);
    const file = join(dir, 'issue.json');
    const meta = JSON.parse(readFileSync(file, 'utf8'));
    meta.reading = path;
    writeFileSync(file, JSON.stringify(meta));
    writeFileSync(join(dir, 'reading.json'), JSON.stringify(reader));
  }
  years.get(year).push({ path, series, date, transcription, ocr, reader });
  count++;
}
mkdirSync('_site/sercha', { recursive: true });
for (const [year, issues] of years) {
  writeFileSync(`_site/sercha/${year}.json`, JSON.stringify(issues));
}
console.log(`Exact search: ${count} issues across ${years.size} years`);

// The same article may have a different identifier in the source and in the viewer.
// Only rewrite exact, verified citations. Search excerpts still address the full text.
if (readers) {
  if (process.env.COSMO_INCREMENTAL === '1') {
    writeFileSync('destinations.json', JSON.stringify(Object.fromEntries(destinations)));
  }
  for (const guide of ['autores','cronologie']) {
    const file = join('_site', guide, 'index.html');
    const html = readFileSync(file, 'utf8');
    writeFileSync(file, html.replace(/href="(\/numeros\/[^"]+#[^"]+)"/g,
      (link, url) => destinations.has(url) ? 'href="' + destinations.get(url) + '"' : link));
  }
}

// The novel has no publication year filter or facsimile. Keep its chapters separate.
const chapters = JSON.parse(readFileSync('data/jonathan.json','utf8'));
const novel = chapters.map(({path}) => {
  const {document} = parseHTML(readFileSync(join('_site', path, 'index.html'), 'utf8'));
  const text = searchText(document.querySelector('.reading-grid article'));
  if (!text) throw Error('Empty chapter ' + path);
  return text;
});
writeFileSync('_site/jonathan/search.json',JSON.stringify(novel));

// The library keeps PDF view numbers, including covers and unnumbered plates.
// Build exact matches from the same blocks as the continuous reader.
const books = JSON.parse(readFileSync('data/libres.json','utf8'));
const library = {};
for (const {id,path,total} of books) {
  const {document} = parseHTML(readFileSync(join('_site', path, 'index.html'),'utf8'));
  const routes = readerLinks(id,document);
  if (revisions[id]) {
    const pages = Array.from({length:total},()=>[]);
    const root = document.querySelector('.transcription');
    const lines = searchText(root).split('\n');
    let index = 0;
    for (const block of blocks(root)) {
      pages[Number(block.dataset.view)-1].push(lines[index++]);
    }
    if (index !== lines.length) throw Error('Block index mismatch '+id);
    if (pages.some(p=>!p.length) || !routes.text.length || routes.ocr.length) throw Error('Incomplete library text '+id);
    library[id] = pages.map(page=>page.join('\n'));
    writeFileSync(join('_site','lectura',id,'reading.json'),JSON.stringify(routes));
    continue;
  }
  if (routes.ocr.length !== total) throw Error('Incomplete library routes '+id);
  writeFileSync(join('_site','lectura',id,'reading.json'),JSON.stringify(routes));
  library[id] = [...document.querySelectorAll('.ocr-supplement details')].map(section => searchText(section));
}
writeFileSync('_site/libres/search.json', JSON.stringify(library));
