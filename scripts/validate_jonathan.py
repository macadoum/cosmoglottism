"""Validate chapters against the generated edition, and optionally the original Wikibooks cache."""
from pathlib import Path
from lxml import html
from hashlib import sha256
from PIL import Image
import sys,json,re

root=Path(__file__).resolve().parents[1]
site=root/'_site'
def data(rel):return json.loads((root/rel).read_bytes())
def page(f):return html.fromstring(f.read_text(encoding='utf8'))
def text(el):return ' '.join(el.text_content().split())
def norm(el):return ''.join(el.text_content().split())
chapters=data('data/jonathan.json')
drawings=data('data/jonathan_drawings.json')
manifest=data('sources/jonathan.json')
search=data('_site/jonathan/search.json')
home=page(site/'salute-jonathan/index.html')
assert len(search)==len(chapters)==len(manifest['chapters'])==100
assert home.xpath('//ol[@class="chapters"]/li/a/@href')==[c['path'] for c in chapters]
audio=set()
images=set()
for n,c in enumerate(chapters,1):
    doc=page(site/c['path'].strip('/')/'index.html')
    assert c['n']==n and doc.xpath('//audio//source/@src')==[c['audio'],c['fallback']]
    file=site/c['audio'].strip('/')
    blob=file.read_bytes()
    assert blob[:3]==b'ID3' and len(blob)>100000
    checksum=sha256(blob).hexdigest()
    assert checksum==data('sources/jonathan_audio.json')[str(n)]['sha256']
    audio.add(checksum)
    assert c['source']+'?action=history' in doc.xpath('//a/@href') and c['revision'] in doc.xpath('//a/@href')
    assert search[n-1]
    sections=doc.xpath('//article/section')
    assert len(sections)==len(c['sections'])
    for j,(el,s) in enumerate(zip(sections,c['sections'])):
        expected=(s['title'] if j else '')+html.fragment_fromstring(s['body'],create_parent=True).text_content()
        assert norm(el)==''.join(expected.split()),(n,j)
    pics=doc.xpath('//figure')
    assert len(pics)==len(c['pictures'])
    local=drawings.get(str(n))
    if local:
        assert len(local)==len(pics)
        assert not doc.xpath('//figure//details')
    for el,p in zip(pics,local or c['pictures']):
        assert el.xpath('.//img/@src')==[p['path']]
        if local:
            assert el.xpath('.//a/@href')==[p['path']]
            assert p['alt'] and el.xpath('.//img/@alt')==[p['alt']]
            assert 'CC0-1.0' in (site/p['path'].strip('/')).with_name('CC0.txt').read_text(encoding='utf8')
        else:
            assert p['source'] in el.xpath('.//a/@href') and p['license'] in text(el)
        img=site/p['path'].strip('/')
        assert sha256(img.read_bytes()).hexdigest()==p['sha256']
        with Image.open(img) as im: im.verify()
        images.add(p['path'])
    if len(sys.argv)>1:
        orig=page(Path(sys.argv[1])/f'{n}.html').xpath('//*[contains(@class,"mw-parser-output")]')[0]
        body=orig.xpath('./p[position()>1]|./div/h2|./div/h3|./div/h4|./blockquote|./table[@class="wikitable"]|./ul[not(@class)]')
        assert ''.join(map(norm,body))==''.join(c['sections'][0]['title'].split())+''.join(map(norm,sections)),n
        caps=orig.xpath('./figure/figcaption|./ul/li/div[@class="gallerytext"]')
        if n==1 and not norm(caps[-1]): caps.pop()
        assert [norm(x) for x in caps]==[norm(x) for x in doc.xpath('//figcaption')],n
assert len(audio)==100 and len(images)==424
print(len(audio),'audio files,',len(images),'distinct illustrations,',len(search),'indexed chapters')
