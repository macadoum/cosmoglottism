"""Client restreint au site Cosmoglotta. Le POST n'est jamais réessayé."""
import concurrent.futures
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import time
from urllib import error, parse, request

from assemble import BASE, ROOT, CACHE, CHAPTER, DEPLOY, ORIGIN, read, require, save, sha

SITE = '76a640f1-20c4-41bc-9a6b-bfe683375311'
API = 'https://api.netlify.com/api/v1'
PROJECT = '/sites/' + SITE
MEDIA = re.compile(r'^/(?:thumbnails|facsimiles|lectura/(?:scans|preview)|jonathan/(?:dessins|img|audio))/|\.(?:webp|jpe?g|gif|png|pdf|svg|mp3|woff2)$', re.I)
CONFIG = '/netlify.toml'
# Configuration réservée du bundle d'origine. Ne jamais substituer le fichier
# local, qui appartient à un autre mode de compilation.
SEED = {CONFIG: 'ad328904a7b995127a4c6b13882000a98dab5659',
        '/js/theme.js': 'cfe000d19b2c85e151524e9d15f3e0811ddc997d',
        '/lectura/reader.js': 'b1e42134fa0ac6c511d719192e8c9d5e2c917796',
        '/lectura/b105/issue.json': '0216d6fef0ecb10bfdc1ba0b02c05d7e2376fd78',
        CHAPTER: '744897e3c4d7feff6a3cc5ba0466dd8b6729b748'}


def token():
    value = os.getenv('NETLIFY_AUTH_TOKEN')
    if not value:
        path = (Path(os.environ['APPDATA']) / 'netlify/Config/config.json' if os.name == 'nt'
                else Path.home() / '.config/netlify/config.json')
        require(path.is_file(), 'Exécuter netlify login')
        config = read(path)
        value = config['users'][config['userId']]['auth']['token']
    require(value, 'Connexion Netlify manquante')
    return value


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def call(path, method='GET', data=None, headers=False):
    auth = {'Authorization': 'Bearer ' + token(), 'User-Agent': 'cosmoglotta-publication/1'}
    if data is not None:
        auth['Content-Type'] = 'application/octet-stream' if method == 'PUT' else 'application/json'
    req = request.Request(API + path, data=data, headers=auth, method=method)
    for attempt in range(4):
        try:
            with request.build_opener(NoRedirect).open(req, timeout=90) as r:
                body = r.read()
                result = json.loads(body) if body else {}
                return (result, r.headers) if headers else result
        except (error.URLError, OSError, http.client.HTTPException) as exc:
            status = getattr(exc, 'code', 0)
            if method == 'POST' or attempt == 3 or (status and status < 500 and status != 429):
                raise RuntimeError(f'Netlify {method} {path}: {exc}. Vérifier le compte CLI et le déploiement.') from None
            wait = getattr(exc, 'headers', {}).get('Retry-After', '')
            time.sleep(int(wait) if wait.isdigit() else 2 ** attempt)


def active():
    site = call(PROJECT)
    dep = site['published_deploy']
    settings = site.get('build_settings') or {}
    require(site['id'] == SITE and site['name'] == 'cosmoglottism' and dep['state'] == 'ready'
            and not dep.get('locked') and not dep.get('available_functions'), 'Site ou déploiement inattendu')
    require(not any(settings.get(k) for k in ('repo_url', 'repo_path', 'repo_id', 'provider'))
            and not site.get('repo_url'), 'Dépôt Git lié. Suivre le build Git, ne pas publier deux fois.')
    return dep


def safe(path):
    require(re.fullmatch(r'/[^\\?#%\x00-\x1f]+', path) and not any(
        not part or part.startswith('.') or part in ('node_modules', 'netlify.toml')
        for part in path[1:].split('/')), 'Chemin refusé ' + path)


def inventory(endpoint):
    def fetch(page):
        rows, head = call(endpoint + f'?per_page=100&page={page}', headers=True)
        require(isinstance(rows, list) and rows, 'Liste tronquée')
        return rows, head

    files = {}
    def append(result):
        rows, head = result
        for row in rows:
            path = row['path']
            if path == CONFIG:
                require(row['sha'] == SEED[CONFIG], 'Configuration Netlify inconnue')
            else:
                safe(path)
            require(path not in files and re.fullmatch('[a-f0-9]{40}', row['sha']), 'Doublon ou SHA invalide ' + path)
            files[path] = row['sha']
        return bool(re.search(r'rel="?next\b', head.get('Link', '')))

    first = fetch(1)
    more = append(first)
    last = re.search(r'[?&]page=(\d+)>;\s*rel="?last\b', first[1].get('Link',''))
    if last:
        count = int(last[1])
        require(1 <= count <= 1000, 'Nombre de pages incohérent')
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            for result in pool.map(fetch, range(2, count + 1)):
                require(more, 'Pagination interrompue')
                more = append(result)
        require(not more, 'Pagination incomplète')
    else:
        page = 1
        while more:
            page += 1
            more = append(fetch(page))
    total = first[1].get('X-Total-Count')
    require(not total or int(total) == len(files), 'Total incohérent')
    validate(files)
    return files


