import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseHTML } from 'linkedom';

const read = path => JSON.parse(readFileSync(path));
const root = '_site/lectura/';
const json = (id,name) => read(root+id+'/'+name+'.json');
const reviews = read('data/article_groups.json');
const ocr = read('data/facsimile_ocr.json');
const revisions = read('data/relectures.json');
const supplements = read('data/supplements.json');
let documents=0, groups=0, parts=0, articles=0, views=0;
for (const {id,parent} of read(root+'catalog.json')) {
  if (parent) continue;
  const source = parseHTML(readFileSync(root+id+'/index.html','utf8')).document.querySelector('#source').content;
  for (const tab of json(id,'tabs')) {
    const doc = json(tab,'issue');
    const zones = json(tab,'zones').zones;
    const ids = new Set(doc.articles.map(a => a.id));
    assert(ids.size && ids.size === doc.articles.length && !doc.extracts,tab);
    documents++;
    for (const z of zones) {
      assert(ids.has(z.article),tab+'/'+z.article);
      if (z.anchor) assert.equal(doc.aliases[z.anchor],z.article);
    }
    for (const entry of doc.articles) {
      for (const key of entry.parts || [entry.section])
        assert(source.querySelector('#'+key),tab+'/'+key);
      if (entry.parts) {
        groups++;
        parts+=entry.parts.length-1;
        for (const key of entry.parts.slice(1)) assert.equal(doc.aliases[key],entry.id);
      }
    }
    const edition=supplements[tab];
    if (edition) {
      const routes=json(id,'reading').text;
      for (const a of edition.articles || [edition.song].filter(Boolean)) {
        assert(ids.has(a.id),tab+'/'+a.id);
        for (const [view] of a.zones) {
          const page='p-'+view;
          assert(zones.some(z=>z.page===page && z.article===a.id));
          assert(routes.some(([,r])=>r.endsWith(a.id+'/'+page)),tab+'/'+a.id+'/'+page);
        }
        const el=source.querySelector('#'+a.id);
        for (const b of a.blocks || []) {
          assert(el.textContent.includes(b.text.replaceAll('\n','')),tab+'/'+a.id);
          if (b.right) assert(el.textContent.includes(b.right.replaceAll('\n','')));
          if (b.kind==='note') assert(el.lastElementChild.classList.contains('footnote'));
        }
      }
      if (ocr[id]?.tab===tab) {
        for (const old of ocr[id].articles) assert(ids.has(old.id));
        assert(doc.pages.every(p=>zones.some(z=>z.page===p.id)));
        articles+=ocr[id].articles.length;
        views+=doc.pages.length;
      }
      continue;
    }
    if (ocr[id]?.tab!==tab) continue;
    if (revisions[id]) {
      const reading = json(id,'reading');
      assert(!reading.ocr.length && reading.text.length && doc.revised);
      const seen = new Set();
      for (const old of ocr[id].articles) {
        const key = doc.aliases[old.id] ?? old.id;
        assert(ids.has(key));
        for (const {view} of old.parts) {
          const page = 'p-'+view;
          assert(source.querySelector('#'+key+' [data-leaf="'+page+'"]'),id+'/'+key+'/'+page);
          assert(zones.some(z=>z.page===page && z.article===key));
          assert(reading.text.some(([,target])=>target===key+'/'+page));
          seen.add(view);
        }
        articles++;
      }
      assert.equal(seen.size,doc.pages.length-(id==='b105'?1:0));
      views+=seen.size;
      continue;
    }
    const routes=json(id,'reading').ocr;
    const seen=new Set();
    for (const {id:key,parts} of ocr[id].articles) {
      for (const {view,paragraphs} of parts) {
        const page='p-'+view;
        const el=source.querySelector('#'+key+' [data-leaf="'+page+'"]');
        assert(el && paragraphs.length && el.textContent.trim(),tab+'/'+key);
        assert.equal(el.textContent,paragraphs.join('').replaceAll('\n',''));
        assert(zones.some(z=>z.page===page && z.article===key));
        assert(routes.some(([,target])=>target.endsWith(key+'/'+page)),tab+'/'+key+'/'+page);
        seen.add(view);
      }
      articles++;
    }
    assert.equal(seen.size,doc.pages.length-(id==='b105'?1:0));
    views+=seen.size;
  }
}
assert.equal(documents,265);
assert.equal(groups,Object.values(reviews).flatMap(d=>d.groups).length);
assert.equal(articles,203);
assert.equal(views,157);
console.log({documents,groups,parts,articles,views});
