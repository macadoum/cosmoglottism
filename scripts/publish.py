"""Publication différentielle de Cosmoglotta depuis une révision Git vérifiée."""
import argparse
import concurrent.futures
import gzip
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
from urllib.parse import unquote, urljoin, urlsplit

from assemble import (BASE, BUILD, BUNDLE, CACHE, CHAPTER, MARK, ORIGIN, ROOT, THEME,
                      bootstrap, build, git, read, require, save, sha, variants)
import netlify_digest as api

BRANCH = 'main'
JS = 'static/js/theme.js'
EXACT = re.compile(r'^/(?:sercha/\d+|jonathan/search|libres/search|lectura/[^/]+/(?:reading|issue))\.json$')
TOOLING = {'scripts/assemble.py', 'scripts/publish.py', 'scripts/netlify_digest.py',
           'scripts/test_publish.py', 'scripts/inputs.mjs'}
GENERATED = re.compile(r'^/(?:llms\.txt|styles\.[a-f0-9]{32}\.css|(?:[A-Za-z0-9._/-]+/)?(?:atom\.xml|index\.html)|'
                       r'lectura/[^/]+/(?:reading|issue|tabs|zones)\.json|sercha/\d+\.json)$')


def revision():
    require(git('remote','get-url','origin').decode().strip().removesuffix('.git') in
            ('https://github.com/macadoum/cosmoglottism','git@github.com:macadoum/cosmoglottism'),
            'Dépôt Git inattendu')
    require(git('branch','--show-current').decode().strip() == BRANCH,
            'Publier depuis la branche ' + BRANCH)
    require(not git('status','--porcelain'), 'Valider ou isoler les changements locaux avant publication')
    ref = git('rev-parse','HEAD').decode().strip()
    remote = git('ls-remote','origin','refs/heads/'+BRANCH).decode().split()
    require(remote and remote[0] == ref,
            'HEAD doit être la révision GitHub vérifiée de ' + BRANCH)
    return ref


VICTOR = '/games/victor/'
VICTOR_SINGLE = {VICTOR + f'victor-{n:02}.zip' for n in range(1, 5)}
VICTOR_FILES = VICTOR_SINGLE | {VICTOR + name for name in
                                ('index.html', 'service-worker.js', 'manifest.webmanifest', 'victor.zip')}


def static_path(path):
    if path.startswith('static/') and path[6:] in VICTOR_FILES:
        return path[6:]
    if path.startswith(('static/narod/','static/periodica/','static/portal/')) and path[6:] in api.IMPORTS:
        return path[6:]
    if re.fullmatch(r'static/(?:js/[\w-]+\.js|css/[\w-]+\.css|pagines/[\w-]+\.json|libres/[Zz]alosti\.txt)', path):
        return path[6:]
    if path.startswith(THEME) and path[len(THEME):] in ('reader.js','reader.css','viewport.js','sheet.js'):
        return '/lectura/' + path[len(THEME):]


def scope(old, ref):
    subprocess.run(['git','merge-base','--is-ancestor',old,ref], cwd=ROOT, check=True)
    changes = git('diff','--no-renames','--name-only','-z',old,ref).decode().split('\0')[:-1]
    direct, full = {}, False
    for path in changes:
        if path in TOOLING:
            continue
        if old == BASE and path in BUILD and git('show',ref+':'+path) == git('show',bootstrap()+':'+path):
            continue
        if path.startswith(('static/',THEME)):
            url = static_path(path)
            require(url, 'Ressource hors périmètre, reconstruction explicite requise ' + path)
            require(url.lower() not in direct, 'Collision de casse ' + url)
            direct[url.lower()] = path
            if url in VICTOR_FILES:
                continue
            if (path.startswith('static/js/') and path != 'static/js/matches.js') or path.startswith(THEME):
                continue
        if path.startswith(('pages/','layouts/','themes/','data/','static/')) or path in (
                'cecil.yml','package.json','package-lock.json','scripts/build.mjs','scripts/publication.mjs','scripts/seo.mjs',
                'scripts/helvetia.mjs','scripts/relectures.mjs','scripts/review-readers.mjs','scripts/search-index.mjs',
                'scripts/reader-links.mjs','scripts/cecil.mjs','scripts/catalogue.mjs'):
            full = True
        if path.startswith(('pilot/','sources/','illustrations/')) or path == 'netlify.toml':
            require(any(p.startswith(('pages/','static/','data/')) for p in changes) and
                    not path.startswith('pilot/') and path != 'netlify.toml',
                    'Vérifier la génération des sources ou la configuration ' + path)
    return direct, full


