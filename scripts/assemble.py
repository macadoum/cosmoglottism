"""Assemblage texte isolé. Ne jamais servir ce répertoire directement."""
from functools import cache
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tarfile
import time

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.cache' / 'publication'
BUNDLE = Path(os.environ.get('COSMO_BUNDLE', Path.home() / 'Documents/ChatGPT/interlingue/netlify-bundle'))
ORIGIN = 'https://cosmoglottism.netlify.app'
BASE = 'bc0106ad3701c568e6c97669fdc638f873960f45'
DEPLOY = '6b30c3e61001f9225cd13a68'
STAMP = 1798357923  # Date Git de l'archive initiale, identique pour les pages non datées.
READER_SHA = '2a3fffc49936e18de21b3d1a5904a80ca40190e3309e9a44d96f7e6bbad298ef'
THEME = 'themes/cosmoglotta-facsimile/static/'
BUILD = ('scripts/build.mjs', 'scripts/helvetia.mjs', 'layouts/thumbnails.html.twig', 'scripts/search-index.mjs')
MARK = 'Cosmopublicationprova'
CHAPTER = '/salute-jonathan/capitul-2/index.html'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


@cache
def bootstrap():
    return git('log','--diff-filter=A','--format=%H','--','scripts/assemble.py').decode().splitlines()[-1]


def read(path):
    return json.loads(path.read_bytes())


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, sort_keys=True, separators=(',', ':')), encoding='utf8')
    # On Windows, a concurrent reader can briefly block atomic replacement.
    # Retry only the local rename, never the request to create a deploy.
    for attempt in range(7):
        try:
            tmp.replace(path)
            break
        except PermissionError:
            if os.name != 'nt' or attempt == 6:
                raise
            time.sleep(.05 * 2 ** attempt)


def sha(data):
    return hashlib.sha1(data).hexdigest()


def variants(files, html):
    # Même convention que pack_thumbnails.py. Les couvertures parfois plus
    # petites que le dernier palier conservent leur largeur intrinsèque.
    catalog = {}
    for page in ('', 'biblioteca/', 'helvetia/', 'cosmoglotta-1951/', 'cosmoglotta-modern/',
                 'cosmoglotta-comunite/', 'ie-munde/'):
        body = html('/' + page + 'index.html')
        rows = re.findall(r'<img\s+src="([^"]+)"\s+srcset="([^"]+)"', body)
        require(rows, 'Aucune vignette sur /' + page)
        for src, pairs in rows:
            key = {'112w': '112-192-384', '96w': '96-192', '288w': '288-576', '360w': '360-720'}
            catalog.setdefault(src, {})[key[pairs.split(',')[0].split()[1]]] = pairs
    for path in sorted(files):
        match = re.fullmatch(r'/thumbnails/256x(/jonathan/dessins/.+)\.[a-f0-9]{32}\.webp', path)
        if match:
            src = match[1] + '.webp'
            require(src not in catalog, 'Vignette ambiguë ' + src)
            catalog[src] = {'256-512-768': ', '.join(
                path.replace('/256x/', f'/{w}x/') + f' {w}w' for w in (256, 512, 768))}
    for src, sizes in catalog.items():
        require(src.lower() in files, src)
        for pairs in sizes.values():
            for pair in pairs.split(','):
                url, width = pair.split()
                require(url.lower() in files and re.fullmatch(r'\d+w', width), 'Variante absente ' + pair)
    return catalog


