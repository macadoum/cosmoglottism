import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { reviewReaders } from './review-readers.mjs';
import { publishRevisions } from './relectures.mjs';
import { publishBulletins } from './helvetia.mjs';
import { withPublicationPages } from './publication.mjs';
import { publishDiscovery } from './seo.mjs';
import { phar } from './cecil.mjs';

function run(tool, args) {
  const result = spawnSync(tool, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(tool + ' exited with status ' + result.status);
}

const netlifyUrl = process.env.CONTEXT === 'production' ? process.env.URL : process.env.DEPLOY_PRIME_URL;
const options = netlifyUrl ? [`--baseurl=${netlifyUrl}`] : [];
// The catalogue illustrations are often mastheads. Use the actual opening
// leaf selected by each reader, including annual volumes and supplements.
// The isolated publisher stages only text. Validate media against Netlify's
// inventory instead of creating dummy files or touching the scans.
const incremental = process.env.COSMO_INCREMENTAL === '1';
const media = incremental ? new Set(JSON.parse(readFileSync('media.json'))) : null;
const archiveViews = {};
if (existsSync('data/readers.json')) {
  for (const {id,series} of JSON.parse(readFileSync('data/readers.json','utf8'))) {
    if (!['A','B'].includes(series)) continue;
    const {pages} = JSON.parse(readFileSync('static/lectura/'+id+'/issue.json','utf8'));
    const cover = pages[0].preview || pages[0].scan;
    if (media ? !media.has(cover) : !existsSync('static'+cover)) throw Error('Missing cover for '+id);
    archiveViews[id] = {cover, total:pages.length};
  }
}
writeFileSync('data/archive_views.json', JSON.stringify(archiveViews));

// Share the controls with the independent facsimile theme.
copyFileSync('themes/cosmoglotta-facsimile/layouts/viewer.html.twig','layouts/helvetia-controls.html.twig');
withPublicationPages(config => run(process.env.PHP_BIN || 'php',
  [phar, 'build', config, '--no-interaction', '--no-ansi', ...options]));
reviewReaders('_site/lectura');
publishBulletins(media);
publishRevisions('_site');
publishDiscovery('_site');
copyFileSync('_site/404/index.html', '_site/404.html');
if (!incremental) {
  const pagefind = fileURLToPath(new URL('../node_modules/pagefind/lib/runner/bin.cjs', import.meta.url));
  run(process.execPath, [pagefind, '--site', '_site']);
  run(process.execPath, ['scripts/search-index.mjs']);
}
