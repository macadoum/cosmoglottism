// Publish the independently built readers alongside the existing Cecil catalogue.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const src = fileURLToPath(new URL('./.local/_site/lectura/', import.meta.url));
const root = process.argv[2];
if (!root || !existsSync(resolve(root,'static/facsimiles/a38.pdf')))
  throw new Error('Pass the root of a clean Cosmoglotta archive export');
const dest = resolve(root,'static/lectura');
if (existsSync(dest)) throw new Error('Destination exists: ' + dest);
const read = file => readFileSync(resolve(src,file),'utf8');
const catalog = JSON.parse(read('catalog.json'));
cpSync(src,dest,{recursive:true,filter:path=>!path.endsWith('.xml')});
for (const item of catalog) {
  const issue = JSON.parse(read(item.id+'/issue.json'));
  for (const p of issue.pages) for (const asset of [p.scan,p.preview])
    if (!existsSync(resolve(dest,asset.slice('/lectura/'.length)))) throw new Error(asset);
  if (!item.parent) {
    const file = item.id+'/index.html';
    const html = read(file).replace('data-pagefind-body','data-pagefind-ignore="all"');
    writeFileSync(resolve(dest,file),html);
  }
}
writeFileSync(resolve(root,'data/readers.json'),JSON.stringify(catalog));
