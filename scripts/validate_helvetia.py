"""Check both Helvetia views, the catalogue boundary and every scan/search target."""
from pathlib import Path
import json
from lxml import html
from PIL import Image

root=Path(__file__).resolve().parents[1]
site=root/'_site'
def data(f):return json.loads(f.read_bytes())
def doc(path):return html.fromstring((path/'index.html').read_text(encoding='utf8'))
def text(node):return ' '.join(node.text_content().split())

issues=data(root/'data/helvetia.json')
bulletins=data(root/'data/bulletins.json')
assert len(issues)==len(bulletins)==34
assert len(doc(site/'annus').xpath('//*[@class="calendar-issue"]'))==255
assert not doc(site/'annus').xpath('//*[@class="calendar-issue" and starts-with(@href,"/lectura/h")]')
assert doc(site/'helvetia').xpath('//*[@class="swiss-line"]//li/a/@href')==[i['url'] for i in issues]
seen=set()
zones=articles=ocr=0
for item in issues:
    uid=item['id']
    base=site/item['url'].strip('/')
    primary=doc(site/item['path'].strip('/'))
    reader=doc(base)
    meta=data(base/'issue.json')
    assert meta['id']==uid and item['total']==len(meta['pages'])
    for page in meta['pages']:
        assert page['source'] not in seen,page
        seen.add(page['source'])
        for key in ['preview','scan']:
            with Image.open(site/page[key].lstrip('/')) as im:
                assert im.format=='WEBP'
                if key=='scan':assert im.size==(page['width'],page['height'])
                else: assert max(im.size)<=525
                im.verify()
    targets=set()
    for zone in data(base/'zones.json')['zones']:
        zones+=1
        (x,y),(r,_),(_,b),_=zone['points']
        assert 0<=x<r<=1000 and 0<=y<b<=1000
        targets.add(zone['article']+'/'+zone['page'])
    entries=data(base/'reading.json')
    for target in entries['text']+entries['ocr']:assert target[1] in targets,(uid,target)
    for a in bulletins[uid]['articles']:
        articles+=1
        ocr+=a['ocr']
        ref=a['id']
        anchor=('ocr-' if a['ocr'] else '')+ref
        section=primary.get_element_by_id(anchor)
        source=reader.get_element_by_id(ref)
        for node in [section,source]:
            assert text(node[0])==a['title'],(uid,ref)
            for marker in node.xpath('.//sup[@data-edition]'):
                marker.drop_tree()
            assert [text(p) for p in node.xpath('.//p[@data-view or span[@data-scan-segment]]|.//h3[@data-view]')]==[' '.join(b['text'].split()) for b in a['blocks']],(uid,ref)
        for block in [a,*a['blocks']]:
            assert ref+'/p-'+str(block['view']) in targets,(uid,ref)
assert len(seen)==883
print(len(seen),'views,',articles-ocr,'edited sections,',ocr,'OCR sections,',zones,'zones')
