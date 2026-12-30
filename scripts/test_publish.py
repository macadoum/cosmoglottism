"""Tests hors ligne, sans compte Netlify et sans lecture de scans."""
import json
from pathlib import Path
import os
import assemble
import tempfile
import unittest
from unittest.mock import patch

import netlify_digest as api
from publish import BASE, JS, check_links, git, outputs, plan, revision, sha, static_changes


class DigestTest(unittest.TestCase):
    def test_portal_media(self):
        from publish import ROOT, static_path
        for url, digest in api.PORTAL.items():
            self.assertEqual(static_path('static' + url), url)
            self.assertEqual(sha((ROOT / ('static' + url)).read_bytes()), digest)
        self.assertIsNone(static_path('static/portal/extra.webp'))
        with patch.object(api, 'validate'):
            api.protect({}, api.PORTAL, set())
            with self.assertRaises(ValueError):
                api.protect(api.PORTAL, {**api.PORTAL, '/portal/victor.webp':'0'*40}, set())

    def test_victor(self):
        from publish import VICTOR_FILES, static_path, ROOT
        for url in VICTOR_FILES:
            self.assertEqual(static_path('static' + url), url)
        self.assertIsNone(static_path('static/games/victor/private.json'))
        bodies = {url: (ROOT / ('static' + url)).read_bytes() for url in VICTOR_FILES}
        check_links(None, bodies, set(), bodies)
        check_links(None, bodies, set(), {url: sha(data) for url, data in bodies.items()})
        self.assertEqual(len(VICTOR_FILES), 8)
        altered = dict(bodies)
        altered['/games/victor/victor-03.zip'] = bodies['/games/victor/victor-02.zip']
        with self.assertRaisesRegex(ValueError, 'Archive Victor individuelle'):
            check_links(None, altered, set(), bodies)
        with self.assertRaisesRegex(ValueError, 'Archive Victor'):
            check_links(None, bodies, set(), dict.fromkeys(bodies, '0' * 40))

    @patch('publish.git')
    def test_publication_main(self, command):
        origin = b'https://github.com/macadoum/cosmoglottism.git'
        command.side_effect = [origin, b'main', b'', b'abc', b'abc refs/heads/main']
        self.assertEqual(revision(), 'abc')
        command.assert_called_with('ls-remote', 'origin', 'refs/heads/main')
        command.side_effect = [origin, b'autre']
        with self.assertRaisesRegex(ValueError, 'branche main'):
            revision()
        for remote in (b'', b'def refs/heads/main'):
            command.side_effect = [origin, b'main', b'', b'abc', remote]
            with self.assertRaisesRegex(ValueError, 'GitHub'):
                revision()

    @unittest.skipUnless(os.name == "nt", "Windows sharing violation")
    def test_busy_journal(self):
        with tempfile.TemporaryDirectory() as tmp:
            journal = Path(tmp) / 'pending.json'
            original = Path.replace
            attempts = []
            def replace(source, target):
                attempts.append(target)
                if len(attempts) == 1:
                    raise PermissionError("File in use")
                return original(source, target)
            with patch.object(Path, 'replace', replace), patch.object(assemble.time, 'sleep'):
                assemble.save(journal, {'id': 'existing'})
            self.assertEqual(attempts, [journal, journal])
            self.assertEqual(assemble.read(journal), {'id': 'existing'})

    def test_static(self):
        files = {'/js/theme.js': sha(git('show',BASE+':'+JS))}
        direct = {'/js/theme.js': JS}
        bodies, removed = static_changes(BASE,BASE,direct,files,True)
        self.assertEqual(list(bodies), ['/js/theme.js'])
        self.assertFalse(removed)
        self.assertEqual(static_changes(BASE,BASE,direct,files), ({},set()))

    def test_refusals(self):
        scan = '/lectura/scans/sample/01.webp'
        files = {scan: sha(b'a'), '/index.html': sha(b'b')}
        with self.assertRaisesRegex(ValueError,'Média'):
            api.protect(files,{'/index.html':files['/index.html']},{scan})
        with self.assertRaisesRegex(ValueError,'Média'):
            plan(files,{scan:b'c'},set())
        with self.assertRaisesRegex(ValueError,'Suppression'):
            api.protect(files,{},set())
        with self.assertRaisesRegex(ValueError,'retrait'):
            plan(files,{}, {'/index.html'})
        with self.assertRaisesRegex(ValueError,'incomplet'):
            api.validate(files)
        for path in ('/.env','/../auth','/admin/.secret','/a%2fb','/tmp\\cache'):
            with self.assertRaises(ValueError):
                api.safe(path)

    def test_narod_media(self):
        path = '/narod/cg291.pdf'
        digest = api.NAROD[path]
        with patch.object(api,'validate'):
            api.protect({}, {path:digest}, set())
            with self.assertRaisesRegex(ValueError,'Média'):
                api.protect({}, {path:sha(b'other')}, set())
            with self.assertRaisesRegex(ValueError,'Média'):
                api.protect({path:digest}, {}, {path})
            with self.assertRaisesRegex(ValueError,'Média'):
                api.protect({}, {'/narod/extra.jpg':digest}, set())

    def test_modern_media(self):
        path = '/periodica/cm309/original.pdf'
        digest = api.MODERN[path]
        with patch.object(api,'validate'):
            api.protect({}, {path:digest}, set())
            with self.assertRaisesRegex(ValueError,'Média'):
                api.protect({path:digest}, {path:sha(b'other')}, set())
            with self.assertRaisesRegex(ValueError,'Média'):
                api.protect({path:digest}, {}, {path})
            with self.assertRaisesRegex(ValueError,'Média'):
                api.protect({}, {'/periodica/cm309/extra.pdf':digest}, set())

    def test_shared_navigation_checks(self):
        from publish import verify, CHAPTER
        samples = {
            '/404/index.html': b'404',
            '/lectura/index.html': b'<main class="catalogue-index"><a href="/lectura/cg161/">161</a></main>',
            '/lectura/a1/index.html': b'viewer', '/lectura/b105/index.html': b'viewer',
            CHAPTER: b'/jonathan/dessins/', '/jonathan/search.json': b'[]',
            '/pagefind/pagefind-entry.json': b'{}', '/js/theme.js': b'',
        }
        files = {path:sha(data) for path,data in samples.items()}
        def public(base, path, digest):
            if path == '/404':
                path = '/404/index.html'
            elif path == '/404/index.html':
                raise AssertionError('Use the canonical /404 URL')
            self.assertEqual(digest, sha(samples[path]))
            return samples[path]
        with patch.object(api,'inventory',return_value=files), patch.object(api,'public',side_effect=public):
            verify({'id':'test'},files,samples,False)
            samples['/lectura/a1/index.html'] = samples['/lectura/index.html']
            files['/lectura/a1/index.html'] = sha(samples['/lectura/index.html'])
            with self.assertRaisesRegex(ValueError,'/lectura/a1/'):
                verify({'id':'test'},files,samples,False)

    def test_pagination(self):
        row = dict(path='/a',sha=sha(b'a'))
        next_page = ([row],{'Link':'<page=2>; rel="next"'})
        with patch.object(api,'call',side_effect=[next_page,([row],{})]):
            with self.assertRaisesRegex(ValueError,'Doublon'):
                api.inventory('/deploys/demo/files')
        with patch.object(api,'call',return_value=([row],{'X-Total-Count':'2'})):
            with self.assertRaisesRegex(ValueError,'Total'):
                api.inventory('/deploys/demo/files')

    def test_case(self):
        with tempfile.TemporaryDirectory() as d:
            site = Path(d)
            (site / 'Zalosti.txt').write_bytes(b'text')
            self.assertEqual(list(outputs(site)), ['/zalosti.txt'])
        check_links(None, {'/index.html': b'<img src="/helvetia/10265CB9/003-s.webp">'},
                    set(), {'/helvetia/10265cb9/003-s.webp': 'ok'})

    def test_config(self):
        config = {api.CONFIG: api.SEED[api.CONFIG]}
        with self.assertRaisesRegex(ValueError, 'règle'):
            api.protect(config, {api.CONFIG:sha(b'local')}, set())
        with self.assertRaisesRegex(ValueError, 'Chemin'):
            api.safe(api.CONFIG)
        pages = [([dict(path=api.CONFIG,sha=config[api.CONFIG])],
                  {'Link':'<url?page=2>; rel="next", <url?page=2>; rel="last"'}),
                 ([dict(path='/a',sha=sha(b'a'))],{})]
        with patch.object(api,'call',side_effect=pages), patch.object(api,'validate'):
            self.assertEqual(api.inventory('/deploys/demo/files'), {**config,'/a':sha(b'a')})

    def test_resume(self):
        data = b'public'
        key = sha(data)
        bodies = {'/a.js':data,'/b.js':data}
        files = {path:key for path in bodies}
        files['/lectura/scans/example.webp'] = sha(b'media')
        calls = []
        states = iter(['preparing','uploading','ready','ready'])

        def fake(path,method='GET',body=None):
            calls.append(method)
            if method == 'POST':
                manifest = json.loads(body)
                self.assertEqual(manifest,{'files':files,'draft':True,'async':True})
                return {'id':'test'}
            if method == 'PUT':
                self.assertEqual(body,data)
                self.assertEqual(path,'/deploys/test/files/a.js' if path.endswith('a.js')
                                 else '/deploys/test/files/b.js')
                return {}
            return dict(id='test',site_id=api.SITE,state=next(states),required=[key,key])

        with tempfile.TemporaryDirectory() as d, patch.object(api,'CACHE',Path(d)), \
                patch.object(api,'call',side_effect=fake), patch.object(api.time,'sleep'), \
                patch.object(api,'active',return_value={'id':'base'}):
            for _ in range(2):
                _, job, _ = api.transfer('base',BASE,files,bodies,True)
                self.assertEqual(job['sent'],{key:len(data)})
        self.assertEqual(calls.count('POST'),1)
        self.assertEqual(calls.count('PUT'),1)


if __name__ == '__main__':
    unittest.main()
