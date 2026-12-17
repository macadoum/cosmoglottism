// Add the reader to an isolated archive checkout before building the classic site.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('./.local/_site/', import.meta.url));
const root = process.argv[2];
if (!root || !existsSync(resolve(root,'static/facsimiles/a38.pdf')))
  throw new Error('Pass the root of a clean Cosmoglotta archive export');
const dest = resolve(root,'static/lectura/a38');
if (existsSync(dest)) throw new Error('Destination exists: ' + dest);
const read = file => readFileSync(resolve(src,file),'utf8');
const issue = JSON.parse(read('issue.json'));
if (issue.id !== 'a38' || issue.pages.length !== 24) throw new Error('Unexpected issue');
mkdirSync(dest, {recursive:true});
for (const name of ['issue.json','zones.json','navigation.json','reader.css','reader.js','sheet.js','viewport.js',...issue.pages.map(p=>p.scan)])
  cpSync(resolve(src,name),resolve(dest,name));
const html = read('index.html')
  .replace('href="/reader.css"', 'href="./reader.css"')
  .replace('src="/reader.js"', 'src="./reader.js"')
  .replace('data-pagefind-body', 'data-pagefind-ignore="all"')
  .replace('<html lang="ie">','<html lang="ie" data-pagefind-ignore="all">');
writeFileSync(resolve(dest,'index.html'),html);
