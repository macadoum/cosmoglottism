import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const version = '9.39.0';
const digest = 'dfce8feb8301e22e4a4d5b5f5614ff77fdd8bfe99655f954ef86d1fa93423f25';
export const phar = fileURLToPath(new URL('../cecil.phar', import.meta.url));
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
