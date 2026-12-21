import { blocks, issueMatches, markMatch } from './matches.js';
import { readingBar } from './reading.js';

const bar = document.querySelector('.reading-modes');
const reader = bar.dataset.reader;
const params = new URLSearchParams(location.search);
if (reader && !location.hash && !params.has('trova') && !params.has('letura') && !params.has('tema')) {
  location.replace(reader);
} else {
  start();
}

async function start() {
  const scan = bar.querySelector('a').getAttribute('href');
  bar.replaceChildren();
  const { facsimile, continuous } = readingBar(bar, scan, '?letura=continuat', 'Letura continuat');
  continuous.onclick = event => { event.preventDefault(); window.scrollTo(0, 0); };
  const contents = document.querySelector('.contents');
  const compact = matchMedia('(max-width: 900px)');
  if (contents && compact.matches) contents.open = false;
  contents?.addEventListener('click', event => {
    if (compact.matches && event.target.closest('a')) contents.open = false;
  });
  const toc = new Map([...document.querySelectorAll('.contents a')].map(a => [a.hash.slice(1), a]));
  const sections = [...document.querySelectorAll('.review-article, .ocr-supplement details')];
  let routes = [], selected, active, frame, jumping = false;
  function update() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      const line = bar.offsetHeight + 60;
      const above = el => el.getBoundingClientRect().top <= line;
      const section = sections.findLast(above);
      const link = toc.get(section?.id);
      if (link !== active) {
        active?.removeAttribute('aria-current');
        link?.setAttribute('aria-current', 'location');
        active = link;
      }
      if (jumping || !routes.length) return;
      if (selected) {
        const rect = selected.getBoundingClientRect();
        if (rect.bottom > bar.offsetHeight && rect.top < innerHeight) return;
        selected = null;
      }
      const route = routes.findLast(({ node }) => above(node));
      facsimile.href = route ? reader + '#' + route.target : reader + '#p-1';
    });
  }
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--reading-toolbar', bar.offsetHeight + 'px');
    update();
  }).observe(bar);
  window.addEventListener('scroll', update, { passive: true });
  const term = params.get('trova')?.slice(0, 250);
  const match = term && issueMatches(document, term)[Number(params.get('occ') || 1) - 1];
  const mark = match && markMatch(match, 'occurrence-trovat');
  function jump(node) {
    if (!node) return;
    jumping = true;
    const details = node.closest('details');
    if (details) details.open = true;
    requestAnimationFrame(() => {
      if (node === mark) node.focus({preventScroll:true});
      jumping = false;
      node.scrollIntoView({block: node === mark ? 'center' : 'start'});
      update();
    });
  }
  const anchor = () => document.getElementById(location.hash.slice(1));
  window.addEventListener('hashchange', () => { selected = null; jump(anchor()); });
  jump(mark || anchor());
  if (!reader) return;

  // Use the same block boundaries as search, including merged sections and OCR.
  const response = await fetch(reader + 'reading.json').catch(() => null);
  if (!response?.ok) return;
  const data = await response.json();
  for (const [type, selector] of [['text','.transcription'], ['ocr','.ocr-supplement']]) {
    const root = document.querySelector(selector);
    if (!root) continue;
    const nodes = [...blocks(root)];
    for (const [index, target] of data[type]) routes.push({node:nodes[index], target});
  }
  if (mark) {
    const route = routes.findLast(({node}) => node.contains(mark) ||
      (node.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING));
    if (route) {
      selected = mark;
      facsimile.href = reader + '#' + route.target;
    }
  } else if (params.has('de') && !location.hash) {
    const from = params.get('de');
    const parts = from.split('/').filter(p => !['strip','double','single'].includes(p));
    const page = parts.at(-1)?.startsWith('p-') ? parts.pop() : null;
    const article = parts.find(id => id.startsWith('art-') || id === 'front');
    const supplement = parts[0] !== article ? parts[0] : null;
    facsimile.href = reader + '#' + from;
    const target = routes.find(r => r.target === [...parts, page].filter(Boolean).join('/')) ||
      routes.find(r => article && r.target.split('/').includes(article)) ||
      routes.find(r => r.target.endsWith('/' + page) &&
        (supplement ? r.target.startsWith(supplement + '/') : r.target.split('/').length === 2));
    if (target) {
      selected = target.node;
      jump(selected);
    }
  }
  update();
}