def static_changes(old, ref, direct, files, test=False):
    bodies, removed = {}, set()
    for url, path in direct.items():
        exists = bool(git('ls-tree',old,'--',path))
        if exists:
            require(sha(git('show',old+':'+path)) == files.get(url), 'Statique divergent ' + url)
        else:
            require(url not in files, 'Collision ' + url)
        if not git('ls-tree',ref,'--',path):
            removed.add(url)
            continue
        data = git('show',ref+':'+path)
        if test and path == JS:
            data += b'\n/* Essai public de publication incrementale */\n'
        if path.endswith('.js'):
            subprocess.run(['node','--input-type=module','--check'], input=data, check=True)
        if sha(data) != files.get(url):
            bodies[url] = data
    return bodies, removed


def normalized(path, data):
    if path.endswith('/atom.xml'):
        data = re.sub(b'<updated>[^<]+</updated>',b'<updated/>',data,count=1)
    return sha(data)


def outputs(site):
    paths = {}
    for file in site.rglob('*'):
        if file.is_file():
            key = '/' + file.relative_to(site).as_posix().lower()
            require(key not in paths, 'Collision de casse ' + key)
            paths[key] = file
    return paths


def model(site, inputs):
    return dict(inputs=inputs, routes=read(site.parent/'destinations.json'), hashes={p:normalized(p, f.read_bytes()) for p,f in outputs(site).items()
                                     if not p.startswith('/pagefind/')})


def delta(site, previous, files, pagefind, exact):
    before = previous['hashes']
    paths = outputs(site)
    bodies, removed = {}, set()
    for p, f in paths.items():
        if not exact and EXACT.match(p):
            continue
        data = f.read_bytes()
        if before.get(p) == normalized(p,data) or files.get(p) == sha(data):
            continue
        require(not api.MEDIA.search(p) and (p in before or GENERATED.fullmatch(p)
                or p.startswith('/pagefind/') or static_path('static'+p)), 'Sortie inconnue ' + p)
        require(p not in files or p in before or p.startswith('/pagefind/'), 'Collision ' + p)
        require(p.endswith(('.html','.js','.json','.txt','.css','.xml','.xsl','.pagefind',
                            '.pf_fragment','.pf_index','.pf_meta','.pf_filter')), 'Sortie privée ' + p)
        if p.endswith('.html'):
            require(b'127.0.0.1:8314' not in data and b'MISSING-VARIANT' not in data, p)
        bodies[p] = data
    if pagefind:
        require('/pagefind/pagefind-entry.json' in paths and '/pagefind/pagefind.js' in paths, 'Pagefind incomplet')
        entry = read(paths['/pagefind/pagefind-entry.json'])['languages']['ie']
        require(entry['page_count'] == sum(p.endswith('.pf_fragment') for p in paths) and
                '/pagefind/pagefind.' + entry['hash'] + '.pf_meta' in paths, 'Fragments Pagefind incomplets')
        removed.update(p for p in files.keys()-paths.keys() if p.startswith('/pagefind/') and
                       p.endswith(('.pf_fragment','.pf_index','.pf_meta','.pf_filter')))
    for p in before.keys()-paths.keys():
        if (not exact and EXACT.match(p)) or p not in files:
            continue
        require(GENERATED.fullmatch(p) or static_path('static'+p), 'Suppression inconnue ' + p)
        removed.add(p)
    return bodies, removed


