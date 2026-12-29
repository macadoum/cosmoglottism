// Editorial additions to the bound issues. The facsimile export and the
// PBworks pages are independent inputs; keep their original links and figures.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';

const read = f => JSON.parse(readFileSync(f, 'utf8'));
const write = (f, obj) => writeFileSync(f, JSON.stringify(obj));
const plain = el => el.textContent.trim().replace(/\s+/gu,' ');
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\n','<br>');
const grid = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr));align-items:start;gap:.45em 1em;overflow-wrap:anywhere';
const pair = (a,b) => '<div class="supplement-columns" style="'+grid+'"><div>'+a+'</div><div>'+b+'</div></div>';
const attrs = v => ' data-supplement data-view="'+v+'" data-leaf="p-'+v+'"';
const node = code => parseHTML('<html><body>'+code+'</body></html>').document.body.firstElementChild;
const requireNode = (root,key) => {
  const part = root.querySelector('#'+key);
  if (!part) throw Error('Missing supplement section '+key);
  return part;
};

function render({id,title,blocks,zones}, lang='ie') {
  function block({text,view,kind,split,right,other}) {
    const where = attrs(view);
    if (kind==='pair') {
      const col=(s,v)=>'<p'+attrs(v)+' style="text-indent:0;text-align:start;margin:0">'+esc(s)+'</p>';
      return pair(col(text,view),col(right,other||view));
    }
    if (kind==='heading') return '<h3'+where+'>'+esc(text)+'</h3>';
    const style={
      signature:'text-align:end;font-style:italic', author:'text-align:center;font-style:italic',
      verse:'text-align:start;margin:1em auto;width:fit-content;max-width:100%;text-indent:0',
      note:'border-top:1px solid currentColor;padding-top:.7em;font-size:.9em;text-indent:0'
    }[kind];
    const role=kind==='note'?' class="footnote" role="doc-footnote"':'';
    const segment=(s,v)=>'<span data-scan-segment'+attrs(v)+'>'+esc(s)+'</span>';
    const value=split ? segment(text.slice(0,split),view)+segment(text.slice(split),view+1) : esc(text);
    return '<p'+role+where+(style?' style="'+style+'"':'')+'>'+value+'</p>';
  }
  const old = id.startsWith('art-s') && !id.startsWith('art-sup-') ? '<span id="ocr-'+id+'"></span>' : '';
  return node('<section class="review-article" lang="'+lang+'" id="'+id+'" aria-labelledby="'+id+'-title">'+old+
    '<h2 id="'+id+'-title"'+attrs(zones[0][0])+'>'+esc(title)+'</h2>'+blocks.map(block).join('')+'</section>');
}

// Divide at the printed headings without discarding existing inline markup,
// lists, illustrations, signatures or page markers.
function partition(root, edition, reader) {
  const sections=new Map();
  for (const id of new Set(edition.articles.map(a => a.source))) {
    const original=requireNode(root,id);
    const blocks=[...original.querySelectorAll('p,h2,h3,h4,li,pre')];
    const entries=edition.articles.filter(a => a.source===id);
    sections.set(id,original);
    for (const a of entries.slice(1).reverse()) {
      const first=blocks[a.start];
      if (!first || !plain(first).startsWith(a.incipit) || first.parentElement!==original)
        throw Error('Changed supplement heading '+a.id+' / '+plain(first||original).slice(0,40));
      const part=node('<section class="review-article" id="'+a.id+'" aria-labelledby="'+a.id+'-title"></section>');
      let cursor=first;
      if (cursor.previousElementSibling?.classList.contains('page-marker')) cursor=cursor.previousElementSibling;
      while (cursor) {
        const next=cursor.nextSibling;
        part.append(cursor);
        cursor=next;
      }
      const h=node('<h2 id="'+a.id+'-title"></h2>');
      if (/^H\d$/.test(first.tagName) || plain(first).replace(/:$/,'')===a.title) {
        h.innerHTML=first.innerHTML;
        first.replaceWith(h);
      } else {
        h.textContent=a.title;
        first.before(h);
      }
      original.after(part);
      sections.set(a.id,part);
    }
  }
  if (!edition.columns) return;
  const [header,...items]=edition.articles;
  const columns=node(pair('',''));
  sections.get(header.id).after(columns);
  for (const a of items) {
    const part=sections.get(a.id);
    // In the continuous B2 edition the next regular page begins in the
    // last PBworks section. Keep it outside the two printed columns.
    const next=part.querySelector('#p-23');
    if (!reader && next) {
      const tail=node('<section class="review-article" id="praha-return"></section>');
      let child=next;
      while (child) { const sibling=child.nextSibling; tail.append(child); child=sibling; }
      columns.after(tail);
    }
    columns.children[a.column-1].append(part);
  }
}

