"""Optionally reuse Cecil's local Jonathan thumbnails during a remote build."""
import hashlib
import io
import json
from pathlib import Path
import sys
import tarfile
from html.parser import HTMLParser
from PIL import Image

root = Path(__file__).resolve().parents[1]
site = root / '_site'
drawings = json.loads((root / 'data/jonathan_drawings.json').read_bytes())
catalog = {}

class Drawings(HTMLParser):
    def handle_starttag(self, tag, attrs):
        if tag != 'img':
            return
        attrs = dict(attrs)
        src = attrs['src']
        if src in expected:
            assert src not in catalog or catalog[src]['sha256'] == expected[src]
            if src in catalog:
                return
            assert hashlib.sha256((site / src[1:]).read_bytes()).hexdigest() == expected[src]
            record = {'sha256': expected[src]}
            for pair in attrs['srcset'].split(','):
                url, width = pair.split()
                path = (site / url[1:]).resolve()
                assert path.is_relative_to((site / 'thumbnails').resolve())
                with Image.open(path) as image:
                    assert image.format == 'WEBP' and width == f'{image.width}w'
                record[width[:-1]] = url
            catalog[src] = record

for chapter, rows in drawings.items():
    expected = {d['path']:d['sha256'] for d in rows if not d['path'].endswith('/di.webp')}
    Drawings().feed((site / f'salute-jonathan/capitul-{chapter}/index.html').read_text(encoding='utf8'))
    assert expected.keys() <= catalog.keys()

destination = Path(sys.argv[1])
temporary = destination.with_suffix('.tmp')
with tarfile.open(temporary,'w:gz',compresslevel=1) as archive:
    payload = json.dumps(catalog).encode()
    item = tarfile.TarInfo('data/thumbnails.json')
    item.size = len(payload)
    archive.addfile(item, io.BytesIO(payload))
    for variants in catalog.values():
        for key, url in variants.items():
            if key.isdigit():
                archive.add(site / url[1:], arcname='static' + url)
temporary.replace(destination)
print(len(catalog), 'drawings,', destination.stat().st_size, 'bytes')
