// Apply the editorial second pass to both readers after the facsimile export.
// The imported texts and reviewed supplements remain independent sources.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';
import { blocks } from '../static/js/matches.js';

const read = f => JSON.parse(readFileSync(f, 'utf8'));
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const node = code => parseHTML('<html><body>'+code+'</body></html>').document.body.firstElementChild;
const grid = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));align-items:start;gap:0 1.15em;overflow-wrap:anywhere';
const pos = b => ' data-supplement data-view="'+b.view+'" data-leaf="p-'+b.view+'"'+(b.anchor?' id="'+b.anchor+'"':'');
function render({articles, pagesAsArticles}, pages, viewer) {
  const seen = new Set();
  function mark(b, inline=false) {
    if (viewer || seen.has(b.view)) return '';
    seen.add(b.view);
    const label = pages[b.view-1].label.split(' ').pop();
    const href = 'p-'+label;
    const link = '<a href="#'+href+'"'+(pagesAsArticles?' id="ocr-art-'+b.view+'"':'')+'>'+(inline?'':'p. ')+esc(label)+'</a>';
    const tag = inline?'sup':'div';
    return '<'+tag+' id="'+href+'" data-edition data-pagefind-ignore="all"'+(inline?'':' class="page-marker"')+'>'+link+'</'+tag+'>';
  }
  function block(b) {
    const t = esc(b.text);
    const start = b.columns?'<div style="'+grid+'" class="print-columns"><div>':b.nextColumn?'</div><div>':'';
    const end = b.endColumns?'</div></div>':'';
    const text = b.segments ? b.segments.map(s => mark(s,true)+'<span data-scan-segment'+pos(s)+'>'+esc(s.text)+'</span>').join(' ') :
      b.cells ? b.cells.map(row=>'<span style="'+grid+'">'+row.map(c=>'<span>'+esc(c)+'</span>').join(' ')+'</span>').join('') :
      b.footnote ? '<small>'+t+'</small>' : t;
    const tag = b.runs?'h3':'p';
    const attrs = b.footnote?' role="doc-footnote"':b.verse?' style="white-space:pre-wrap;text-align:start;text-indent:0"':
      b.cells?' style="text-align:start;text-indent:0;margin:.35em 0"':b.signature?' class="edition-credit"':'';
    return start+mark(b)+'<'+tag+(b.segments?'':pos(b))+attrs+'>'+text+'</'+tag+'>'+end;
  }
  return articles.map(a => {
    const legacy = pagesAsArticles || viewer ? '' : '<span id="ocr-'+a.id+'"></span>'+(a.legacy?'<span id="ocr-'+a.legacy+'"></span>':'');
    return mark(a)+(a.pairStart?'<div style="'+grid+'" data-poem-pair>':'')+
      '<section class="review-article" id="'+a.id+'" aria-labelledby="'+a.id+'-title">'+
      '<h2 id="'+a.id+'-title"'+pos(a)+'>'+legacy+esc(a.title)+'</h2>'+a.blocks.map(block).join('')+'</section>'+
      (a.pairEnd?'</div>':'');
  }).join('\n');
}

