// Apply the same editorial decisions to the compact facsimile export and pilot.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { publishComparisons } from './comparisons.mjs';
import { publishSupplements } from './supplements.mjs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const write = (file, value) => writeFileSync(file, JSON.stringify(value));
const escape = text => text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const notice = 'OCR · Transcription provisori. Ples verificar li textu per li facsimile.';

// The printed page breaks take precedence over the position of a heading
// in the PBworks transcript. Keep wording, page markers and source anchors.
function boundaries(base,id,doc,map) {
  if (!['a140','a143','a144','b105'].includes(id)) return;
  const file = join(base,id,'index.html');
  let html = readFileSync(file,'utf8');
  function replace(pattern, render) {
    const next = html.replace(pattern, render);
    if (next === html) throw Error('Check source boundary '+id);
    html = next;
  }
  function bounds(article, page, top, bottom) {
    const z=map.zones.find(z=>z.page===page && z.article===article);
    if (!z) throw Error('Missing zone '+id+'/'+article);
    z.points=[[14,top],[986,top],[986,bottom],[14,bottom]];
    return z;
  }
  if (id==='a140') {
    replace(/(<div class="page-marker" id="p-83"[^]*?<\/div>)\s*<p>VICTORIE del NATURALITÁ<\/p>\s*(<\/section>\s*<section [^>]+id="art-51"[^>]*>)/,
      '$2\n$1\n<h2>VICTORIE del NATURALITÁ</h2>\n');
    replace(/<h2 id="art-51-title">([^<]+)<\/h2>/,'<h3 id="art-51-title">$1</h3>');
    bounds('art-51','p-3',90,513);
    doc.articles.find(a=>a.id==='art-51').authors=['Ric Berger'];
  }
  if (id==='a143') {
    replace(/(<\/section>\s*<section [^>]+id="art-163"[^>]*>)\s*<h2 id="art-163-title">([^<]+)<\/h2>\s*<p>PENSAS<\/p>/,
      '<p>$2</p>\n$1\n<h2 id="art-163-title">PENSAS</h2>');
    const entry=doc.articles.find(a=>a.id==='art-163');
    entry.title='Pensas';
    entry.authors=['Multatuli'];
    bounds('art-159','p-9',303,655);
    bounds('art-163','p-9',657,966);
  }
  if (id==='a144') {
    replace(/(<p>Ante poc témpor un facte tre curiosi)/,
      '</section>\n<section class="review-article" id="art-borloz">$1');
    replace(/(<div class="page-marker" id="p-31"[^]*?<\/div>)\s*<p>(CELEBRI PICTURAS: Jul. RECAMIER de GERARD)<\/p>/,
      '</section>\n<section class="review-article" id="art-recamier">$1<h2>$2</h2>');
    doc.articles.find(a=>a.id==='art-493').authors=[];
    doc.articles.push({id:'art-borloz',section:'art-borloz',title:'Ante poc témpor un facte tre curiosi…',authors:[],kind:'section'},
      {id:'art-recamier',section:'art-recamier',title:'Celebri picturas · Jul. Recamier de Gerard',authors:['Ric Berger'],kind:'section'});
    bounds('art-493','p-14',363,610);
    const previous=map.zones.find(z=>z.article==='art-486' && z.page==='p-14');
    if (previous) bounds('art-486','p-14',36,361);
    bounds('art-493','p-15',9,966).article='art-recamier';
    map.zones.splice(map.zones.findIndex(z=>z.article==='art-recamier'),0,
      {page:'p-14',article:'art-borloz',status:'draft',points:[[14,612],[986,612],[986,966],[14,966]]});
  }
  if (id==='b105') {
    // Separate the two columns below the bylines.
    for (const z of map.zones.filter(z=>z.page==='p-8' && ['art-7','art-8'].includes(z.article))) {
      z.points=z.article==='art-7'
        ? [[93,70],[523,70],[523,134],[464,134],[464,565],[93,565]]
        : [[528,70],[921,70],[921,565],[469,565],[469,136],[528,136]];
    }
  }
  writeFileSync(file,html);
}

