"""Verify every article and leaf of Cosmoglotta modern and IE-Munde, offline."""
from pathlib import Path
import json
from lxml import html
from PIL import Image

root=Path(__file__).resolve().parents[1]
site=root/'_site'
def data(f):return json.loads(f.read_bytes())
def doc(path):return html.fromstring((path/'index.html').read_text(encoding='utf8'))
def text(node):return ' '.join(node.text_content().split())

issues=data(root/'data/periodica.json')
content=data(root/'data/periodica_text.json')
calendar=doc(site/'annus')
assert len(calendar.xpath('//*[@class="calendar-issue"]'))==255
assert not set(calendar.xpath('//*[@class="calendar-issue"]/@href')) & {n['url'] for n in issues}
nav=data(site/'lectura/navigation.json')
for series,slug,expected in [('M','cosmoglotta-modern',range(327,339)),('I','ie-munde',range(1,12))]:
    group=[n for n in issues if n['series']==series]
    assert [int(n['number']) for n in group]==list(expected)
    assert [n['url'] for n in group]==doc(site/slug).xpath('//*[@class="swiss-line"]//li/a/@href')
    assert [n['id'] for n in group]==[n['id'] for n in nav if n['series']==series]

seen=set()
zones=articles=ocr=0
for item in issues:
    uid=item['id']
    base=site/item['url'].strip('/')
    primary=doc(site/item['path'].strip('/'))
    reader=doc(base)
    meta=data(base/'issue.json')
    assert meta['id']==uid and item['total']==len(meta['pages'])
    assert item['pdf'] in reader.xpath('//a/@href') and item['pdf'] in primary.xpath('//a/@href')
    if 'license' in item:assert item['license'] in reader.xpath('//a/@href')
    assert primary.xpath('//details[@class="contents"]//a/@href')==[
        '#'+('ocr-' if a['ocr'] else '')+a['id'] for a in content[uid]['articles']]
    for page in meta['pages']:
        assert page['scan'] not in seen,page
        seen.add(page['scan'])
        assert page['source'].startswith(item['pdf']+'#page=')
        for key in ['preview','scan']:
            with Image.open(site/page[key].lstrip('/')) as im:
                assert im.format=='WEBP'
                if key=='scan':assert im.size==(page['width'],page['height']) and im.width<im.height
                else: assert max(im.size)<=760
                im.verify()
    targets=set()
    for zone in data(base/'zones.json')['zones']:
        zones+=1
        (x,y),(r,_),(_,b),_=zone['points']
        assert 0<=x<r<=1000 and 0<=y<b<=1000
        targets.add(zone['article']+'/'+zone['page'])
    entries=data(base/'reading.json')
    assert {t for _,t in entries['text']+entries['ocr']}==targets,uid
    year=data(site/'sercha'/f"{item['year']}.json")
    hit=next(n for n in year if n['path']==item['path'])
    assert hit['reader']==entries and bool(hit['ocr'])==item['hasOCR']
    for a in content[uid]['articles']:
        articles+=1
        ocr+=a['ocr']
        ref=a['id']
        anchor=('ocr-' if a['ocr'] else '')+ref
        section=primary.get_element_by_id(anchor)
        source=reader.get_element_by_id(ref)
        for node in [section,source]:
            assert text(node[0])==a['title'],(uid,ref)
            assert [text(p) for p in node.xpath('./p[@data-view]')]==[b['text'] for b in a['blocks']],(uid,ref)
        for block in [a,*a['blocks']]:
            assert ref+'/p-'+str(block['view']) in targets,(uid,ref)
assert len(seen)==296
print(len(seen),'views,',articles-ocr,'PDF sections,',ocr,'OCR sections,',zones,'zones')
