import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { publishBulletins } from './helvetia.mjs';
import { phar } from './cecil.mjs';

function run(tool, args) {
  const result = spawnSync(tool, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const netlifyUrl = process.env.CONTEXT === 'production' ? process.env.URL : process.env.DEPLOY_PRIME_URL;
const options = netlifyUrl ? [`--baseurl=${netlifyUrl}`] : [];
// Share the controls with the independent facsimile theme.
copyFileSync('themes/cosmoglotta-facsimile/layouts/viewer.html.twig','layouts/helvetia-controls.html.twig');
run(process.env.PHP_BIN || 'php', [phar, 'build', '--no-interaction', '--no-ansi', ...options]);
publishBulletins();
copyFileSync('_site/404/index.html', '_site/404.html');
const pagefind = fileURLToPath(new URL('../node_modules/pagefind/lib/runner/bin.cjs', import.meta.url));
run(process.execPath, [pagefind, '--site', '_site']);
run(process.execPath, ['scripts/search-index.mjs']);
