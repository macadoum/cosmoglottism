import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const version = '9.38.0';
const digest = '6d05e10768acbdc50e01a75147b24d18e3dc2e8b5df174501f0836bf3ee2863b';
const phar = 'cecil.phar';
const valid = bytes => createHash('sha256').update(bytes).digest('hex') === digest;
if (!existsSync(phar) || !valid(readFileSync(phar))) {
  const url = `https://github.com/Cecilapp/Cecil/releases/download/${version}/cecil.phar`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Cecil ${version}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!valid(bytes)) throw new Error('Empreinte SHA-256 de Cecil incorrecte');
  const temporary = `${phar}.${process.pid}.tmp`;
  writeFileSync(temporary, bytes, { flag: 'wx' });
  renameSync(temporary, phar);
}

function run(tool, args) {
  const result = spawnSync(tool, args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const netlifyUrl = process.env.CONTEXT === 'production' ? process.env.URL : process.env.DEPLOY_PRIME_URL;
const options = netlifyUrl ? [`--baseurl=${netlifyUrl}`] : [];
run(process.env.PHP_BIN || 'php', [phar, 'build', '--no-interaction', '--no-ansi', ...options]);
copyFileSync('_site/404/index.html', '_site/404.html');
const pagefind = fileURLToPath(new URL('../node_modules/pagefind/lib/runner/bin.cjs', import.meta.url));
run(process.execPath, [pagefind, '--site', '_site']);
