// Compare equivalent passages in PBworks without editing the imported texts.
// Locations count headings and paragraphs (including those in lists), from 0.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';

const sections = {
  a44:163, a100:55, a113:18, a124:49, a131:53, a144:67,
  b8:18, b17:40, b30:90, b33:48, b66:91,
  a103:103, a109:46, a122:55, a127:86, b24:4, b68:33, b74:6, b93:23, b94:46, b99:83
};

const style = '<style id="reading-comparisons">'+
  '.comparison-text{container-type:inline-size}'+
  '.comparison-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5em 1em;align-items:start;overflow-wrap:anywhere;margin-block:.8em}'+
  '.comparison-row>*{min-width:0}'+
  '.comparison-row hr{display:none}'+
  '.comparison-row>*>:is(p,h3):first-child{margin-block-start:0!important}'+
  '.comparison-row p,.comparison-row h3,p.comparison-row{text-indent:0;text-align:start}'+
  '.comparison-row>div+div{border-inline-start:1px solid currentColor;padding-inline-start:.75em}'+
  '.comparison-row[data-count="3"]{grid-template-columns:repeat(3,minmax(0,1fr))}'+
  'ol.comparison-row{column-gap:2em}'+
  '.comparison-row [data-caption]::before{display:block;content:attr(data-caption);margin-bottom:1em}'+
  '.comparison-row .with-figure{display:flex;flex-direction:column}.comparison-row .with-figure figure{order:1;max-width:100%;margin-inline:0}'+
  'p.comparison-terms [hidden]{display:none!important}'+
  'p.comparison-terms[data-count="4"]{grid-template-columns:repeat(4,minmax(0,1fr))}'+
  'p.comparison-terms{width:auto;max-width:100%;margin-block:.35em!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}'+
  '@container(max-width:34rem){p.comparison-terms[data-count="4"]{grid-template-columns:repeat(2,minmax(0,1fr))}div.comparison-row[data-count="3"],ol.comparison-row[data-count="3"]{display:block}'+
  '.comparison-row[data-count="3"] [data-version]::before{display:block;content:attr(data-version);font-style:italic}}'+
  '@container(max-width:23rem){div.comparison-row{display:block}}'+
  '@container(max-width:15rem){p.comparison-terms[data-count]{display:block}.comparison-terms span{display:block}}'+
  '</style>';

