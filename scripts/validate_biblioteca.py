"""Offline integrity checks for all library documents, OCR blocks and source links."""
from pathlib import Path
import json
from PIL import Image
from lxml import html
from collections import Counter

root=Path(__file__).resolve().parents[1]
site=root/'_site'
def data(path):return json.loads(path.read_bytes())
def doc(path):return html.fromstring((path/'index.html').read_text(encoding='utf8'))
library=doc(site/'biblioteca')
books=data(root/'data/libres.json')
content=data(root/'data/libres_text.json')
index=data(site/'libres/search.json')
manifest=data(root/'sources/biblioteca.json')['files']
assert len(manifest)==110
assert all((site/m['reader'].strip('/')/'index.html').is_file() for m in manifest.values())
assert len(books)==len(content)==len(index)==69
assert set(library.xpath('//li/@data-book'))==set(content)==set(index)
digital=data(root/'data/ne_alinome.json')
assert len(digital)==6
texts=data(root/'data/ie_munde_libres.json')
assert not set(texts).intersection(set(content)|set(digital))
assert len({entry['sha256'] for entry in texts.values()})==len(texts)
standalone={key for key,book in digital.items() if book['standalone']} | set(texts)
assert set(library.xpath('//li/@data-digital'))==standalone
assert len(library.xpath('//li[@data-ebook-meta]'))==len(digital)+len(texts)
for key,entry in texts.items():
    assert key==entry['id'] and entry['total']>1
    card,=library.xpath('//li[@data-digital=$key]',key=key)
    assert 'Textus in Interlingue' in card.get('data-ebook-meta')
    assert card.xpath('.//h3/text()')==[entry['title']]
    assert card.xpath('./small/text()')==[str(entry['total'])+' págines']
    assert card.xpath('.//a/@href')==[entry['pdf'],entry['pdf'],entry['source']]
for key,entry in digital.items():
    cards=library.xpath('//li[@data-digital=$key or @data-book=$key]',key=key)
    assert len(cards)==1 and entry['title'] in cards[0].get('data-ebook-meta')
    assert cards[0].xpath('.//a[contains(@href,".zip")]/@href')==[entry['archive']]
    assert entry['archive'].endswith('_v'+entry['version']+'.zip')
    if not entry['standalone']:
        original=next(b for b in books if b['id']==key)
        assert entry['archive'] in doc(site/original['path'].strip('/')).xpath('//a/@href')
supplement=data(root/'data/cg317.json')
assert library.xpath('//a[@href="#revues"]/small/text()')==['38']
assert library.xpath('//*[@id="cg317"]/a/@href')==['/cosmoglotta-modern/#annu-2014',supplement['pdf']]
section=doc(site/'cosmoglotta-modern').get_element_by_id('annu-2014')
assert section.xpath('.//a/@href')==[supplement['source'],supplement['pdf']]+[
    supplement['pdf']+'#page='+str(item['page']) for item in supplement['contents']]
assert all(1<=item['page']<=supplement['total'] for item in supplement['contents'])
assert len(library.xpath('//section[@id="revues"]//li'))==37
assert len(library.xpath('//section[@id="revues"]//a[contains(@href,"raw.githubusercontent.com")]'))==40
assert len(set(i['theme'] for i in books))==7
assert len(doc(site/'biblioteca/zalosti-textu').xpath('//tbody/tr'))==len(data(root/'data/parallel.json'))
assert (site/'libres/Zalosti.txt').read_bytes()==(root/'static/libres/Zalosti.txt').read_bytes()
assert [item['id'] for item in data(site/'lectura/navigation.json') if item['series']=='L']==[item['id'] for item in books]
revised=data(root/'data/relectures.json')
methods=Counter()
for book in books:
    code=book['id']
    base=site/book['url'].strip('/')
    meta=data(base/'issue.json')
    scan=doc(base)
    reading=doc(site/book['path'].strip('/'))
    routes=data(base/'reading.json')['ocr']
    zones=data(base/'zones.json')['zones']
    assert book['pdf'] in scan.xpath('//a/@href') and book['pdf'] in reading.xpath('//a/@href')
    assert book['url'] in library.xpath('//a/@href')
    if code in revised:
        text=data(base/'reading.json')['text']
        assert meta['revised'] and text and not routes
        assert len(meta['pages'])==len(index[code])==book['total']
        assert {k for _,k in text}=={z['article']+'/'+z['page'] for z in zones}
        for a in revised[code]['articles']:
            for node in [scan.get_element_by_id(a['id']),reading.get_element_by_id(a['id'])]:
                assert node.xpath('./h2')[0].text_content()==a['title']
        for p in meta['pages']:
            methods[p['method']]+=1
            reading.get_element_by_id('ocr-art-'+str(p['view']))
            assert p['source']==book['pdf']+'#page='+str(p['view'])
            for kind in ['scan','preview']:
                with Image.open(site/p[kind][1:]) as im:
                    if kind=='scan':assert im.size==(p['width'],p['height'])
                    assert im.format=='WEBP'
                    im.verify()
        with Image.open(site/book['cover'][1:]) as im:im.verify()
        continue
    assert len(meta['pages'])==len(zones)==len(routes)==len(index[code])==book['total']
    with Image.open(site/book['cover'][1:]) as im:im.verify()
    for i,(p,a,z,route) in enumerate(zip(meta['pages'],content[code]['articles'],zones,routes),1):
        for kind in ['scan','preview']:
            with Image.open(site/p[kind][1:]) as im:
                if kind=='scan':assert im.size==(p['width'],p['height'])
                assert im.format=='WEBP'
                im.verify()
        methods[p['method']]+=1
        assert p['view']==a['view']==i and z['page']==p['id'] and z['article']==a['id']
        assert route[1]==a['id']+'/'+p['id'] and p['source']==book['pdf']+f'#page={i}'
        for node in [scan.get_element_by_id(a['id']),reading.get_element_by_id('ocr-'+a['id'])]:
            assert [b.text_content() for b in node.xpath('./p[@data-view]')]==[b['text'] for b in a['blocks']],(code,i)
assert sum(methods.values())==1623
assert len(list((site/'libres').rglob('*.webp')))==3315
print('Library verified:',len(manifest),'sources,',len(books),'books,',methods)
