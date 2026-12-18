import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const base = resolve('pilot/.local');
const put = (source, dest = source) => cpSync(source, resolve(base, dest), { recursive: true });
const read = file => readFileSync(file, 'utf8');
const run = (binary, args, cwd) => {
  const r = spawnSync(binary, args, { stdio: 'inherit', cwd });
  if (r.error) throw r.error;
  if (r.status) process.exit(r.status);
};
const plan = JSON.parse(read('pilot/publications.json'));
const catalog = JSON.parse(read('CATALOGUE.json'));
mkdirSync(resolve(base, 'pages/lectura'), { recursive: true });
put('pilot/cecil.yml','cecil.yml');
put('themes/cosmoglotta-facsimile');
put('static/fonts');
for (const uid of Object.keys(plan)) {
  const issue = catalog.find(n => n.id === uid);
  put('static/illustrationes/' + uid);
  if (issue.series === "B") put("static/facsimiles/" + uid);
  let md = read('pages' + issue.path.slice(0,-1) + '.md');
  const first = '<section markdown="1" class="review-article"';
  // Split the Prague insert from the resumption of the Swiss chronicle.
  if (uid === 'b2') {
    const marker = '<div class="page-marker" id="p-23"';
    md = md.replace(marker, '</section>\n\n'+first+' id="art-198-rest">\n\n'+marker);
  }
  // The transcription places the continuation of «Progreso» inside APIS.
  if (uid === 'b19') {
    const start = md.indexOf('<div class="page-marker" id="p-59"');
    const end = md.indexOf('<p>NB: APIS',start);
    const insert = md.indexOf('</section>',md.indexOf('id="art-72"'));
    if (!(insert>0 && start>insert && end>start)) throw Error('Review B19');
    md = md.slice(0,insert)+md.slice(start,end)+md.slice(insert,start)+md.slice(end);
  }
  const heading = '<section markdown="1" id="front">\n\n<h2>Cosmoglotta · Nr ' + issue.number
    + '</h2>\n\n<img src="' + issue.cover.web + '" alt="' + issue.cover.alt + '">\n\n';
  let withHeading = md.replace('layout: "issue"', 'layout: "reader"\nseries_code: "'+issue.series+'"\nperiod: "'+issue.period+'"\nnumber: '+issue.number)
    .replace(/<figure [^>]*id="bandeau-suplement"[^>]*>.*?<\/figure>/s,'');
  if (md.indexOf('<div class="page-marker"') < md.indexOf(first))
    withHeading = withHeading.replace('<div class="page-marker"',heading+'<div class="page-marker"')
      .replace(first, '</section>\n\n' + first);
  writeFileSync(resolve(base,'pages/lectura/'+uid+'.md'), withHeading);
  if (uid === 'a38') writeFileSync(resolve(base,'pages/index.md'),withHeading);
}
run(process.env.PYTHON_BIN || 'python', ['pilot/import.py'], process.cwd());
put('pilot/.local/static/lectura/catalog.json','data/readers.json');
writeFileSync(resolve(base,'pages/lectura/index.md'),'---\ntitle: "Facsimiles"\nlayout: "shelf"\n---\n');
run(process.env.PHP_BIN || 'php', [resolve('cecil.phar'), 'build','--no-interaction','--no-ansi'], base);
for (const file of ['reader.css','reader.js','viewport.js','sheet.js'])
  put('themes/cosmoglotta-facsimile/static/'+file,'_site/lectura/'+file);
if (process.argv.includes('--serve'))
  run(process.execPath, [resolve('scripts/serve.mjs'), '8338'], base);