// Numbered predecessors in Kosmoglott, whose texts already exist in PBworks.
function early(root, tab, edition, reader) {
  const section=id=>requireNode(root,'art-'+id);
  function juxtapose(paragraphs,first,middle,end) {
    if (!paragraphs[end-1]) throw Error('Incomplete columns '+tab);
    const cols=node(pair('',''));
    paragraphs[first].before(cols);
    for (let i=first;i<end;i++) cols.children[Number(i>=middle)].append(paragraphs[i]);
  }
  if (tab==='a33') {
    section(101).querySelector('h2').textContent='Ex «Doloras» de Ramón de Campoamor';
    const ps=section(101).querySelectorAll('p');
    ps[1].textContent='Illa fe rider e il ha plorat.';
    ps[3].textContent='Que illa plorat, e il ha ridet.';
  }
  if (tab==='a34') {
    const parent=section(reader?48:50);
    const song=[...parent.querySelectorAll('p')].slice(-10);
    if (!plain(song[0]).startsWith('Vernal Cant')) throw Error('Locate Vernal Cant');
    song.forEach(p=>p.remove());
    parent.after(render(edition.song));
  }
  if (tab==='a35') {
    const note=section(110).querySelector('p:last-of-type');
    if (!plain(note).startsWith('(*)')) throw Error('Urgentie');
    note.classList.add('footnote');
    for (const [id,indices] of Object.entries(edition.pairs))
      juxtapose(requireNode(root,id).querySelectorAll('h2,p'),...indices);
  }
  if (tab==='a36') {
    const story=section(reader?8:10);
    const note=[...story.querySelectorAll('p')].find(p=>plain(p).includes('Un del max bon vivent'));
    if (!note) throw Error('Söderberg');
    note.classList.add('footnote');
    note.textContent='*) Un del max bon vivent Svedi stylistes.';
    story.append(note);
    const end=section(34).querySelector('p:last-of-type');
    if (!plain(end).startsWith('Rem. de Red.')) throw Error('Topelius');
    end.classList.add('footnote');
    end.prepend('*) ');
  }
  if (tab==='a37') {
    const ps=section(96).querySelectorAll('p');
    for (const [i,text] of edition.verses.entries()) {
      if (plain(ps[i+1])!==text.replaceAll('\n',' ')) throw Error('Rubaiyat '+i);
      ps[i+1].innerHTML=esc(text);
      ps[i+1].setAttribute('style','text-indent:0;text-align:start');
    }
    juxtapose(ps,1,5,9);
  }
}

function update(root, tab, edition, reader) {
  const {articles,before,lang}=edition;
  if (!articles) return early(root,tab,edition,reader);
  if (articles[0].source) return partition(root,edition,reader);
  for (const article of articles) {
    const part=render(article,lang);
    if (before) requireNode(root,before).before(part);
    else root.append(part);
  }
}

