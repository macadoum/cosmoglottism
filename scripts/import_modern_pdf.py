"""Merge three reviewed PDF/OCR editions without reimporting other periodicals."""
from pathlib import Path
import hashlib
import json
from PIL import Image

IDS = ('cm309', 'cm318', 'cm319')


def read(path):
    return json.loads(path.read_bytes())


def put(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2)+'\n', encoding='utf8', newline='\n')


def merge(root):
    data = root / 'data'
    sources = root / 'sources' / 'annotations'
    catalog = [r for r in read(data/'periodica.json') if r['id'] not in IDS]
    texts = read(data/'periodica_text.json')
    works = read(data/'periodica_works.json')
    for records in works.values():
        records[:] = [r for r in records if r['issue'] not in IDS]
    authors = read(data/'periodica_authors.json')
    known = {a['slug'] for a in authors + read(data/'autores.json') + read(data/'continuation_authors.json')}
    media = {}
    for uid in IDS:
        src = read(sources/(uid+'.json'))
        n, year, month = src['number'], src['year'], src['month']
        assert uid == f'cm{n}' and len(src['originalPages']) == 8
        folder = root/'static'/'periodica'/uid
        pdf = f'/periodica/{uid}/original.pdf'
        assert hashlib.sha256((folder/'original.pdf').read_bytes()).hexdigest() == src['sha256']
        for f in sorted(folder.iterdir()):
            media['/periodica/'+uid+'/'+f.name] = hashlib.sha1(f.read_bytes()).hexdigest()
        title = 'Cosmoglotta · Nr '+str(n)
        period = ('Julí–Decembre ' if month == 7 else 'Januar–Junio ')+str(year)
        pages, articles, zones = [], [], []
        for view, number in enumerate(src['originalPages'], 1):
            stem = f'/periodica/{uid}/{view:03}'
            with Image.open(folder/f'{view:03}.webp') as im:
                w,h = im.size
            pages.append(dict(id=f'p-{view}',view=view,key=view,width=w,height=h,
                              scan=stem+'.webp',preview=stem+'-s.webp',
                              label=f"Págine {view+src['first']-1}",source=pdf+f'#page={number}'))
        path = f'/cosmoglotta-modern/nr-{n}/'
        url = f'/lectura/{uid}/'
        notice = 'Textu del PDF completat per OCR e comparat con li facsimile.'
        if n == 309:
            notice += ' Li quar duplic págines es separat e ordinat de 1 a 8.'
        with Image.open(folder/'001-s.webp') as preview:
            preview_width = preview.width
        record = dict(id=uid,number=str(n),scan=pdf,pdf=pdf,sha256=src['sha256'],
                      series='M',publication='Cosmoglotta',collection='Cosmoglotta modern',
                      home='/cosmoglotta-modern/',year=year,date=f'{year}-{month:02}-01',
                      title=title,period=period,status='PDF + OCR reviset',notice=notice,
                      path=path,url=url,total=len(pages),cover=pages[0]['preview'],
                      thumbnail=f'/periodica/{uid}/cover.webp',previewWidth=preview_width,scan_provider='Interlingue-Union',
                      transcript=None,hasOCR=False)
        catalog.append(record)
        for i, part in enumerate(src['articles'],1):
            aid = f'art-{i}'
            blocks = []
            for key, paragraphs in part['pages'].items():
                view = int(key)
                x,y,r,b = part['regions'].get(key,[45,65,957,909])
                assert 1 <= view <= 8 and 0 <= x < r <= 1000 and 0 <= y < b <= 1000
                zones.append(dict(article=aid,page=f'p-{view}',status='reviewed',
                                  points=[[x,y],[r,y],[r,b],[x,b]]))
                for line in paragraphs:
                    assert line.strip() == line and line
                    block = dict(view=view,text=line)
                    if line.startswith('- '):
                        block['dash'] = True
                    if line in ('we','Sebastian Hartwig','Hannes Marmsoler','trad. de R. B.',
                                'Traductet de Thomas Schmidt') or line.startswith(('Fonte:','NeuroReport,')):
                        block['signature'] = True
                    blocks.append(block)
            articles.append(dict(id=aid,title=part['title'],authors=list(part['credits'].values()),
                                 view=blocks[0]['view'],ocr=False,blocks=blocks))
            for slug, signed in part['credits'].items():
                if slug not in known:
                    authors.append(dict(slug=slug,name=signed,letter=signed.split()[-1][0],works=[]))
                    known.add(slug)
                works.setdefault(slug,[]).append(dict(year=year,code=title,series='M',kind='bulletin',
                    issue=uid,signed=signed,anchor=aid,path=url,title=part['title']))
        assert {z['page'] for z in zones} == {p['id'] for p in pages}
        texts[uid] = dict(pages=pages,articles=articles,zones=zones)
        for dest, layout in [(path,'bulletin'),(url,'helvetia-reader')]:
            page = root/'pages'/(dest.strip('/')+'.md')
            page.write_text(f'---\ntitle: "{title} · {period}"\nlayout: {layout}\nissue_id: {uid}\n'
                            f'series_code: M\nnumber: "{n}"\nperiod: "{period}"\n---\n',
                            encoding='utf8',newline='\n')
    catalog.sort(key=lambda i:(i['series']=='M',int(i['number'])))
    put(data/'periodica.json',catalog)
    put(data/'periodica_text.json',texts)
    put(data/'periodica_authors.json',authors)
    put(data/'periodica_works.json',works)
    put(root/'sources/periodica_medias.json',media)


if __name__ == '__main__':
    merge(Path(__file__).resolve().parents[1])