function compare(section, id) {
  const doc = section.ownerDocument;
  const blocks = [...section.querySelectorAll('h2,h3,p')];
  const check = (ok, pos) => { if (!ok) throw Error('Check comparison '+id+' / '+pos); };
  const at = (i, start) => check(blocks[i]?.textContent.trim().startsWith(start), i);
  const snapshot = () => JSON.stringify([...section.querySelectorAll('h2,h3,p,[id],figure,aside')]
    .map(el=>[el.tagName,el.id,el.textContent.replace(/\s+/gu,' ').trim()]));
  const before = snapshot();
  const element = tag => doc.createElement(tag);
  const mark = (el,n) => {
    el.classList.add('comparison-row');
    el.setAttribute('data-count',n);
    return el;
  };
  // Move complete runs of siblings. Keep page markers and note anchors in situ.
  function group(start, ...sizes) {
    const first = blocks[start];
    check(first?.parentNode===section, start);
    const row = mark(element('div'),sizes.length);
    first.before(row);
    let cursor = first, i = start;
    for (const size of sizes) {
      const col = element('div');
      row.append(col);
      i += size;
      const last = blocks[i-1]?.closest('ol') || blocks[i-1];
      check(last?.parentNode===section, i-1);
      const stop = last.nextSibling;
      while (cursor!==stop) {
        const node = cursor;
        cursor = cursor.nextSibling;
        col.append(node);
      }
    }
    return row;
  }
  // Wrap existing text nodes only. Retain all punctuation and spaces for copying.
  function cells(p,pieces,n) {
    // Alternating cells and separators, including existing inline markup.
    const fragments=pieces.map((piece,i)=>{
      const span=element('span');
      if (i%2) span.setAttribute('hidden','');
      span.append(piece);
      return span;
    });
    p.replaceChildren(...fragments);
    mark(p,n).classList.add('comparison-terms');
  }
  function terms(from, to, options={}) {
    const {words,count=2,last=false}=options;
    for (let i=from;i<=to;i++) {
      const p=blocks[i], s=p.textContent;
      check(p.children.length===0,i);
      if (words || last) {
        const end=words ? s.split(' ').slice(0,words[i]||1).join(' ').length : s.lastIndexOf(' -- ');
        check(end>0 && s[end]===' ',i);
        const length=words?1:4;
        cells(p,[s.slice(0,end),s.slice(end,end+length),s.slice(end+length)],2);
      } else {
        const parts=s.split(/( -- )/u);
        check(parts.length===2*count-1,i);
        cells(p,parts,count);
      }
    }
  }
  section.classList.add('comparison-text');
  switch (id) {
    case 'a44':
      at(3,'.Volapük'); at(5,'.Esperanto'); at(7,'.Ido'); at(9,'.Occidental');
      group(3,2,2,2,2);
      break;
    case 'a100': {
      at(1,'Anglés'); at(7,'Occidental');
      const lists=section.querySelectorAll('ol');
      check(lists.length===2 && [...lists].every(ol=>ol.children.length===5),'lists');
      const row=mark(element('div'),2);
      blocks[1].before(row);
      for (const i of [0,1]) {
        const col=element('div');
        row.append(col);
        const first=blocks[i?7:1];
        const figure=first.nextElementSibling;
        col.append(first);
        if (figure.tagName==='FIGURE') { col.classList.add('with-figure'); col.append(figure); }
        col.append(lists[i]);
      }
      break;
    }
    case 'a103':
      at(51,'En Ido'); at(58,'In Occidental'); at(94,'proso');
      group(51,7,2);
      terms(60,94);
      break;
    case 'a109':
      at(27,'Ido -- Occidental'); at(31,'abstract:');
      terms(27,31,{last:true});
      break;
    case 'a122':
      for (const [first,end] of [[15,24],[28,31],[33,53]]) {
        at(first,'Esperanto -- Form international');
        terms(first,end,{count:4});
      }
      // The final right-hand equivalent disagrees with the scan. Do not
      // present it as a verified translation or silently change its wording.
      terms(25,25);
      break;
    case 'a127': {
      at(16,'Sistema international'); at(25,'Etc.');
      const head=blocks[16];
      check(head.children.length===2 && head.childNodes.length===3,16);
      cells(head,[...head.childNodes],2);
      terms(17,25);
      break;
    }
    case 'a113': {
      at(6,'Italian'); at(8,'Advertiment'); at(9,'Esperanto');
      const row=group(6,2,1,2);
      // The middle heading is visible on the scan (p. 19) only.
      row.children[1].setAttribute('data-caption','Occidental');
      break;
    }
    case 'a124':
      at(1,'Esperanto'); at(9,'Occidental');
      group(1,8,8);
      break;
    case 'a131':
      at(16,'In Esp-o'); at(32,'natur/o');
      terms(16,32);
      break;
    case 'a144':
      at(11,'Okcidentalo'); at(12,'Esperanto');
      group(11,1,1);
      for (let i=15;i<=21;i+=2) { at(i,'Okc.'); at(i+1,'Es'); group(i,1,1); }
      break;
    case 'b8': {
      at(4,'Francés'); at(5,'Anglés'); at(6,'German'); at(42,'crear cáos'); at(59,'(Remarca');
      const labels=blocks.slice(4,7).map(p=>p.textContent.trim());
      for (let i=4;i<59;) {
        const split=i===40; // Middle version continues across the turn of p. 41.
        const list=blocks[i].closest('ol');
        if (list) check(list.children.length===3 && blocks[i+2].closest('ol')===list,i);
        const row=list ? mark(list,3) : group(i,1,split?2:1,1);
        if (i!==4) [...row.children].forEach((col,n)=>col.setAttribute('data-version',labels[n]));
        i+=split?4:3;
      }
      break;
    }
    case 'b17':
      at(1,'Textu original in Esperanto'); at(39,'Por esser'); at(45,'Esperanto --');
      for (let i=2;i<40;i+=2) group(i,1,1);
      terms(45,48);
      break;
    case 'b24':
      at(12,'Mi diras'); at(17,'Estos des');
      terms(12,17);
      break;
    case 'b68': {
      // Two Irish–Occidental verse pairs per paragraph. Only the first
      // break survives in PBworks. The last Irish line has an internal dash.
      const starts=['Snigid gam','gair a rrith','ro gab gnáth','aigre ré'];
      for (const [offset,start] of starts.entries()) {
        const p=blocks[6+offset], text=p.textContent;
        const split=text.indexOf(start), first=text.indexOf(' -- '), last=text.lastIndexOf(' -- ');
        check(first>0 && split>first && last>split,6+offset);
        const br=p.querySelector('br');
        check(p.children.length===(offset?0:1) && (offset || br),6+offset);
        cells(p,[text.slice(0,first),' -- ',text.slice(first+4,split),br||'',text.slice(split,last),' -- ',text.slice(last+4)],2);
      }
      break;
    }
    case 'b74':
      at(1,'Latin -- Occidental'); at(15,'Qui habet');
      terms(1,15);
      break;
    case 'b93':
      at(8,'Matejka -- Berger'); at(24,'moi --'); at(67,'ellas --');
      terms(8,14,{count:3});
      for (const start of [24,33,42,51,60]) terms(start,start+7);
      break;
    case 'b94':
      at(6,'Monte, monte'); at(9,'Mi amore');
      terms(6,9);
      break;
    case 'b99':
      at(7,'ag-er --'); at(94,'(con-) vinc-er');
      for (let i=7;i<=94;i++) {
        if (blocks[i].textContent.includes(' -- ')) terms(i,i);
        else check(blocks[i].textContent.startsWith('('),i); // Prefixes on separate lines
      }
      break;
    case 'b30':
      at(1,'Esperanto:'); at(19,'bijuteri');
      terms(1,19,{words:{2:2,6:3,7:2,11:2,15:2}});
      break;
    case 'b33':
      at(3,'Esperanto'); at(30,'prajmo');
      terms(3,30,{words:{4:2}});
      break;
    case 'b66':
      at(5,'Occidental'); at(7,'Valdesi actual');
      group(5,2,2);
      break;
  }
  check(snapshot()===before,'text or anchor changed');
}

export function publishComparisons(base) {
  const catalogue=JSON.parse(readFileSync('data/catalogue.json','utf8'));
  for (const [id,number] of Object.entries(sections)) {
    const path=catalogue.find(x=>x.id===id).path;
    for (const dir of [join(base,id),join(base,'..',path)]) {
      const file=join(dir,'index.html');
      const html=readFileSync(file,'utf8');
      if (html.includes('id="reading-comparisons"')) continue;
      const key='id="art-'+number+'"';
      const index=html.indexOf(key);
      const start=html.lastIndexOf('<section',index), end=html.indexOf('</section>',index)+10;
      if (start<0 || index<0 || index!==html.lastIndexOf(key) || end<=index || !html.includes('</head>'))
        throw Error('Missing comparison in '+file);
      const section=parseHTML(html.slice(start,end)).document.documentElement;
      if (section.id!=='art-'+number) throw Error('Section changed in '+file);
      compare(section,id);
      const result=html.slice(0,start)+section.outerHTML+html.slice(end);
      writeFileSync(file,result.replace('</head>',style+'</head>'));
    }
  }
}