function indexTab(base,tab,edition) {
  const issue=join(base,tab,'issue.json');
  const zoneFile=join(base,tab,'zones.json');
  const doc=read(issue);
  const map=read(zoneFile);
  if (tab==='a34') {
    map.zones.find(z=>z.article==='art-48').points=[[37,322],[965,322],[965,685],[37,685]];
    doc.articles.find(a=>a.id==='art-48').title='Proverbies · E. K. Pigal';
  }
  const articles=edition.song?[edition.song]:edition.articles;
  if (tab==='a33') {
    doc.articles.find(a=>a.id==='art-101').title='Ex «Doloras» de Ramón de Campoamor';
    write(issue,doc);
  }
  if (!articles) return;
  const entries=articles.map(({id,title})=>({id,title,section:id,authors:[],kind:'section'}));
  if (tab!==edition.parent) {
    if (!doc.articles.every(a=>entries.some(e=>e.id===a.id))) throw Error('Lost article in '+tab);
    doc.articles=entries;
    map.zones=[];
    delete doc.extracts;
    delete doc.notice;
  } else {
    const pos=edition.before?doc.articles.findIndex(a=>a.id===edition.before):doc.articles.length;
    if (pos<0) throw Error('Missing insert '+tab);
    doc.articles.splice(pos,0,...entries);
  }
  for (const {id,zones} of articles) {
    for (const [view,y,b,l=25,r=975] of zones) {
      const page=doc.pages[view-1];
      if (!page || !(0<=y && y<b && b<=1000 && l<r)) throw Error('Scan region '+id+'/'+view);
      map.zones.push({page:page.id,article:id,points:[[l,y],[r,y],[r,b],[l,b]],status:'draft'});
    }
  }
  write(issue,doc);
  write(zoneFile,map);
}

export function publishSupplements(base) {
  const data=read('data/supplements.json');
  for (const parent of new Set(Object.values(data).map(e=>e.parent))) {
    const group=Object.entries(data).filter(([,e])=>e.parent===parent);
    const index=join(base,parent,'index.html');
    const page=join(base,'..',group[0][1].path,'index.html');
    const viewer=readFileSync(index,'utf8');
    const template=viewer.match(/<template id="source">([^]*?)<\/template>/);
    if (!template) throw Error('Missing reader '+parent);
    const fragment=node('<div>'+template[1]+'</div>');
    let html=readFileSync(page,'utf8');
    const continuous=html.match(/<div class="transcription"[^>]*>[^]*?<\/section>\s*<\/div>(?=\s*<\/div>\s*<details class="references")/);
    const toc=html.match(/<details class="contents"[^]*?<\/details>/);
    if (!continuous || !toc) throw Error('Missing continuous text '+parent);
    const text=node(continuous[0]);
    const contents=node(toc[0]);
    for (const [tab,edition] of group) {
      if (edition.notice) {
        const path=join(base,parent,'issue.json');
        const meta=read(path);
        if (meta.notice) html=html.replace(esc(meta.notice),()=>esc(edition.notice));
        meta.notice=edition.notice;
        write(path,meta);
      }
      update(fragment,tab,edition,true);
      update(text,tab,edition,false);
      indexTab(base,tab,edition);
      if (tab==='a33') contents.querySelector('a[href="#art-101"]').textContent='Ex «Doloras» de Ramón de Campoamor';
      const entries=edition.song?[edition.song]:edition.articles||[];
      const ordered=edition.before?entries:[...entries].reverse();
      for (const {id,title,source} of ordered) {
        if (source===id) continue;
        const li=node('<li><a href="#'+id+'">'+esc(title)+'</a></li>');
        const after=source || (edition.song?'art-50':null);
        const selector=after?'a[href="#'+after+'"]':null;
        if (after && contents.querySelector(selector)) contents.querySelector(selector).closest('li').after(li);
        else if (edition.before) {
          const pivot=contents.querySelector('a[href="#'+edition.before+'"]')?.closest('li');
          if (pivot) pivot.before(li); else contents.querySelector('ol').append(li);
        } else if (entries.length) {
          const next=entries[entries.findIndex(e=>e.id===id)+1];
          const target=next && contents.querySelector('a[href="#'+next.id+'"]')?.closest('li');
          if (target) target.before(li); else contents.querySelector('ol').append(li);
        }
      }
    }
    html=html.replace(continuous[0],()=>text.outerHTML).replace(toc[0],()=>contents.outerHTML);
    writeFileSync(page,html);
    writeFileSync(index,viewer.replace(template[0],()=>'<template id="source">'+fragment.innerHTML+'</template>'));
  }
}
