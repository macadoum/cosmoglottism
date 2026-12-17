import { viewport } from './viewport.js';
import { sheet } from './sheet.js';

const $ = selector => document.querySelector(selector);
const on = (id, handler) => { $('#' + id).onclick = handler; };
const pressed = (id, value) => $('#' + id).setAttribute('aria-pressed', value);
const json = async file => {
  const response = await fetch(file);
  if (!response.ok) throw new Error(file);
  return response.json();
};
let timer;
function message(text, persist = false) {
  clearTimeout(timer);
  $('#message').textContent = text;
  if (!persist) timer = setTimeout(() => $('#message').textContent = '', 2500);
}

async function start() {
  const [issue, annotations] = await Promise.all([json('issue.json'),json('zones.json')]);
  const { pages, articles } = issue;
  const source = $('#source').content, panel = $('#panel'), book = $('#book');
  const menu = $('#menu'), choices = $('#choices'), mobile = matchMedia('(max-width: 760px)');
  const title = id => articles.find(a => a.id === id).title;
  const first = id => pages.findIndex(p => p.id === annotations.zones.find(z => z.article === id)?.page);
  let page = -1, focusedPage = 0, active, spread = false, outlines = false;
  function selectZone(zone) {
    const id = zone.closest('.leaf').dataset.page;
    go(pages.findIndex(p => p.id === id), zone.dataset.article);
  }
  const viewer = viewport($('#stage'), book, selectZone);
  const indices = n => spread && n > 0 && n < pages.length - 1 ? [n,n+1] : [n];
  const align = n => spread && n > 0 ? n - (n+1)%2 : n;
  function show(n) {
    page = align(n);
    const current = indices(page);
    viewer.show(current.map(i => sheet(pages[i], annotations.zones, title, () =>
      message('Li facsimile ne es disponibil.', true))));
    for (const option of $('#page').options) {
      const i = Number(option.value);
      option.hidden = i !== align(i);
      option.textContent = indices(i).map(n => n+1).join('–');
    }
    $('#page').value = page;
    $('#prev').disabled = !page;
    $('#next').disabled = current.at(-1) === pages.length-1;
    $('#total').textContent = '/ ' + pages.length;
    pressed('single', !spread);
    pressed('double', spread);
    if (pages[page].supplement) message('Suplement nro 7 · Solmen facsimile');
  }
  function mark(hover) {
    for (const zone of book.querySelectorAll('polygon')) {
      const id = zone.dataset.article;
      zone.classList.toggle('hover', id === hover);
      zone.setAttribute('aria-pressed', id === active);
    }
  }
  book.onpointerover = e => mark(e.target.dataset.article);
  book.onpointerout = () => mark();
  book.onfocusin = e => mark(e.target.dataset.article);
  book.onfocusout = () => mark();
  book.onclick = e => {
    if (e.detail === 0 && e.target.dataset.article) selectZone(e.target);
  };
  function read(id) {
    active = id;
    panel.hidden = !id;
    const body = $('article');
    body.replaceChildren();
    if (!id) return;
    const index = articles.findIndex(a => a.id === id);
    const entry = articles[index];
    $('#position').textContent = (index+1) + ' / ' + articles.length;
    $('#before').disabled = !index;
    $('#after').disabled = index === articles.length - 1;
    $('#byline').textContent = entry.authors.join(' · ');
    const fragment = source.querySelector('#' + entry.section).cloneNode(true);
    fragment.querySelectorAll('.page-marker').forEach(node => node.remove());
    body.append(fragment);
    $('#reading').scrollTop = 0;
  }
  function go(n, id, remember = true) {
    if (n < 0 || n >= pages.length) return;
    focusedPage = n;
    if (id !== active) read(id);
    if (align(n) !== page) show(n);
    mark();
    const hash = '#' + (id ? id + '/' : '') + pages[n].id;
    if (remember && location.hash !== hash) history.pushState(null, '', hash);
  }
  function restore() {
    const parts = location.hash.slice(1).split('/');
    const id = articles.find(a => a.id === parts[0])?.id;
    const n = pages.findIndex(p => p.id === parts.at(-1));
    go(n >= 0 ? n : id ? first(id) : 0, id, false);
  }
  function openArticle(id) { go(first(id), id); }
  const adjacent = delta => {
    const target = articles[articles.findIndex(a => a.id === active) + delta];
    if (target) openArticle(target.id);
  };
  window.onpopstate = restore;
  on('before', () => adjacent(-1));
  on('after', () => adjacent(1));
  on('close', () => { go(focusedPage); $('#stage').focus(); });
  on('prev', () => go(align(page-1), active));
  on('next', () => go(indices(page).at(-1)+1, active));
  function mode(value) {
    spread = value;
    page = -1;
    go(focusedPage, active, false);
  }
  on('single', () => mode(false));
  on('double', () => mode(true));
  on('zones', () => {
    outlines = !outlines;
    pressed('zones', outlines);
    book.classList.toggle('outlines', outlines);
  });
  pressed('zones', false);
  pages.forEach((p, i) => {
    const option = new Option(i+1, i);
    option.title = p.label;
    $('#page').add(option);
  });
  $('#page').onchange = e => { go(Number(e.target.value), active); e.target.value = page; };
  on('plus', () => viewer.magnify(1.25));
  on('minus', () => viewer.magnify(.8));
  on('fit', viewer.reset);
  on('full', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { message('Plen ecran ne disponibil.'); }
  });
  if (!document.fullscreenEnabled) $('#full').hidden = true;
  async function copy(value) {
    try { await navigator.clipboard.writeText(value); message('Copiat'); }
    catch { window.prompt('Copiar', value); }
  }
  on('copy', () => copy($('article').innerText));
  on('link', () => copy(location.href.split('#')[0] + '#' + active));
  $('article').onclick = e => {
    const link = e.target.closest('a');
    if (!link) return;
    const hash = link.getAttribute('href');
    if (hash?.startsWith('#')) {
      e.preventDefault();
      const id = hash.slice(1);
      if (articles.some(a => a.id === id)) openArticle(id);
      else document.getElementById(id)?.scrollIntoView({block:'center'});
    }
  };

  function dialog(name) {
    choices.replaceChildren();
    $('#menu h2').textContent = name;
    menu.showModal();
    menu.scrollTop = 0;
  }
  on('toc', () => {
    dialog('Sommarie');
    for (const entry of articles) {
      const button = document.createElement('button');
      button.textContent = entry.title;
      const number = document.createElement('span');
      number.textContent = first(entry.id) + 1;
      button.append(number);
      if (entry.id === active) button.setAttribute('aria-current','true');
      button.onclick = () => { menu.close(); openArticle(entry.id); };
      choices.append(button);
    }
  });
  on('info', () => {
    dialog('Fontes e comandes');
    choices.append($('#help').content.cloneNode(true));
    $('#original').href = issue.scan;
    $('#text').href = issue.transcript;
    $('#notice').textContent = issue.notice;
  });
  on('issues', async () => {
    const catalog = await json('navigation.json');
    dialog('Archives');
    const select = document.createElement('select'), list = document.createElement('div');
    select.setAttribute('aria-label','Serie');
    for (const s of ['A','B']) select.add(new Option('Serie ' + s, s));
    select.value = issue.series;
    select.onchange = () => {
      list.replaceChildren();
      for (const item of catalog.filter(i => i.series === select.value)) {
        const a = document.createElement('a');
        a.href = item.id === issue.id ? './' : item.url;
        a.textContent = 'Nr ' + item.number + ' · ' + item.period + (item.id === issue.id ? ' · Facsimile' : ' ↗');
        list.append(a);
      }
    };
    choices.append(select,list);
    select.onchange();
  });
  menu.onclick = e => { if (e.target === menu) menu.close(); };

  const gutter = $('#gutter');
  function size(value) {
    panel.style.setProperty(mobile.matches ? '--height' : '--width', value + 'px');
  }
  function orientation() {
    gutter.setAttribute('aria-orientation', mobile.matches ? 'horizontal' : 'vertical');
  }
  orientation();
  mobile.onchange = orientation;
  gutter.onpointerdown = e => gutter.setPointerCapture(e.pointerId);
  gutter.onpointermove = e => {
    if (!gutter.hasPointerCapture(e.pointerId)) return;
    size(mobile.matches ? $('main').getBoundingClientRect().bottom - e.clientY : e.clientX);
  };
  document.addEventListener('keydown', e => {
    if (menu.open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('select')) return;
    const dir = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if (dir && e.target === gutter) {
      size(mobile.matches ? panel.offsetHeight - dir[1]*24 : panel.offsetWidth + dir[0]*24);
    } else if (e.key === 'Escape' && active) $('#close').click();
    else if (e.target.closest('#reading')) return;
    else if (dir && (e.shiftKey || dir[1])) viewer.pan(-dir[0]*50,-dir[1]*50);
    else if (dir) $(dir[0] > 0 ? '#next' : '#prev').click();
    else if (e.key === '+' || e.key === '=') $('#plus').click();
    else if (e.key === '-') $('#minus').click();
    else if (e.key === '0') viewer.reset();
    else if (['Enter',' '].includes(e.key) && e.target.dataset.article) selectZone(e.target);
    else return;
    e.preventDefault();
  });
  restore();
}
start().catch(err => { console.error(err); message('Errore de cargament.', true); });
