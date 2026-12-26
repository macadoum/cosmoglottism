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
assert home.xpath('//ol[@class="chapters"]/li/@id')==[f'grup-{i}' for i in range(1,101,10)]
assert set(drawings)<=set(map(str,range(1,101))) and len(drawings['1'])==6
cc0='https://creativecommons.org/publicdomain/zero/1.0/'
def marks(el):
    return [(e.tag,norm(e)) for e in el.iterdescendants('b','i','strong','em','sup','sub')]
def anchors(doc):
    ids=doc.xpath('//@id')
    for href in doc.xpath('//a[starts-with(@href,"#")]/@href'):
        if len(href)>1: assert ids.count(href[1:])==1,href
anchors(home)
audio=set()
images=[]
expected_paths=[]
checksums=data('sources/jonathan_audio.json')
for n,c in enumerate(chapters,1):
    doc=page(site/c['path'].strip('/')/'index.html')
    anchors(doc)
    assert doc.xpath('//nav[@class="turn"]/a/@href')==(
        ([chapters[n-2]['path']] if n>1 else [])+['/salute-jonathan/']+
        ([chapters[n]['path']] if n<100 else [])),n
    assert doc.xpath('//nav[@class="chapter-nav"]/a/@href')==[
        href for href in doc.xpath('//nav[@class="turn"]/a/@href') if href!='/salute-jonathan/'],n
    assert f"/salute-jonathan/#grup-{(n-1)//10*10+1}" in doc.xpath('//a/@href')
    assert c['n']==n and doc.xpath('//audio//source/@src')==[c['audio'],c['fallback']]
    file=site/c['audio'].strip('/')
    blob=file.read_bytes()
    assert blob[:3]==b'ID3' and len(blob)>100000
    checksum=sha256(blob).hexdigest()
    assert checksum==checksums[str(n)]['sha256']
    audio.add(checksum)
    assert c['source']+'?action=history' in doc.xpath('//a/@href') and c['revision'] in doc.xpath('//a/@href')
    assert search[n-1]
    sections=doc.xpath('//article/section')
    assert len(sections)==len(c['sections'])
    for j,(el,s) in enumerate(zip(sections,c['sections'])):
        fragment=html.fragment_fromstring(s['body'],create_parent=True)
        expected=(s['title'] if j else '')+fragment.text_content()
        assert norm(el)==''.join(expected.split()),(n,j)
        assert marks(el)==marks(fragment),(n,j)
    icons=doc.xpath('//article/section/h2[normalize-space(.)="Di:"]/img[@class="di-icon"]')
    assert len(icons)==len(doc.xpath('//img[@class="di-icon"]'))==int(n<=4),n
    if icons:
        icon=icons[0]
        assert icon.get('src')=='/jonathan/dessins/comun/di.webp' and icon.get('alt')==''
        assert not icon.xpath('ancestor::a|ancestor::button') and int(icon.get('width'))<=48
    pics=doc.xpath('//figure')
    # The uncaptioned speech bubble was the final source image in chapters 2–4.
    bubble=c['pictures'][-1]['name']=='Speech_bubble.svg'
    if bubble:
        pics.append(icon.getparent())
    assert len(pics)==len(c['pictures'])
    local=drawings.get(str(n))
    if local is not None:
        assert len(local)==len(pics)
        assert not doc.xpath('//figure//details')
        if n>1: assert doc.xpath('//footer[contains(@class,"book-sources")]//a/@href').count(cc0)==1
    expected_paths.extend(p['path'] for p in (local or c['pictures']))
    for pos,(el,p,source) in enumerate(zip(pics,local or c['pictures'],c['pictures']),1):
        is_icon=source['name']=='Speech_bubble.svg'
        original=html.fragment_fromstring(source['caption'],create_parent=True)
        assert el.xpath('.//img/@src')==[p['path']]
        if is_icon:
            assert not text(original) and not marks(original) and el.tag=='h2'
        else:
            cap,=el.xpath('./figcaption')
            assert (text(cap),marks(cap))==(text(original),marks(original)),(n,pos)
            assert el.xpath('.//img/@width')==[str(source['w'])]
            if local:
                assert el.xpath('./button[@class="illustration"][@aria-haspopup="dialog"]/img')
                assert not el.xpath('.//a[img]')
                assert p['alt'] and el.xpath('.//img/@alt')==[p['alt']]
        if local:
            license_text=(site/p['path'].strip('/')).with_name('CC0.txt').read_text(encoding='utf8')
            assert 'SPDX-License-Identifier: CC0-1.0' in license_text and cc0 in license_text
        else:
            assert p['source'] in el.xpath('.//a/@href') and p['license'] in text(el)
        img=site/p['path'].strip('/')
        assert sha256(img.read_bytes()).hexdigest()==p['sha256']
        with Image.open(img) as im:
            if local and n>1:
                assert im.format=='WEBP' and p['height']==round(source['w']*im.height/im.width),(n,pos)
                if is_icon:
                    assert int(icon.get('height'))==round(int(icon.get('width'))*im.height/im.width)
                else:
                    assert el.xpath('.//img/@height')==[str(p['height'])]
            im.verify()
        images.extend(el.xpath('.//img/@src'))
    if len(sys.argv)>1:
        orig=page(Path(sys.argv[1])/f'{n}.html').xpath('//*[contains(@class,"mw-parser-output")]')[0]
        body=orig.xpath('./p[position()>1]|./div/h2|./div/h3|./div/h4|./blockquote|./table[@class="wikitable"]|./ul[not(@class)]')
        assert ''.join(map(norm,body))==''.join(c['sections'][0]['title'].split())+''.join(map(norm,sections)),n
        caps=orig.xpath('./figure/figcaption|./ul/li/div[@class="gallerytext"]')
        if n==1 or bubble:
            assert not norm(caps.pop())
        assert [norm(x) for x in caps]==[norm(x) for x in doc.xpath('//figcaption')],n
assert len(audio)==100 and len(images)==len(expected_paths)==429
assert images==expected_paths and set(images)==set(expected_paths)
print(len(audio),'audio files,',len(images),'source positions,',len(set(images)),'distinct illustrations,',len(search),'indexed chapters')