def validate(files):
    require(len(files) > 21000 and all(p in files for p in [
        '/index.html','/sitemap.xml','/atom.xml','/404.html','/pagefind/pagefind.js',
        '/lectura/a1/index.html','/lectura/b105/index.html','/jonathan/search.json',CHAPTER]),
        'Inventaire incomplet')
    # Allow either the intact previous release or the entire new collection.
    if files.keys() & PORTAL.keys():
        require(PORTAL.items() <= files.items(), 'Illustrations du portail incomplètes ou modifiées')
    added = bool(files.keys() & MODERN.keys())
    if added:
        require(MODERN.items() <= files.items(), 'Collection moderne incomplète ou modifiée')
        for uid in MODERN_IDS:
            require(all(f'/lectura/{uid}/{part}' in files for part in
                        ('index.html','reading.json','issue.json','zones.json','tabs.json'))
                    and f'/cosmoglotta-modern/nr-{uid[2:]}/index.html' in files,
                    'Lecteur moderne incomplet ' + uid)
    for prefix, suffix, expected in [
        ('/facsimiles/', '',2280),('/lectura/scans/', '.webp',3386),('/lectura/preview/', '.webp',2184),
        ('/jonathan/dessins/', '.webp',426),('/jonathan/img/','',424),('/jonathan/audio/','.mp3',100),
        ('/thumbnails/','.webp',1516),('/libres/','.webp',3315),('/periodica/','.webp',643 if added else 592),
        ('/continuation/','.webp',980),('/helvetia/','.webp',1766),
        ('/lectura/','/issue.json',426 if added else 423),('/lectura/','/reading.json',414 if added else 411)]:
        n = sum(p.startswith(prefix) and p.endswith(suffix) for p in files)
        require(n == expected, f'{prefix}*{suffix} attendu {expected}, reçu {n}')