def plan(files, bodies, removed, allowed=()):
    target = files.copy()
    for p in removed:
        require(p.startswith('/pagefind/') or re.fullmatch('/styles[.][0-9a-f]{32}[.]css',p)
                or p in allowed, 'Confirmer le retrait intentionnel avec --remove ' + p)
        del target[p]
    require(not set(removed).intersection(bodies), 'Ajout et retrait simultanés')
    for p,data in bodies.items():
        api.safe(p)
        target[p] = sha(data)
    if VICTOR_FILES.intersection(target):
        require(VICTOR_FILES <= target.keys(), 'Distribution Victor incomplète')
    api.protect(files,target,removed)
    return target


def check_links(site, bodies, removed, target):
    # Contrôler les nouvelles références et toutes les occurrences d'un chemin retiré.
    dropped = {p.removesuffix('index.html') for p in removed if not p.startswith('/pagefind/')}
    paths = outputs(site) if dropped else {}
    for path in set(paths) | bodies.keys():
        if path.startswith('/pagefind/'):
            continue
        if path in api.IMPORTS:
            continue
        data = bodies[path] if path in bodies else paths[path].read_bytes()
        for dead in dropped:
            require(dead.encode() not in data.lower(), 'Référence résiduelle ' + dead + ' dans ' + path)
        if path not in bodies:
            continue
        if path == VICTOR + 'victor.zip' or path in VICTOR_SINGLE:
            import io
            import zipfile
            expected = target.get(VICTOR + 'index.html')
            if isinstance(expected, bytes):
                expected = sha(expected)
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                require(archive.testzip() is None and sorted(archive.namelist()) == ['NOTICE.txt', 'index.html'],
                        'Archive Victor incohérente')
                page = archive.read('index.html')
                if path in VICTOR_SINGLE:
                    worker = bodies.get(VICTOR + 'service-worker.js')
                    if worker is None:
                        worker = (ROOT / 'static/games/victor/service-worker.js').read_bytes()
                    sums = re.search(rb'^const files=(.+)$', worker, re.M)
                    require(sums and json.loads(sums.group(1)).get(path.split('/')[-1]) ==
                            hashlib.sha256(data).hexdigest() and sha(page) != expected,
                            'Archive Victor individuelle incohérente')
                else:
                    require(sha(page) == expected, 'Archive Victor incohérente')
            continue
        text = data.decode('utf8')
        urls = []
        if path.endswith('.html'):
            urls = re.findall(r'\s(?:href|src)="([^"]+)"',text)
            for pairs in re.findall(r'\ssrcset="([^"]+)"',text):
                urls.extend(pair.strip().split()[0] for pair in pairs.split(','))
        if path.endswith('.js'):
            urls = re.findall(r'''(?:from\s+|import\s*\(?\s*)["']([./][^"']+)["']''',text)
        if path.endswith('.css'):
            urls = re.findall(r'url\(["\']?([^)"\']+)',text)
        for link in urls:
            url = urlsplit(urljoin(ORIGIN+path, link))
            if url.netloc != 'cosmoglottism.netlify.app':
                continue
            key = unquote(url.path).lower()
            require(key in target or key.rstrip('/')+'/index.html' in target,
                    'Lien vers ' + link + ' absent dans ' + path)