function revise(base,id,edition) {
  const dir = join(base,'lectura',id);
  const meta = read(join(dir,'issue.json'));
  const map = read(join(dir,'zones.json'));
  const {articles,zones,aliases,notice,status,path} = edition;
  // An existing transcription must never be replaced by an OCR edition.
  if (!id.startsWith('a') && !meta.articles.every(a=>a.ocr))
    throw Error('Check existing transcription '+id);
  const early = id.startsWith('a');
  const seriesB = id.startsWith('b');
  const keys = new Set(articles.map(a=>a.id));
  const entries = articles.map(({id,title,authors})=>({id,title,section:id,authors,kind:id==='front'?'masthead':'section'}));
  const toc = entries.map(a=>'<li><a href="#'+a.id+'">'+esc(a.title)+'</a></li>').join('');
  const continuous = join(base,path,'index.html');
  const view = join(dir,'index.html');
  let html = readFileSync(continuous,'utf8');
  const original = readFileSync(view,'utf8');
  const template = original.match(/<template id="source">([^]*?)<\/template>/);
  if (!template || !html.includes('ocr-supplement')) throw Error('Missing first pass '+id);
  const rendered = render(edition,meta.pages,false);
  let reader = render(edition,meta.pages,true);
  const old = html.match(/<div class="(?:reading )?ocr-supplement"[^>]*>[^]*?<\/details>\s*<\/div>/);
  if (!old || !old[0].includes('ocr-'+meta.articles.filter(a=>!early || a.id.startsWith('art-ocr-')).at(-1).id)) throw Error('Missing last section '+id);
  const editorial = '<p class="editorial-note" data-pagefind-ignore="all">'+esc(status+' · '+notice)+'</p>';
  const trans = '<div class="transcription" data-pagefind-body>'+rendered+'</div>';
  if (early) {
    const frag = node('<div>'+template[1]+'</div>');
    const before = frag.querySelectorAll('section[id^="art-ocr-"]');
    if (before.length!==keys.size || !before.every(a=>keys.has(a.id))) throw Error('Unexpected OCR '+id);
    for (const section of [...node('<div>'+reader+'</div>').children]) before[0].before(section);
    for (const section of before) section.remove();
    reader = frag.innerHTML;
    html = html.replace(old[0],'').replace(/(<div class="transcription"[^>]*>)/,m=>m+rendered)
      .replace(/(<details class="contents"[^]*?<ol>)/,m=>m+toc)
      .replace(/<p class="editorial-note">[^<]*<\/p>/g,()=>editorial);
    meta.articles = meta.articles.map(a=>entries.find(b=>b.id===a.id)??a);
    map.zones = [...zones,...map.zones.filter(z=>!keys.has(z.article))];
  } else {
    const wrapper = seriesB ? old[0].match(/^<div[^>]*>/)[0].replace('reading ocr-supplement','reading')+editorial+trans+'</div>' : trans;
    html = html.replace(old[0],()=>wrapper).replace(/(<details class="contents"[^]*?<ol>)[^]*?<\/ol>/,(_,start)=>start+toc+'</ol>');
    if (!seriesB) html = html.replace(/<p class="editorial-note">[^<]*<\/p>/,()=>editorial);
    meta.articles = entries;
    map.zones = zones;
  }
  Object.assign(meta,{status,notice,hasOCR:false,revised:true,aliases:{...meta.aliases,...aliases}});
  delete meta.extracts;
  const targets = new Set(zones.map(z=>z.article+'/'+z.page));
  const fragment = node('<div>'+reader+'</div>');
  fragment.querySelector('.transcription')?.removeAttribute('data-pagefind-ignore');
  const text = parseHTML(html).document.querySelector('.transcription');
  for (const root of [fragment,text]) {
    const seen = new Set();
    for (const b of blocks(root)) {
      const key=b.closest('section')?.id;
      if (!keys.has(key)) continue;
      const target=key+'/'+b.dataset.leaf;
      if (!targets.has(target)) throw Error('No matching scan '+id+'/'+target);
      seen.add(target);
    }
    for (const target of targets) if (!seen.has(target)) throw Error('No matching text '+id+'/'+target);
    for (const a of articles) {
      const section=root.querySelector('#'+a.id);
      if (!section || section.querySelector('[role=doc-footnote] ~ :not([role=doc-footnote],.page-marker)')) throw Error('Check notes '+id+'/'+a.id);
    }
  }
  writeFileSync(view,original.replace(template[0],()=>'<template id="source">'+reader+'</template>'));
  writeFileSync(continuous,html);
  writeFileSync(join(dir,'issue.json'),JSON.stringify(meta));
  writeFileSync(join(dir,'zones.json'),JSON.stringify(map));
}

export function publishRevisions(base) {
  for (const [id,edition] of Object.entries(read('data/relectures.json'))) revise(base,id,edition);
}
