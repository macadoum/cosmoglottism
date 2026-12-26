import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';

const root = resolve('_site');
const port = Number(process.argv[2] || 8314);
const type = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.pf_index': 'application/octet-stream',
  '.mp3': 'audio/mpeg', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.gif':'image/gif',
  '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2',
  '.pdf': 'application/pdf', '.wasm': 'application/wasm', '.xml': 'text/xml',
};

async function fileFor(request) {
  const uri = new URL(request.url, 'http://127.0.0.1');
  let file = resolve(root, '.' + decodeURIComponent(uri.pathname));
  const short = relative(root, file);
  if (short === '..' || short.startsWith('..' + sep) || resolve(root, short) !== file) return null;
  const info = await stat(file).catch(() => null);
  if (info?.isDirectory()) file = join(file, 'index.html');
  return await stat(file).then(item => item.isFile() ? file : null, () => null);
}

await stat(join(root, 'index.html'));
createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const file = await fileFor(request).catch(() => null);
  const source = file || join(root, '404.html');
  const metadata = await stat(source).catch(() => null);
  if (!metadata?.isFile()) {
    response.writeHead(404).end('Págine ínconosset');
    return;
  }
  if (file && extname(file) === '.mp3') {
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '');
    const start = range ? Number(range[1]) : 0;
    const end = Math.min(metadata.size - 1, range?.[2] ? Number(range[2]) : metadata.size - 1);
    if (start > end) {
      response.writeHead(416, {'Content-Range':'bytes */'+metadata.size}).end();
      return;
    }
    response.writeHead(range ? 206 : 200, {
      'Content-Type': 'audio/mpeg', 'Accept-Ranges':'bytes','Content-Length':end-start+1,
      ...(range ? {'Content-Range':'bytes '+start+'-'+end+'/'+metadata.size} : {})
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(source,{start,end}).on('error', () => response.destroy()).pipe(response);
    return;
  }
  response.writeHead(file ? 200 : 404, {
    'Content-Type': type[extname(source)] || 'application/octet-stream',
    'Content-Length': metadata.size,
    'X-Content-Type-Options': 'nosniff'
  });
  if (request.method === 'HEAD') response.end();
  else createReadStream(source).on('error', () => response.destroy()).pipe(response);
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