def fingerprint(files):
    return hashlib.sha256(json.dumps(files, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


# Only the new files from this issue collection can enter the media inventory.
# Once a path is live it is immutable, including on subsequent releases.
NAROD = read(ROOT / 'sources/narod/medias.json')
require(len(NAROD) == 84 and all(
    re.fullmatch(r'/narod/(?:[a-f0-9]{20}\.(?:jpg|gif)|cg(?:291|294|295|296)\.pdf|collection\.zip)', path)
    and re.fullmatch(r'[0-9a-f]{40}', digest) for path,digest in NAROD.items()), 'Manifeste Narod')


MODERN_IDS = ('cm309','cm318','cm319')
MODERN = read(ROOT / 'sources/periodica_medias.json')
expected_modern = {f'/periodica/{uid}/{file}' for uid in MODERN_IDS
                   for file in ['original.pdf','cover.webp', *[
                       f'{n:03}{size}.webp' for n in range(1,9) for size in ('','-s')]]}
require(MODERN.keys() == expected_modern and all(re.fullmatch('[a-f0-9]{40}', digest)
        for digest in MODERN.values()), 'Manifeste des PDF modernes')
PORTAL = read(ROOT / 'sources/portal_medias.json')
require(PORTAL.keys() == {'/portal/jonathan.webp', '/portal/jonathan-s.webp', '/portal/victor.webp'}
        and all(re.fullmatch('[a-f0-9]{40}', digest) for digest in PORTAL.values()),
        'Manifeste du portail')
IMPORTS = {**NAROD, **MODERN, **PORTAL}


def protect(old, new, removed):
    require(old.keys() - new.keys() == set(removed), 'Suppression imprévue')
    for p in old.keys() | new.keys():
        if p in IMPORTS:
            require(new.get(p) == IMPORTS[p] and (p not in old or old[p] == new[p]),
                    'Média importé modifié ou absent ' + p)
        elif MEDIA.search(p) or p in (CONFIG,'/_headers','/_redirects'):
            require(old.get(p) == new.get(p), 'Média ou règle modifié ou absent ' + p)
    validate(new)


def reference(dep):
    deploy = dep['id']
    match = re.fullmatch(r'Cosmoglotta ([0-9a-f]{40}) ([0-9a-f]{64})', dep.get('title') or '')
    require(deploy == DEPLOY or match, 'Correspondance Git inconnue pour ' + deploy)
    ref = BASE if deploy == DEPLOY else match[1]
    path = CACHE / (deploy + '.json')
    if path.exists():
        doc = read(path)
        files = doc['files']
        require((doc['site'],doc['deploy'],doc['git'],doc['digest']) == (SITE,deploy,ref,fingerprint(files)),
                'Cache altéré, écarter ' + str(path))
        validate(files)
    else:
        files = inventory('/deploys/' + deploy + '/files')
        require(files == inventory(PROJECT + '/files'), 'Inventaires site et déploiement différents')
    if deploy == DEPLOY:
        require(fingerprint(files) == '61c503ef7a5abdb28dd77cd213fd88ccacdff6eb463579cd8cbc57d3d418284d',
                'Inventaire différent de la production initiale')
        require(SEED.items() <= files.items(), 'Les témoins publics ne correspondent plus à bc0106a')
    else:
        require(fingerprint(files) == match[2], 'Empreinte du manifeste différente du titre')
    if deploy == DEPLOY:
        require(sum(not p.startswith('/pagefind/') for p in files) == 20934 and
                sum(p.endswith('.pf_fragment') for p in files) == 512,
                'Nombre de fichiers différent du modèle initial, vérifier les écarts')
    return ref, files


def record(deploy, ref, files):
    save(CACHE / (deploy + '.json'), dict(site=SITE,deploy=deploy,git=ref,digest=fingerprint(files),files=files))


def public(base, path, digest):
    url = base + parse.quote(path.removesuffix('index.html') if path.endswith('/index.html') else path)
    for attempt in range(4):
        try:
            with request.build_opener(NoRedirect).open(url, timeout=45) as r:
                data = r.read()
            if sha(data) == digest:
                return data
        except (OSError, http.client.HTTPException):
            pass
        time.sleep(2 ** attempt)
    raise ValueError('Contenu servi différent ou inaccessible ' + url)


def transfer(base, ref, files, bodies, draft):
    digest = fingerprint(files)
    title = ('Essai Cosmoglotta ' if draft else 'Cosmoglotta ') + ref + ' ' + digest
    journal = CACHE / ('essai.json' if draft else 'pending.json')
    payload = json.dumps(dict(files=files, draft=draft, **{'async':True}), separators=(',', ':')).encode()
    if journal.exists():
        job = read(journal)
        require(job['title'] == title and job['base'] == base, 'Déploiement en attente à contrôler ' + str(journal))
        if not job.get('id'):
            found = [d for d in call(PROJECT + '/deploys?per_page=20') if d.get('title') == title]
            require(len(found) == 1, 'POST incertain. Vérifier le tableau de bord avant de retirer le journal.')
            job['id'] = found[0]['id']
            save(journal, job)
    else:
        job = dict(title=title, base=base, sent={}, paths=sorted(bodies), manifest=len(payload))
        save(journal, job)
        created = call(PROJECT + '/deploys?title=' + parse.quote(title), 'POST', payload)
        job['id'] = created['id']
        save(journal, job)
    deploy = job['id']
    print('Déploiement', deploy, flush=True)
    by_hash = {files[path]: (path, data) for path, data in bodies.items()}
    for _ in range(240):
        dep = call('/deploys/' + deploy)
        require(dep['site_id'] == SITE and dep['id'] == deploy and dep['state'] not in ('error','rejected','canceled'),
                str(dep.get('error_message') or dep['state']))
        if draft:
            require(not dep.get('published_at') and dep.get('context') != 'production', 'Brouillon non confirmé')
        if dep['state'] == 'ready':
            return dep, job, journal
        if dep['state'] in ('prepared','uploading'):
            needed = set(dep.get('required') or []) - job['sent'].keys()
            require(needed <= by_hash.keys(), 'Netlify réclame du contenu non modifié')
            def put(key):
                path, data = by_hash[key]
                require(sha(data) == key and (not MEDIA.search(path) or IMPORTS.get(path) == key), path)
                call('/deploys/' + deploy + '/files' + parse.quote(path), 'PUT', data)
                return key, len(data)
            if needed:
                require(active()['id'] == base, 'Production modifiée pendant le déploiement')
                with concurrent.futures.ThreadPoolExecutor(5) as pool:
                    for key, size in pool.map(put, sorted(needed)):
                        job['sent'][key] = size
                        save(journal, job)
        time.sleep(2)
    raise TimeoutError('Relancer la même commande pour reprendre ' + deploy)