def assemble(old, ref, files, test, allowed, additions=None):
    key = api.fingerprint({p:v for p,v in files.items() if p.startswith('/thumbnails/')})
    meta = CACHE / ('images-' + key + '.json')
    if not meta.exists():
        save(meta, variants(files, lambda p: api.public(ORIGIN,p,files[p]).decode('utf8')))
    catalog = read(meta)
    cache = CACHE / ('modele-' + old + '.json')
    if not cache.exists():
        with tempfile.TemporaryDirectory(dir=CACHE) as d:
            inputs, _, _ = build(Path(d),old,files,catalog)
            before = model(Path(d)/'_site', inputs)
            require(before['hashes'].keys() <= files.keys(), 'Sorties de référence absentes en ligne')
            save(cache, before)
    previous = read(cache)
    with tempfile.TemporaryDirectory(dir=CACHE) as d:
        stage = Path(d)
        imported = {p:data for p,data in (additions or {}).items() if p in api.IMPORTS}
        for path, data in imported.items():
            require(sha(data) == api.IMPORTS[path], 'Empreinte invalide ' + path)
        available = {**files, **{p:api.IMPORTS[p] for p in imported}}
        inputs, pf, exact = build(stage,ref,available,catalog,previous,test)
        site = stage / '_site'
        bodies, removed = delta(site,previous,files,pf,exact)
        if test:
            require(all(p.startswith('/pagefind/') for p in removed),
                    'Suppression hors Pagefind pendant le test')
        target = plan(files,{**bodies, **imported},removed,allowed)
        # Newly imported scans and PDFs travel directly from Git, outside Cecil.
        check_links(site,bodies,removed,{**target, **(additions or {})})
        if test:
            require(MARK.encode() in bodies[CHAPTER] and MARK.lower().encode() in bodies['/jonathan/search.json']
                    and pf and any(MARK.encode() in gzip.decompress(data)
                                   for p,data in bodies.items() if p.endswith('.pf_fragment')),
                    'Correction de texte non indexée')
        else:
            current = model(site, inputs)
            if not exact:
                current['hashes'].update({p:v for p,v in previous['hashes'].items() if EXACT.match(p)})
            save(CACHE / ('modele-' + ref + '.json'), current)
        return bodies, removed


def verify(dep, files, bodies, draft):
    require(api.inventory('/deploys/' + dep['id'] + '/files') == files, 'Inventaire distant divergent')
    base = 'https://' + dep['id'] + '--cosmoglottism.netlify.app' if draft else ORIGIN
    probes = {'/lectura/a1/index.html','/lectura/b105/index.html',CHAPTER,'/jonathan/search.json',
              '/pagefind/pagefind-entry.json','/js/theme.js'}
    probes.update(p for p in bodies if not p.startswith('/pagefind/') and not api.MEDIA.search(p))
    probes.update(p for p in bodies if p in api.IMPORTS)
    if draft:
        probes.update(p for p in bodies if p.endswith('.pf_fragment'))
    def probe(path):
        # Netlify serves /404.html and /404/index.html but redirects /404/ to /404.
        url = '/404' if path == '/404/index.html' else path
        data = api.public(base,url,files[path])
        if path == CHAPTER:
            require(b'/jonathan/dessins/' in data, 'Illustrations manquantes')
        if draft and path in (CHAPTER,'/jonathan/search.json'):
            require(MARK.lower().encode() in data.lower(), 'Témoin absent du brouillon')
        if path == '/lectura/index.html':
            require(b'catalogue-index' in data and b'href="/lectura/' in data, path)
        elif path.startswith('/lectura/') and path.endswith('/index.html'):
            require(b'viewer' in data or b'id="source"' in data, path)
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        list(pool.map(probe, probes))
    print('URL et empreintes vérifiées', base, len(probes), 'fichiers contrôlés')


def report(files, target, bodies, removed):
    print('Réutilisés', len(files.items() & target.items()), '/', len(files),
          'modifiés ou ajoutés', len(bodies), 'retraits', len(removed),
          'octets candidats', sum(map(len,bodies.values())))
    print('Hors Pagefind', sorted(p for p in bodies.keys() | removed if not p.startswith('/pagefind/'))[:25])


