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
const issue = JSON.parse(read('CATALOGUE.json')).find(n => n.id === 'a38');
mkdirSync(resolve(base, 'pages'), { recursive: true });
put('pilot/cecil.yml','cecil.yml');
put('themes/cosmoglotta-facsimile');
put('static/illustrationes/' + issue.id);
put('static/fonts');
const md = read('pages' + issue.path.slice(0,-1) + '.md');
const first = '<section markdown="1" class="review-article"';
const withHeading = md.replace('layout: "issue"', 'layout: "reader"')
  .replace('<div class="page-marker" id="p-1"', '<section markdown="1" id="front">\n\n<h2>Cosmoglotta · Nr 38</h2>\n\n<img src="' + issue.cover.web + '" alt="' + issue.cover.alt + '">\n\n<div class="page-marker" id="p-1"')
  .replace(first, '</section>\n\n' + first);
writeFileSync(resolve(base,'pages/index.md'), withHeading);
run(process.env.PYTHON_BIN || 'python', ['pilot/import.py'], process.cwd());
run(process.env.PHP_BIN || 'php', [resolve('cecil.phar'), 'build','--no-interaction','--no-ansi'], base);
if (process.argv.includes('--serve'))
  run(process.execPath, [resolve('scripts/serve.mjs'), '8338'], base);
