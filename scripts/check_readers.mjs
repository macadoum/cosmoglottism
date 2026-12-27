import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { parseHTML } from 'linkedom';

const read = path => JSON.parse(readFileSync(path));
const root = '_site/lectura/';
const json = (id,name) => read(root+id+'/'+name+'.json');
const reviews = read('data/article_groups.json');
const ocr = read('data/facsimile_ocr.json');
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
    if (ocr[id]?.tab!==tab) continue;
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
