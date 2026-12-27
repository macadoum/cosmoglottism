// Hash the parts read by Pagefind and by the exact reader indexes separately.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';

const pf = createHash('sha256');
const exact = createHash('sha256');
const add = (hash, ...fields) => hash.update(JSON.stringify(fields));
const text = path => readFileSync(path, 'utf8');
for (const path of ['scripts/reader-links.mjs', 'scripts/search-index.mjs', 'static/js/matches.js',
  'data/catalogue.json', 'data/helvetia.json', 'data/periodica.json', 'data/continuation.json',
  'data/ocr.json', 'data/facsimile_ocr.json', 'data/libres.json']) add(exact, path, text(path));
add(exact, JSON.parse(text('data/jonathan.json')).map(c => c.path));
add(pf, JSON.parse(text('package-lock.json')).packages['node_modules/pagefind'].version);
for (const path of readdirSync('_site', {recursive:true}).map(p => p.replaceAll('\\','/')).sort()) {
  if (/^lectura\/.+\/(issue|tabs|zones)\.json$/.test(path)) add(exact,path,text('_site/'+path));
  if (!path.endsWith('.html')) continue;
  const html = text('_site/'+path);
  if (html.includes('MISSING-VARIANT')) throw Error('Vignette absente '+path);
  if (path.startsWith('lectura/')) add(exact,path,html.match(/<template id="source">[^]*?<\/template>/)?.[0]);
  if (!html.includes('data-pagefind-body') && !/class="(transcription|ocr-supplement|reading-grid)/.test(html)) continue;
  const {document} = parseHTML(html);
  const elements = selector => [...document.querySelectorAll(selector)].map(e => e.outerHTML);
  if (html.includes('data-pagefind-body')) {
    add(pf,path,document.documentElement.lang,document.title,elements(
      '[data-pagefind-body],[data-pagefind-filter],[data-pagefind-meta],[data-pagefind-sort],[data-pagefind-weight],meta[name="description"]'));
  }
  add(exact,path,elements('.transcription,.ocr-supplement,.reading-grid article'));
}
writeFileSync('inputs.json',JSON.stringify({pagefind:pf.digest('hex'),exact:exact.digest('hex')}));
