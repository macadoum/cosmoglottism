import '/js/theme.js';
import { viewport } from './viewport.js';
import { readingBar, preference } from '/js/reading.js';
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
  const uid = document.body.dataset.edition;
  const keys = await json('/lectura/'+uid+'/tabs.json');
  const docs = await Promise.all(keys.map(async key => {
    const root='/lectura/'+key+'/';
    const [meta, annotations]=await Promise.all([json(root+'issue.json'),json(root+'zones.json')]);
    return {...meta,zones:annotations.zones};
  }));
  const main=docs[0], saved=new Map(), tabs=$('#tabs');
  const source = $('#source').content, panel = $('#panel'), book = $('#book');
  const menu = $('#menu'), choices = $('#choices'), mobile = matchMedia('(max-width: 760px) and (min-height: 491px), (max-width: 490px) and (orientation: portrait)');
  let issue, pages, articles, page=-1, focusedPage=0, active, mode='single', outlines=preference('zones') === 'on';
  const bar = document.createElement('nav');
  $('header').after(bar);
  const { facsimile, continuous } = readingBar(bar, location.pathname, '#', 'Facsimile');
  bar.append(document.createElement('theme-picker'));
  const resume = document.createElement('button');
  resume.id = 'resume';
  resume.type = 'button';
  resume.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4Z"/></svg>';
  const caption = document.createElement('span');
  caption.textContent = 'Memorar li position';
  resume.append(caption);
  bar.append(resume);
  let saving = preference('resume') !== 'off';
  const positionKey = 'position-' + uid;
  function refreshResume() {
    pressed('resume', saving);
    resume.title = saving ? 'Desactivar e efaciar li positiones memorat' : 'Memorar li position de letura';
    resume.setAttribute('aria-label', 'Memorar li position de letura');
  }
  refreshResume();
  on('resume', () => {
    saving = !saving;
    preference('resume', saving ? 'on' : 'off');
    refreshResume();
    if (saving) save();
    else {
      try {
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith('cosmoglotta-position-')) localStorage.removeItem(key);
        }
      } catch { /* Private browsing. */ }
    }
    message(saving ? 'Position memorat in ti aparate.' : 'Positiones de letura efaciat.');
  });
  function save() {
    if (!saving || !issue || preference('resume') === 'off') return;
    preference(positionKey, JSON.stringify({hash:hash(), position:viewer.snapshot(), scroll:$('#reading').scrollTop}));
  }
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  function lastView() {
    if (!saving) return;
    try {
      const state = JSON.parse(preference(positionKey));
      if (typeof state?.hash === 'string' && (!location.hash || state.hash === location.hash)) return state;
    } catch { /* Ignore incomplete bookmarks. */ }
  }

  // A standalone reader can show a continuous sequence of scans.
  const sequence = document.createElement('div');
  sequence.id = 'sequence';
  sequence.hidden = true;
  sequence.tabIndex = 0;
  $('main').append(sequence);
  let selectedPart;
  let fallback = false;
  function updateViews() {
    fallback = !main.reading || !issue.articles.length;
    const url = new URL(main.reading || location.pathname, location.origin);
    url.searchParams.set('letura','continuat');
    if (active || focusedPage || issue !== main || mode !== 'single') url.searchParams.set('de',hash().slice(1));
    facsimile.href = hash();
    continuous.href = fallback ? hash() + '/continuat' : url.href;
  }
  function showSequence(open) {
    if (open === !sequence.hidden) return;
    sequence.hidden = !open;
    $('footer').hidden = open;
    $('#toc').disabled = open || !articles.length;
    $('#stage').inert = panel.inert = open;
    (open ? facsimile : continuous).removeAttribute('aria-current');
    (open ? continuous : facsimile).setAttribute('aria-current','page');
    sequence.replaceChildren();
    if (!open) return;
    const notice = document.createElement('p');
    notice.textContent = issue.notice || 'Facsimile · Letura continuat';
    sequence.append(notice);
    for (const p of pages) {
      const image = new Image();
      image.width = p.width;
      image.height = p.height;
      image.loading = 'lazy';
      image.alt = p.label;
      image.src = p.scan;
      const link = document.createElement('a');
      link.href = '#' + [issue === main ? '' : issue.id, p.id, mode].filter(Boolean).join('/');
      link.append(image);
      sequence.append(link);
    }
    sequence.focus();
    if (focusedPage) sequence.children[focusedPage+1].scrollIntoView();
  }
  sequence.onscroll = () => {
    if (sequence.hidden) return;
    const mid = sequence.getBoundingClientRect().top + sequence.clientHeight / 2;
    const index = [...sequence.children].findLastIndex(el => el.getBoundingClientRect().top <= mid) - 1;
    if (index >= 0 && index !== focusedPage) {
      focusedPage = index;
      active = undefined;
      updateViews();
      history.replaceState(null, '', continuous.href);
    }
  };
  facsimile.onclick = e => { if (sequence.hidden) e.preventDefault(); };

  const title = id => articles.find(a => a.id === id).title;
  const first = id => pages.findIndex(p => p.id === issue.zones.find(z => z.article === id)?.page);
  const align = n => mode==='double' && n>0 ? n-(n+1)%2 : n;
  const indices = n => mode==='double' && n>0 && n<pages.length-1 ? [n,n+1] : [n];
  function hash() {
    return '#'+[issue===main ? '' : issue.id,active && (selectedPart || active),pages[focusedPage].id,
      mode==='single' ? '' : mode].filter(Boolean).join('/');
  }
  function remember(replace=false) {
    updateViews();
    save();
    if (location.hash!==hash()) history[replace?'replaceState':'pushState'](null,'',hash());
  }
  function selectZone(zone) {
    const id=zone.closest('.leaf').dataset.page;
    go(pages.findIndex(p=>p.id===id),zone.dataset.anchor || zone.dataset.article,false);
  }
  const viewer=viewport($('#stage'),book,selectZone,n=>{
    if (mode!=='strip' || n===focusedPage) return;
    page=focusedPage=n;
    indicate();
    remember(true);
  });
  function indicate() {
    $('#page').value=page;
    $('#prev').disabled=!page;
    $('#next').disabled=indices(page).at(-1)===pages.length-1;
  }
  function controls() {
    const select=$('#page');
    select.replaceChildren();
    pages.forEach((p,i)=>{
      if (align(i)!==i) return;
      const option=new Option(indices(i).map(n=>n+1).join('–'),i);
      option.title=p.label;
      select.add(option);
    });
    $('#total').textContent='/ '+pages.length;
    for(const name of ['single','double','strip']) pressed(name,mode===name);
    $('#overview').hidden=mode!=='strip';
    $('#fit').title=mode==='strip' ? 'Adaptar al altore' : 'Adaptar al fenestre';
    $('#fit').setAttribute('aria-label',$('#fit').title);
    $('#copy').hidden=false;
    panel.setAttribute('aria-label','Transcription');
    $('#toc').disabled=!articles.length;
    $('#zones').disabled=!issue.zones.length;
    $('#toc').title=articles.length ? 'Sommarie' : issue.notice;
    for(const el of tabs.children) {
      const current=el.dataset.doc===issue.id;
      el.setAttribute('aria-selected',current);
      el.tabIndex=current ? 0 : -1;
    }
  }
  function show(n, state) {
    page=align(n);
    const strip=mode==='strip';
    const current=strip ? pages : indices(page).map(i=>pages[i]);
    viewer.show(current.map(p=>sheet(p,issue.zones,title,()=>
      message('Li facsimile ne es disponibil.',true))),strip,n,state);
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
    const original = source.querySelector('#' + entry.section);
    // Keep independently addressable texts side by side when the panel has room.
    const pair = original.closest('[data-poem-pair]');
    const fragment = (pair && body.clientWidth >= (Number(pair.dataset.pairWidth) || 28) * parseFloat(getComputedStyle(document.documentElement).fontSize)
      ? pair : original).cloneNode(true);
    fragment.querySelectorAll('.page-marker').forEach(node => node.remove());
    if (entry.parts) {
      // Preserve source IDs for bookmarks, quotations and subheading links.
      const subheading = node => {
        const original = node.querySelector('h2');
        if (original) {
          const h = document.createElement('h3');
          h.id = original.id;
          h.append(...original.childNodes);
          original.replaceWith(h);
        }
      };
      if (fragment.querySelector('h2')?.textContent.trim() !== entry.title && id !== 'front') {
        subheading(fragment);
        const title = document.createElement('h2');
        title.textContent = entry.title;
        fragment.prepend(title);
      }
      for (const key of entry.parts.slice(1)) {
        const part = source.querySelector('#'+key).cloneNode(true);
        part.querySelectorAll('.page-marker').forEach(node => node.remove());
        subheading(part);
        fragment.append(part);
      }
    }
    if (first(id) < 0) {
      // Some editorial entries, including contents lists, have no printed zone.
      const notice = document.createElement('p');
      notice.className = 'text-only-note';
      notice.textContent = 'Solmen textu · null zone identificat in li facsimile.';
      fragment.classList.add('text-only');
      body.append(notice);
    }
    body.append(fragment);
    $('#reading').scrollTop = 0;
  }

  function go(n,id,jump=true,historyMode='push',position) {
    if (n<0 || n>=pages.length) return;
    focusedPage=n;
    const group = issue.aliases?.[id] || id;
    const changed = active !== group;
    const part = id && id !== group ? id : undefined;
    if (changed) read(group);
    if (group && (changed || part !== selectedPart || !jump)) {
      const reading = $('#reading');
      const target = part ? $('article #'+part) : $('article [data-leaf="'+pages[n].id+'"]');
      const scroll = target && (part || target.previousElementSibling?.hasAttribute('data-leaf'));
      reading.scrollTop = scroll ? reading.scrollTop + target.getBoundingClientRect().top -
        reading.getBoundingClientRect().top - 12 : 0;
    }
    selectedPart = part;
    if (page<0 || (mode!=='strip' && page!==align(n))) show(n,position);
    else if (mode==='strip') {
      page=n;
      if(jump) viewer.jump(n);
    }
    mark();
    indicate();
    if (historyMode!=='none') remember(historyMode==='replace');
  }
  function activate(doc,target,back=false) {
    if (!sequence.hidden) showSequence(false);
    if (issue && doc!==issue)
      saved.set(issue.id,{n:focusedPage,id:selectedPart || active,mode,position:viewer.snapshot(),scroll:$('#reading').scrollTop});
    const old=saved.get(doc.id);
    const state=target ?? old ?? {n:0,mode};
    const restore=old && state.n===old.n && state.id===old.id && state.mode===old.mode;
    issue=doc; pages=doc.pages; articles=doc.articles;
    mode=state.mode;
    page=-1;
    active=undefined;
    panel.hidden=true;
    $('article').replaceChildren();
    document.title=doc.title+' · Facsimile';
    controls();
    go(state.n,state.id,false,back?'none':'push',state.position ?? (restore ? old.position : undefined));
    updateViews();
    if (restore || state.scroll) $('#reading').scrollTop=state.scroll ?? old.scroll;
    message(doc.gap || (doc!==main ? doc.notice : ''));
  }
  function restore(event) {
    // Back to the initial bare URL must recover the opening view, not the last click.
    const last = event?.state?.opening ?? lastView();
    const parts=(last?.hash || location.hash).slice(1).split('/');
    let doc=docs.find(d=>d.id===parts[0]) ?? main;
    if (doc===main && parts[0]?.startsWith('art-')) {
      doc=docs.find(d=>d.articles.some(a=>a.id===parts[0])) ?? main;
    }
    const token=parts.find(s=>/^p-\d+$/.test(s));
    let n=token ? Number(token.slice(2))-1 : -1;
    // The old A38 links counted supplementary views from 17 onwards.
    if(doc===main && uid==='a38' && n>=16 && n<24) {doc=docs[1]; n-=16;}
    const id=parts.find(key=>Object.hasOwn(doc.aliases || {},key)) ??
      doc.articles.find(a=>parts.includes(a.id))?.id;
    const zone=doc.zones.find(z=>(z.anchor || z.article)===id);
    if(n<0 || n>=doc.pages.length) n=Math.max(0,doc.pages.findIndex(p=>p.id===zone?.page));
    const layouts=['single','double','strip'];
    const layout=layouts.find(name=>parts.includes(name)) ??
      (!parts[0] && layouts.includes(preference('layout')) ? preference('layout') : 'single');
    const position=last?.position;
    const valid=position && [position.zoom,position.cx,position.cy].every(Number.isFinite) && position.zoom>0;
    activate(doc,{n,id,mode:layout,position:valid ? position : undefined,scroll:last?.scroll},true);
    if(fallback && parts.includes('continuat')) showSequence(true);
    if (!location.hash) history.replaceState({opening:{hash:hash(),position:viewer.snapshot()}}, '');
    save();
  }
  tabs.hidden=docs.length<2;
  for(const doc of docs) {
    const tab=document.createElement('button');
    tab.dataset.doc=doc.id;
    tab.textContent=doc.title.replace('Nr. ', 'Nr.\u00a0');
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls','stage');
    tab.onclick=()=>{if(doc!==issue) activate(doc);};
    tabs.append(tab);
  }
  tabs.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const i=(docs.indexOf(issue)+(e.key==='ArrowRight'?1:-1)+docs.length)%docs.length;
    tabs.children[i].click(); tabs.children[i].focus();
  };
  function openArticle(id) {
    const n=first(id);
    go(n<0?focusedPage:n,id,n>=0);
    if (n<0) message('Solmen textu · null zone identificat');
  }
  const adjacent = delta => {
    const target = articles[articles.findIndex(a=>a.id===active)+delta];
    if (target) openArticle(target.id);
  };
  window.onpopstate=restore;
  on('before',()=>adjacent(-1));
  on('after',()=>adjacent(1));
  on('close',()=>{go(focusedPage,undefined,false);$('#stage').focus();});
  on('prev',()=>go(align(page-1),active));
  on('next',()=>go(indices(page).at(-1)+1,active));
  for (const name of ['single','double','strip']) on(name,()=>{
    preference('layout',name);
    if(mode===name) return;
    mode=name;
    controls();
    show(focusedPage);
    mark(); indicate(); remember();
  });
  on('overview',viewer.overview);
  on('zones',()=>{
    outlines=!outlines;
    preference('zones',outlines?'on':'off');
    pressed('zones',outlines);
    book.classList.toggle('outlines',outlines);
  });
  pressed('zones',outlines);
  book.classList.toggle('outlines',outlines);
  $('#page').onchange=e=>go(Number(e.target.value),active);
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
  on('link', () => copy(location.href.split('#')[0] + hash()));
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
    if(issue.gap) {
      const note=document.createElement('p');
      note.textContent=issue.gap;
      choices.append(note);
    }
    for (const entry of articles) {
      const button = document.createElement('button');
      button.textContent = entry.title;
      const number = document.createElement('span');
      number.textContent = first(entry.id)<0 ? 'Textu' : first(entry.id)+1;
      button.append(number);
      if (entry.id === active) button.setAttribute('aria-current','true');
      button.onclick = () => { menu.close(); openArticle(entry.id); };
      choices.append(button);
    }
  });
  on('info', () => {
    dialog('Fontes e comandes');
    choices.append($('#help').content.cloneNode(true));
    const local=document.createElement('p');
    local.textContent='Li marca de libres memora li position de chascun númere in ti aparate. Desactivar it efacia li positiones. Li mode clar o obscur, li disposition del págines e li zones es memorat sin conto.';
    $('#notice').before(local);
    $('#original').href = issue.scan;
    $('#original').textContent = 'Facsimile · '+issue.scan_provider;
    if (pages[focusedPage].source) {
      const link=document.createElement('a');
      link.href=pages[focusedPage].source;
      link.textContent=pages[focusedPage].label+' · Original';
      $('#original').after(document.createElement('br'),link);
    }
    $('#text').hidden=!issue.transcript;
    if(issue.transcript) $('#text').href=issue.transcript;
    if(issue.evidence) {
      const link=document.createElement('a');
      link.href=issue.evidence; link.textContent='Plan de Aparition';
      $('#notice').after(link);
    }
    $('#notice').textContent = [issue.gap,issue.notice].filter(Boolean).join(' ');
  });
  on('issues', async () => {
    const catalog = await json('/lectura/navigation.json');
    dialog('Archives');
    const select = document.createElement('select'), list = document.createElement('div');
    select.setAttribute('aria-label','Serie');
    for (const [s,label] of [['A','Serie A'],['B','Serie B'],['Supplement','Supplementes'],['H','Helvetia · Svissia'],['G','Cosmoglotta 1951–1972'],['M','Cosmoglotta modern'],['C','Cosmoglotta Comunité'],['I','IE-Munde'],['L','Libres e documentes']]) {
      if (catalog.some(item => item.series === s)) select.add(new Option(label,s));
    }
    select.value = issue.series;
    select.onchange = () => {
      list.replaceChildren();
      for (const item of catalog.filter(i => i.series === select.value)) {
        const a = document.createElement('a');
        a.href = item.url;
        a.textContent = (item.title || 'Nr ' + item.number) + ' · ' + item.period + (item.interactive ? ' · Facsimile' : ' ↗');
        a.onclick=()=>menu.close();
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
    if (!sequence.hidden || menu.open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('select')) return;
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