def extract(stage, ref, files, catalog, test):
    # Git archive ne parcourt que les sources légères, même dans un worktree sparse.
    paths = ['pages', 'data', 'layouts', 'themes', 'scripts', 'cecil.yml', 'package.json',
             'package-lock.json', 'static/js', 'static/css', 'static/pagines', 'static/libres/Zalosti.txt']
    with subprocess.Popen(['git', 'archive', ref, '--', *paths], cwd=ROOT, stdout=subprocess.PIPE) as proc:
        with tarfile.open(fileobj=proc.stdout, mode='r|') as archive:
            for item in archive:
                if item.isfile():
                    if not item.name.startswith('scripts/'):
                        require(item.name.endswith(('.md','.json','.twig','.js','.mjs','.yml','.txt','.css')), item.name)
                    item.mtime = STAMP
                    archive.extract(item, stage, filter='data')
        # tarfile stops at the first end marker. Drain the remaining padding
        # before wait() so git cannot block writing to a small Windows pipe.
        proc.stdout.read()
        require(proc.wait() == 0, 'Extraction Git impossible')
    if ref == BASE:
        for path in BUILD:
            (stage / path).write_bytes(git('show', bootstrap()+':'+path))
    bundle = BUNDLE / 'readers.tar.gz'
    require(hashlib.sha256(bundle.read_bytes()).hexdigest() == READER_SHA, 'Archive lecteurs différente')
    with tarfile.open(bundle) as archive:
        for item in archive:
            if item.isfile():
                require(item.name == 'readers.json' or re.fullmatch(r'lectura/[-a-z0-9./]+\.(html|json|css|js)',item.name),item.name)
                archive.extract(item, stage / ('data' if item.name == 'readers.json' else 'static'), filter='data')
    for name in ('reader.js', 'reader.css'):
        shutil.copyfile(stage / THEME / name, stage / 'static/lectura' / name)
    for issue in (stage / 'static/lectura').glob('*/issue.json'):
        for page in read(issue)['pages']:
            for key in ('preview', 'scan'):
                url = page.get(key)
                if url and url.startswith('/'):
                    require(url.lower() in files, 'Média lecteur absent ' + url)
    # L'API normalise la casse des chemins. Garder les URL d'origine dans
    # les données et le HTML, y compris les identifiants Helvetia en capitales.
    names = git('ls-tree','-r','--name-only','-z',ref,'static').decode().split('\0')[:-1]
    aliases = {p[6:] for p in names if p[6:].lower() in files}
    save(stage / 'media.json', sorted(set(files) | aliases))
    save(stage / 'data/frozen_variants.json', catalog)
    if test:
        source = stage / 'data/jonathan.json'
        chapters = read(source)
        chapters[1]['sections'][0]['body'] += '<p>' + MARK + '</p>'
        source.write_text(json.dumps(chapters, ensure_ascii=False), encoding='utf8')


def build(stage, ref, files, catalog, previous=None, test=False):
    started = time.monotonic()
    extract(stage, ref, files, catalog, test)
    env = dict(os.environ, CONTEXT='production', URL=ORIGIN, COSMO_INCREMENTAL='1')
    env.pop('NETLIFY_AUTH_TOKEN', None)
    if 'PHP_BIN' not in env:
        php = Path.home() / 'Documents/ChatGPT/Klassen/conversion/tools/php/php.exe'
        if php.exists():
            env['PHP_BIN'] = str(php)
    def node(script, *args):
        subprocess.run(['node', script, *args], cwd=stage, env=env, check=True)
    if (ROOT / 'cecil.phar').exists():
        shutil.copyfile(ROOT / 'cecil.phar', stage / 'cecil.phar')
    node('scripts/build.mjs')
    node(ROOT / 'scripts/inputs.mjs')
    inputs = read(stage / 'inputs.json')
    site = stage / '_site'
    pagefind = bool(previous and inputs['pagefind'] != previous['inputs']['pagefind'])
    exact = not previous or inputs['exact'] != previous['inputs']['exact']
    if pagefind:
        node(ROOT / 'node_modules/pagefind/lib/runner/bin.cjs', '--site', '_site')
    if exact:
        (site / 'jonathan').mkdir(exist_ok=True)
        node('scripts/search-index.mjs')
    else:
        routes = previous['routes']
        save(stage / 'destinations.json',routes)
        for name in ('autores','cronologie'):
            guide = site / name / 'index.html'
            body = guide.read_text(encoding='utf8')
            body = re.sub(r'href="(/numeros/[^"]+#[^"]+)"',
                          lambda m: 'href="' + routes.get(m[1],m[1]) + '"',body)
            guide.write_text(body,encoding='utf8',newline='\n')
    print('Assemblage %.2f s, Pagefind %s, recherche exacte %s' %
          (time.monotonic()-started, pagefind, exact), flush=True)
    return inputs, pagefind, exact
