"""Check the URLs exposed by Cecil, the Atom feeds and the responsive image files."""
import json
import re
from pathlib import Path
from urllib.parse import urlsplit, unquote
from xml.etree import ElementTree as ET
from html.parser import HTMLParser
from PIL import Image

site = Path(__file__).resolve().parents[1] / '_site'
sitemap = ET.parse(site / 'sitemap.xml')
locations = [node.text for node in sitemap.findall('{*}url/{*}loc')]
base = next(url for url in locations if urlsplit(url).path == '/')
assert len(locations) == len(set(locations))
assert all(url.startswith(base) for url in locations)
assert all(urlsplit(url).path == '/lectura/' or not urlsplit(url).path.startswith('/lectura/') for url in locations)
assert base + '404/' not in locations
assert all(base + f'salute-jonathan/capitul-{n}/' in locations for n in range(1,101))

class Metadata(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.fields = {}
        self.images = []
        self.feed(source)
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == 'img' and 'srcset' in values:
            self.images.append(values)
        if tag == 'link':
            key = values.get('rel')
            value = values.get('href')
        elif tag == 'meta':
            key = values.get('name') or values.get('property')
            value = values.get('content')
        else:
            return
        self.fields.setdefault(key, []).append(value)

def local(url):
    return site / unquote(urlsplit(url).path).lstrip('/')

for image in sitemap.findall('.//{*}image/{*}loc'):
    assert image.text.startswith(base) and local(image.text).is_file(), image.text
assert base + 'sitemap.xml' in (site / 'llms.txt').read_text(encoding='utf-8')
descriptions, variants, sheets = set(), set(), set()
for url in locations:
    page = local(url) / 'index.html'
    source = page.read_text(encoding='utf-8')
    full = '/salute-jonathan/capitul-' in url or url == base or url == base + 'biblioteca/'
    tags = Metadata(source if full else source.partition('</head>')[0])
    fields = tags.fields
    assert fields.get('canonical') == fields.get('og:url') == [url], url
    description, = fields['description']
    assert description and fields['og:description'] == [description], url
    assert fields['og:title'][0] and 'noindex' not in fields['robots'][0], url
    schema, = re.findall(r'<script type="application/ld\+json">(.*?)</script>',source)
    record = json.loads(schema)
    assert record['url'] == url and record['description'] == description, url
    assert record['name'] == fields['og:title'][0] and record['inLanguage'] == 'ie', url
    for part in record.get('mainEntity', {}).get('hasPart', []):
        assert part['url'].startswith(url + '#') and 'id="' + urlsplit(part['url']).fragment + '"' in source, part
    descriptions.add(description)
    for image in fields.get('og:image', []):
        assert image.startswith(base) and local(image).is_file(), (url,image)
    css, = fields['stylesheet']
    assert local(css).is_file(), css
    sheets.add(css)
    if full:
        assert tags.images, url
    elif 'srcset=' in source:
        tags = Metadata(source)
    for image in tags.images:
        assert image.get('sizes'), url
        for candidate in image['srcset'].split(','):
            path, size = candidate.split()
            if (path,size) in variants:
                continue
            with Image.open(local(path)) as im:
                assert size == str(im.width) + 'w', (path,size,im.width)
            variants.add((path,size))

assert len(descriptions) >= len(locations) * .98, len(descriptions)
assert len(variants) >= 850, len(variants)
for feed in site.rglob('atom.xml'):
    entries = ET.parse(feed).findall('{*}entry')
    assert entries, feed
    for item in entries:
        link = item.findtext('{*}id')
        assert link in locations, (feed,link)
        assert item.findtext('{*}updated') and item.findtext('{*}summary','').strip(), (feed,link)
    if feed == site / 'atom.xml':
        ids = [item.findtext('{*}id') for item in entries]
        assert len(ids) == len(set(ids)) and len(ids) >= 750, len(ids)
        print(len(ids), 'Atom entries')
print(len(locations), 'canonical pages,', len(descriptions), 'descriptions,', len(sheets), 'CSS bundles,', len(variants), 'image variants')
