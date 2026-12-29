"""Verify every article and leaf of all the digital periodicals, offline."""
from pathlib import Path
import json
from lxml import html
from PIL import Image

root=Path(__file__).resolve().parents[1]
site=root/'_site'
def data(f):return json.loads(f.read_bytes())
def doc(path):return html.fromstring((path/'index.html').read_text(encoding='utf8'))
def text(node):return ' '.join(node.text_content().split())

extra=data(root/'data/continuation.json')
issues=extra+data(root/'data/periodica.json')
assert len(extra)==32 and len({i['id'] for i in issues})==58
sources=data(root/'sources/continuation.json')['issues']
assert set(sources)=={i['id'] for i in extra}
assert len({sources[i['id']]['sha256'] if i['id'] in sources else i['sha256'] for i in issues})==58
assert not {i['number'] for i in extra} & set(map(str,range(327,339)))
content={**data(root/'data/periodica_text.json'), **data(root/'data/continuation_text.json')}
revisions=data(root/'data/relectures.json')
for item in issues:
    if item['id'] in revisions:
        content[item['id']].update(revisions[item['id']])
        item.update(hasOCR=False,revised=True)
calendar=doc(site/'annus')
assert len(calendar.xpath('//*[@class="calendar-issue"]'))==255
assert not set(calendar.xpath('//*[@class="calendar-issue"]/@href')) & {n['url'] for n in issues}
nav=data(site/'lectura/navigation.json')
for series,slug,expected in [
    ('G','cosmoglotta-1951',[161,162,*range(184,190),*range(196,202),*range(203,216),266]),
    ('C','cosmoglotta-comunite',range(1,4)), ('M','cosmoglotta-modern',[309,318,319,*range(326,339)]),
    ('I','ie-munde',range(1,12))]:
    group=[n for n in issues if n['series']==series]
    if series=='M':group.sort(key=lambda i:i['date'])
    assert [int(n['number']) for n in group]==list(expected)
    assert [n['url'] for n in group]==doc(site/slug).xpath('//*[@class="swiss-line"]//li/a[starts-with(@href,"/lectura/")]/@href')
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
    if uid in ('cm309','cm318','cm319'):
        import hashlib
        assert hashlib.sha256((site/item['pdf'].lstrip('/')).read_bytes()).hexdigest()==item['sha256']
        assert len(meta['pages'])==8
        first=9 if uid=='cm318' else 1
        assert [p['label'] for p in meta['pages']]==[f'Págine {i}' for i in range(first,first+8)]
        order=[1,2,3,4,4,3,2,1] if uid=='cm309' else list(range(1,9))
        assert [p['source'] for p in meta['pages']]==[item['pdf']+'#page='+str(i) for i in order]
        with Image.open(site/item['thumbnail'].lstrip('/')) as thumb:assert thumb.width==288
    assert primary.xpath('//details[@class="contents"]//a/@href')==[
        '#'+('ocr-' if a['ocr'] else '')+a['id'] for a in content[uid]['articles']]
    if item['series']=='G':
        assert not item['hasOCR']
        for article in content[uid]['articles']:
            assert len(primary.xpath('//*[@id=$id]',id=article['id']))==1,(uid,article['id'])
        for view in range(1,item['total']+1):
            primary.get_element_by_id('ocr-art-'+str(view))
            reader.get_element_by_id('art-'+str(view))
        for page in content[uid]['pages']:
            primary.get_element_by_id('p-'+page['label'].split()[-1])
        for node in (primary,reader):
            for section in node.xpath('//section[@class="review-article"]'):
                assert not section.xpath('./p[@role="doc-footnote"]/following-sibling::*[not(@role="doc-footnote")]')
            if uid=='cg200':
                assert node.xpath('//*[@class="print-columns"]/div/h3/text()')==['INTERLINGUA','INTERLINGUE']
    if uid=='cg185':
        assert len(meta['articles'])==14 and not item['hasOCR']
        assert len(primary.xpath('//section[@class="review-article"]'))==14
        assert primary.xpath('//details[@class="page-index"]//a/@href')==[f'#p-{i}' for i in range(17,33)]
        for view in range(1,17):
            primary.get_element_by_id('p-'+str(view+16))
            primary.get_element_by_id('ocr-art-'+str(view))
        for alias,article in meta['aliases'].items():
            assert reader.get_element_by_id(alias).xpath('ancestor::section/@id')==[article]
        for doc185 in (primary,reader):
            assert len(doc185.xpath('//p[count(span[@data-scan-segment])=2]'))==8
            assert doc185.xpath('//p[@role="doc-footnote"]/parent::section/@id')==['art-8','art-11']
        for a in content[uid]['articles']:
            section=reader.get_element_by_id(a['id'])
            assert [text(p) for p in section.xpath('./p | ./h3')]==[b['text'] for b in a['blocks']]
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
            parts=[s for b in a['blocks'] for s in b.get('segments',[b])]
            nodes=node.xpath('.//p[@data-view] | .//h3[@data-view] | .//p/span[@data-scan-segment]')
            assert [(int(p.get('data-view')),text(p)) for p in nodes]==[(b['view'],' '.join(b['text'].split())) for b in parts],(uid,ref)
        for block in [a,*parts]:
            assert ref+'/p-'+str(block['view']) in targets,(uid,ref)
assert len(seen)==320+490 and len([p for p in seen if p.startswith('/continuation/')])==490
assert len(list((site/'continuation').glob('*/*.webp')))==980
assert len(data(site/'lectura/cg162/issue.json')['pages'])==16
assert content['cg187']['pages'][8]['label']=='Págine 58'
assert content['cg162']['pages'][6]['label']=='Informator · Págine 1'
by_id={x['id']:x for x in issues}
for group in data(root/'data/continuation_works.json').values():
    for work in group:
        issue=by_id[work['issue']]
        assert work['path']==issue['url'] and work['anchor'] in [a['id'] for a in content[issue['id']]['articles']]
print(len(seen),'views,',articles-ocr,'PDF sections,',ocr,'OCR sections,',zones,'zones')
