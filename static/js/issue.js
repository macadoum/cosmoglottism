import { findMatches, markMatch } from './matches.js';
import { makePrintedReader } from './printed.js';

const contents = document.querySelector('.contents');
const compact = matchMedia('(max-width: 900px)');
if (compact.matches) contents.open = false;

const transcript = document.querySelector('.transcription');
const reader = document.querySelector('.print-reader');
const toolbar = document.querySelector('.reading-modes');
const controls = toolbar.querySelector('.print-controls');
const facsimile = toolbar.querySelector('.reader-facsimile');
const fullFacsimile = facsimile.getAttribute('href');
const pageIndex = document.querySelector('.page-index');
const tocLinks = new Map([...contents.querySelectorAll('a')].map(link => [link.hash.slice(1), link]));
const menu = document.querySelector('.theme-menu');
const choice = document.querySelector('.theme-choice');
const status = document.querySelector('.theme-status');
const allowed = new Set([...choice.options].map(option => option.value));
const args = new URLSearchParams(location.search);
const term = args.get('trova')?.slice(0, 250);
const occurrence = Number(args.get('occ') || 1);
const match = term && Number.isInteger(occurrence) && occurrence > 0
  ? findMatches(transcript, term)[occurrence - 1] : null;
const marked = match ? markMatch(match, 'occurrence-trovat') : null;
const storageKey = 'cosmoglotta-tema';
let printed;
let loading;
let theme = 'continu';
let change = 0;
let readingLine = 0;
let tocFrame;
let activeLink;

function updateContents() {
  if (tocFrame) return;
  tocFrame = requestAnimationFrame(() => {
    tocFrame = undefined;
    const articles = [...(theme === 'original' ? reader : transcript).querySelectorAll('.review-article')];
    const article = articles.findLast(section => section.getBoundingClientRect().top <= readingLine + 48)
      ?? (theme === 'original' ? articles[0] : undefined);
    const link = tocLinks.get(article?.dataset.article || article?.id);
    if (link === activeLink) return;
    activeLink?.removeAttribute('aria-current');
    link?.setAttribute('aria-current', 'location');
    activeLink = link;
  });
}

new ResizeObserver(() => {
  readingLine = toolbar.offsetHeight;
  document.documentElement.style.setProperty('--reading-toolbar', `${readingLine}px`);
  updateContents();
}).observe(toolbar);
window.addEventListener('scroll', updateContents, { passive: true });
contents.addEventListener('click', event => {
  if (compact.matches && event.target.closest('a')) contents.open = false;
});

function preference() {
  try { return localStorage.getItem(storageKey); }
  catch { return null; }
}

function currentHash() {
  try { return decodeURIComponent(location.hash.slice(1)); }
  catch { return ''; }
}

function visibleMarker() {
  const markers = [...transcript.querySelectorAll('.page-marker[id]')];
  return markers.findLast(marker => marker.getBoundingClientRect().top <= readingLine + 48)?.id || markers[0]?.id;
}

function scrollToAnchor(anchor) {
  const target = document.getElementById(anchor);
  if (!target) return;
  requestAnimationFrame(() => {
    if (target.id === 'occurrence-trovat') target.focus({ preventScroll: true });
    target.scrollIntoView({ block: target.id === 'occurrence-trovat' ? 'center' : 'start' });
  });
}

async function switchTheme(next, fromMenu, anchor) {
  const request = ++change;
  status.hidden = true;
  if (next === 'original' && !printed) {
    try { printed = await (loading ||= makePrintedReader(reader, transcript, controls, facsimile, updateContents)); }
    catch {
      loading = undefined;
      if (request === change) {
        status.textContent = 'Li págines del original ne es disponibil.';
        status.hidden = false;
        choice.value = theme;
      }
      return;
    }
  }
  if (request !== change) return;
  if (next === 'original') {
    if (theme !== 'original') transcript.replaceWith(reader);
    reader.hidden = false;
    printed.openAt(anchor);
  } else if (theme === 'original') {
    reader.replaceWith(transcript);
    reader.hidden = true;
  }
  theme = next;
  controls.hidden = theme !== 'original';
  if (pageIndex) pageIndex.hidden = theme === 'original';
  if (theme !== 'original') facsimile.href = fullFacsimile;
  document.documentElement.dataset.readingTheme = theme;
  choice.value = theme;
  if (fromMenu) {
    try { localStorage.setItem(storageKey, theme); } catch { /* URL still records the selection. */ }
    const url = new URL(location.href);
    url.searchParams.set('tema', theme);
    history.replaceState(null, '', url);
  }
  if (anchor) scrollToAnchor(anchor);
  updateContents();
}

menu.hidden = false;
choice.addEventListener('change', () => {
  const hash = currentHash();
  const relevant = hash === match?.anchor && marked ? marked.id : hash;
  const anchor = relevant && relevant !== 'edition' ? relevant :
    reader.querySelector('.print-sheet')?.id || visibleMarker();
  switchTheme(choice.value, true, anchor);
});
window.addEventListener('hashchange', () => {
  if (theme === 'original') {
    const anchor = currentHash();
    printed.openAt(anchor);
    if (anchor) scrollToAnchor(anchor);
  }
});

const wanted = args.get('tema') || preference();
const hash = currentHash();
const start = marked && (!hash || hash === match.anchor) ? marked.id : hash;
switchTheme(allowed.has(wanted) ? wanted : 'continu', false, start);
