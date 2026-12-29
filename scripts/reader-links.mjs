import { readFileSync } from 'node:fs';
import { parseHTML } from 'linkedom';
import { blocks } from '../static/js/matches.js';

const read = file => readFileSync('_site/lectura/' + file, 'utf8');
const text = block => block.textContent.replace(/\s+/gu, ' ').trim();

// A reader may divide a section, combine several headings, or open a supplement
// in another tab. Resolve this once per build, never by downloading scans at search time.
export function readerLinks(id, document, ocr, citations) {
  const tabs = JSON.parse(read(id + '/tabs.json'));
  const sections = new Map();
  for (const tab of tabs) {
    const { articles, pages, aliases = {} } = JSON.parse(read(tab + '/issue.json'));
    const { zones } = JSON.parse(read(tab + '/zones.json'));
    for (const alias of Object.keys(aliases)) {
      const covered = new Set(zones.filter(z => z.anchor === alias).map(z => z.page));
      sections.set(alias, { target: alias, pages: pages.filter(p => covered.has(p.id)) });
    }
    for (const article of articles) {
      const covered = new Set(zones.filter(z => z.article === article.id).map(z => z.page));
      const prefix = tab === id ? '' : tab + '/';
      sections.set(article.section, {
        target: prefix + article.id,
        pages: pages.filter(p => covered.has(p.id))
      });
    }
  }

  const source = parseHTML(read(id + '/index.html')).document.querySelector('#source').content;
  // Reader text is normally excluded from Pagefind as a duplicate.
  source.querySelector('.transcription')?.removeAttribute('data-pagefind-ignore');
  const lookup = new Map();
  for (const block of blocks(source)) {
    const section = block.closest('section')?.id;
    const value = text(block);
    if (!sections.has(section) || !value) continue;
    if (!lookup.has(value)) lookup.set(value, new Set());
    lookup.get(value).add(section);
  }

  function locate(block, anchor) {
    const value = text(block);
    const candidates = lookup.get(value);
    const original = sections.has(anchor) ? anchor : source.getElementById(anchor)?.closest('section')?.id;
    if (candidates?.has(original)) return original;
    if (candidates?.size === 1) return candidates.values().next().value;
    if (sections.has(original)) return original;
    const heading = source.getElementById(anchor + '-title')?.closest('section');
    if (heading && sections.has(heading.id)) return heading.id;
    throw Error('No matching section: ' + id + '/' + anchor + ' ' + value.slice(0, 60));
  }

  // Store only transitions. Block numbers follow the exact iterator used for matches.
  function ranges(root, provisional) {
    if (!root) return [];
    const marks = new Map();
    let folio;
    for (const element of root.querySelectorAll('*')) {
      if (element.classList.contains('page-marker')) folio = Number(element.id.slice(2));
      if (folio) marks.set(element, folio);
    }
    const result = [];
    let index = 0;
    for (const block of blocks(root)) {
      const anchor = block.closest('.review-article, details')?.id.replace(/^ocr-/, '') || 'front';
      const key = provisional || block.hasAttribute('data-view') ? anchor : locate(block, anchor);
      const entry = sections.get(key);
      if (!entry) throw Error('Missing reader article: ' + id + '/' + key);
      const { pages, target } = entry;
      const citation = provisional ? 'ocr-' + anchor : anchor;
      if (citations && !citations.has(citation)) citations.set(citation, target.split('/').at(-1));
      const number = Number(block.dataset.view) || marks.get(block);
      const view = provisional && (number || ocr.articles.find(a => a.id === key)?.view);
      const page = pages.find(p => provisional ? (entry.target.startsWith('s') && entry.target.includes('/') ? p.id === 'p-'+view : p.view === view) :
        block.hasAttribute('data-supplement') ? p.id === 'p-'+number :
        block.hasAttribute('data-view') && block.hasAttribute('data-kosmoglott') ? p.view === number :
        p.key === number || p.label === 'Págine ' + number ||
        p.label.endsWith('· Págine ' + number) || p.label === 'Image ' + number) || pages[0];
      const fragment = page ? target + '/' + page.id : target;
      if (result.at(-1)?.[1] !== fragment) result.push([index, fragment]);
      index++;
    }
    return result;
  }

  return { id, text: ranges(document.querySelector('.transcription'), false),
    ocr: ranges(document.querySelector('.ocr-supplement'), true) };
}