export function reviewReaders(base) {
  if (!existsSync(join(base,'catalog.json'))) return;
  // Issue 38 interleaves Occidental and Esperanto except for the final
  // paragraphs and signatures. Keep the source DOM and reading order intact.
  const parallel38 = `<style id="a38-parallel">
#art-6:has(> .parallel-text){container-type:inline-size}
#art-6>.parallel-text{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row dense;align-items:start;gap:.8em 1em;overflow-wrap:anywhere}
#art-6>.parallel-text>hr{display:none}
#art-6>.parallel-text>.page-marker{grid-column:1/-1;margin:0}
#art-6>.parallel-text>p{grid-column:1;margin:0!important;text-align:start;padding:0;text-indent:0}
#art-6>.parallel-text>p[lang=eo]{grid-column:2;padding-inline-start:.75em;border-inline-start:1px solid currentColor}
@container(max-width:16rem){#art-6>.parallel-text{display:block}#art-6>.parallel-text>p{margin-block-end:.8em!important}}
</style>`;
  for (const path of ['a38/index.html','../numeros/a/1927/038/index.html']) {
    const file = join(base,path);
    if (!existsSync(file)) continue;
    const source = readFileSync(file,'utf8');
    if (!source.includes('class="parallel-text"')) throw Error('Check parallel text in '+path);
    if (!source.includes('id="a38-parallel"')) writeFileSync(file,source.replace('</head>',parallel38+'</head>'));
  }
  // The facsimile and continuous reading must use exactly the same text.
  for (const [id, edition] of Object.entries(read('data/kosmoglott.json'))) {
    const file = join(base,id,'issue.json');
    const doc = read(file);
    const zoneFile = join(base,id,'zones.json');
    const index = join(base,id,'index.html');
    const { document } = parseHTML(readFileSync(join(base,'..',edition.path,'index.html'),'utf8'));
    const text = document.querySelector('.transcription');
    if (!text || text.querySelectorAll('section').length !== edition.articles.length ||
        !doc.articles.every(a => text.querySelector('#'+a.id)) || doc.pages.length !== edition.pages.length)
      throw Error('Kosmoglott: incomplete transcription for '+id);
    text.querySelectorAll('.page-marker').forEach(el => el.remove());
    text.removeAttribute('data-pagefind-body');
    text.setAttribute('data-pagefind-ignore','all');
    doc.notice = edition.notice;
    doc.articles = edition.articles.map(({id,title,authors}) =>
      ({id,section:id,title,authors,kind:id==='front'?'masthead':'section'}));
    for (const [i,page] of doc.pages.entries()) {
      if (page.label !== edition.pages[i].label || page.view !== i+1) throw Error('Scan order '+id);
      page.key = page.view;
    }
    const html = readFileSync(index,'utf8');
    const marker = '<template id="source">';
    const pos = html.indexOf(marker);
    const end = html.indexOf('</template>',pos);
    if (pos<0 || end<0) throw Error('Missing template '+id);
    writeFileSync(index,html.slice(0,pos+marker.length)+text.outerHTML+html.slice(end));
    write(file,doc);
    write(zoneFile,{...read(zoneFile),zones:edition.zones});
  }

  for (const [id, config] of Object.entries(read('data/article_groups.json'))) {
    const file = join(base,id,'issue.json');
    const doc = read(file);
    const zoneFile = join(base,id,'zones.json');
    const map = read(zoneFile);
    boundaries(base,id,doc,map);
    // Keep the original headings, markup and IDs in the source template. The
    // reader assembles the complete article and scrolls to the clicked heading.
    doc.aliases = {};
    for (const {parts,title} of config.groups) {
      const start = doc.articles.findIndex(a => a.id === parts[0]);
      if (start < 0 || !parts.every((part,i) => doc.articles[start+i]?.id === part))
        throw Error('Review changed article order in ' + id + '/' + parts[0]);
      const items = doc.articles.splice(start,parts.length);
      const authors = [...new Set(items.flatMap(item => item.authors))];
      doc.articles.splice(start,0,{...items[0],parts,title,authors});
      for (const part of parts.slice(1)) doc.aliases[part] = parts[0];
    }
    for (const zone of map.zones) {
      if (!doc.aliases[zone.article]) continue;
      zone.anchor = zone.article;
      zone.article = doc.aliases[zone.anchor];
    }
    write(file,doc);
    write(zoneFile,map);
  }
  for (const {id,tab,articles} of Object.values(read('data/facsimile_ocr.json'))) {
    if (tab!==id) continue; // Revised bound supplements are rendered below.
    const file = join(base,tab,'issue.json');
    const doc = read(file);
    const zoneFile = join(base,tab,'zones.json');
    const map = read(zoneFile);
    boundaries(base,tab,doc,map);
    const index = join(base,id,'index.html');
    let html = readFileSync(index,'utf8');
    const entries = [];
    const sections = [];
    // Two independently headed notices printed at the foot of a longer item.
    const extra = { b102:['art-6','art-colaboratores'], b107:['art-13','art-anuncie'] }[tab];
    if (extra) {
      const [previous,key]=extra;
      const {parts:[{view,top}]}=articles.find(a=>a.id===key);
      const at=map.zones.findIndex(z=>z.article===previous && z.page==='p-'+view);
      const z=map.zones[at];
      if (!z || z.points.length!==4) throw Error('Review '+tab+'/'+key);
      const [[x,y], [u], [,bottom]]=z.points;
      if (!(y<top && top<bottom)) throw Error('Outside zone '+key);
      z.points=[[x,y],[u,y],[u,top-1],[x,top-1]];
      map.zones.splice(at+1,0,{...z,article:key,points:[[x,top],[u,top],[u,bottom],[x,bottom]]});
      doc.articles.splice(doc.articles.findIndex(a=>a.id===previous)+1,0,{id:key});
    }
    for (const {id:key,title,parts} of articles) {
      const head = '<h2>'+escape(title)+'</h2>';
      const content = parts.map(({view,top,bottom,paragraphs}) => {
        const page = doc.pages[view-1];
        if (!page || !paragraphs.length || !paragraphs.every(p => p.trim()))
          throw Error('Missing transcription '+tab+'/'+key+'/'+view);
        if (tab !== id) {
          map.zones.push({article:key,page:page.id,status:'draft',
            points:[[26,top],[975,top],[975,bottom],[26,bottom]]});
        } else if (!map.zones.some(z => z.page===page.id && z.article===key)) {
          throw Error('Missing scan region '+id+'/'+key+'/'+view);
        }
        return '<div data-leaf="'+page.id+'">'+paragraphs.map(p =>
          '<p>'+escape(p).replaceAll('\n','<br>')+'</p>').join('')+'</div>';
      }).join('');
      entries.push({id:key,section:key,title,authors:[],kind:key==='front'?'masthead':'section',ocr:true});
      sections.push('<section id="'+key+'">'+head+'<p class="text-only-note">'+notice+'</p>'+content+'</section>');
    }
    if (id===tab && doc.articles.map(a=>a.id).join()!==entries.map(a=>a.id).join())
      throw Error('Changed article list '+id);
    doc.articles=entries;
    doc.notice=notice;
    delete doc.extracts;
    const start = '<template id="source">';
    const pos = html.indexOf(start);
    const end = html.indexOf('</template>',pos);
    if (pos<0 || end<0) throw Error('Missing template '+id);
    html=html.slice(0,pos+start.length)+(id===tab?'':html.slice(pos+start.length,end))+
      sections.join('\n')+html.slice(end);
    writeFileSync(index,html);
    write(file,doc);
    write(zoneFile,map);
  }
  publishSupplements(base);
  publishComparisons(base);
}