def publish(args):
    started = time.monotonic()
    head = revision()
    dep = api.active()
    old, files = api.reference(dep)
    require(git('rev-parse',old).decode().strip() == old, 'Révision inconnue')
    print('Référence',dep['id'],old,'→',head,'Git non lié', flush=True)
    pending = CACHE / 'pending.json'
    if pending.exists() and read(pending).get('id') == dep['id']:
        job = read(pending)
        require(job['title'] == dep['title'], 'Titre inattendu')
        verify(dep, files, job['paths'], False)
        require(api.active()['id'] == dep['id'], 'La production a changé')
        pending.unlink()
    if not (CACHE / (dep['id'] + '.json')).exists():
        if api.active()['id'] != dep['id']:
            return False
        api.record(dep['id'],old,files)
    direct, full = scope(old,head)
    if args.test:
        require(not full and not direct, 'Essai isolé impossible avec des changements publics en attente')
        direct = {'/js/theme.js':JS}
    changes, deleted = static_changes(old,head,direct,files,args.test)
    ready = time.monotonic()
    print('Préparation %.2f s' % (ready-started), flush=True)
    if full or args.test or deleted:
        bodies, removed = assemble(old,head,files,args.test,args.remove,changes)
        bodies.update(changes)
        removed.update(deleted)
    else:
        bodies, removed = changes, deleted
        check_links(None,bodies,removed,{**files,**changes})
    built = time.monotonic()
    print('Compilation et contrôles locaux %.2f s' % (built-ready))
    target = plan(files,bodies,removed,args.remove)
    report(files,target,bodies,removed)
    require(not args.test or set(bodies) - {p for p in bodies if p.startswith('/pagefind/')} ==
            {CHAPTER,'/jonathan/search.json','/js/theme.js'}, 'Essai non isolé')
    if target == files or not (args.prod or args.test):
        print('Aucun déploiement, 0 fichier envoyé, 0 octet de contenu envoyé')
        return True
    require(args.test or not any(MARK.lower().encode() in content.lower() or
                                 b'Essai public de publication incrementale' in content
                                 for content in bodies.values()), 'Témoin interdit')
    require(revision() == head, 'Git a changé')
    api.protect(files,target,removed)
    if api.active()['id'] != dep['id']:
        print('Production modifiée, nouvelle comparaison')
        return False
    start = time.monotonic()
    deployed, job, journal = api.transfer(dep['id'],head,target,bodies,args.test)
    print('Déploiement %.2f s, manifeste %d octets, %d contenus envoyés, %d octets' %
          (time.monotonic()-start,job['manifest'],len(job['sent']),sum(job['sent'].values())), flush=True)
    expected = dep['id'] if args.test else deployed['id']
    require(api.active()['id'] == expected, 'Production inattendue')
    verify(deployed,target,bodies,args.test)
    require(api.active()['id'] == expected, 'Production modifiée après contrôle')
    if not args.test:
        api.record(expected,head,target)
        journal.unlink()
    return True


def rebuild():
    # Reconstruction exceptionnelle dans un répertoire neuf (Linux, WSL).
    import shutil
    ref = revision()
    with tempfile.TemporaryDirectory(dir=CACHE) as directory:
        work = Path(directory)
        for file in ('package.json','package-lock.json'):
            shutil.copyfile(ROOT/file,work/file)
        shutil.copyfile(BUNDLE/'readers.tar.gz',work/'readers.tar.gz')
        script = (BUNDLE/'publish.sh').read_text(encoding='utf8')
        script, n = re.subn(r'(?<=cosmoglottism/tar\.gz/)[a-f0-9]{40}', ref, script)
        require(n == 1, 'Révision du bundle introuvable')
        (work/'publish.sh').write_text(script, encoding='utf8', newline='\n')
        subprocess.run(['npm','ci'],cwd=work,check=True)
        subprocess.run(['bash','publish.sh'],cwd=work,check=True,
                       env={**os.environ,'CONTEXT':'production','URL':ORIGIN})
        out = CACHE / ('complet-' + ref)
        require(not out.exists(), 'Déjà présent ' + str(out))
        (work/'_site').rename(out)
        print('Reconstruction locale uniquement',out)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    for flag in ('dry-run','prod','test','rebuild'):
        modes.add_argument('--'+flag,action='store_true')
    parser.add_argument('--remove',action='append',default=[])
    args = parser.parse_args()
    CACHE.mkdir(parents=True,exist_ok=True)
    if args.rebuild:
        rebuild()
    else:
        lock = CACHE / 'en-cours'
        lock.mkdir()
        try:
            require(publish(args) or publish(args), 'Production instable')
        finally:
            lock.rmdir()
