"""Import the preserved Narod editions. Never execute or publish the host's raw HTML."""
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO
from hashlib import sha256, sha1
from base64 import b64decode
import json
import re
from lxml import html
from PIL import Image
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'sources/narod'
PUBLIC = ROOT / 'static/narod'
PERIODS = {
    '289': ('Estive',6), '290': ('Autun',9), '291': ('Januar–marte',1),
    '292': ('April–junio',4), '294': ('Octobre–decembre',10),
    '295': ('Januar–junio',1), '296': ('Julí–septembre',7),
    '298': ('Januar–marte',1), '299': ('April–junio',4), '300': ('Julí–decembre',7),
    '301': ('Januar–april',1), '302': ('May–august',5), '302A': ('May–august',5)
}
BASE = 'https://cosmoglotta.narod.ru/'
TAGS = set('article p b font table tbody tr td div a hr strong em img br i dir span u'.split())
ATTRS = set('align size width height cellpadding cellspacing border valign id href src alt'.split())


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data, bytes):
        path.write_bytes(data)
    else:
        text = data if isinstance(data, str) else json.dumps(data, ensure_ascii=False, indent=2)+'\n'
        path.write_text(text, encoding='utf8', newline='\n')


def norm(node):
    return ' '.join(node.text_content().split())


def image(data):
    with Image.open(BytesIO(data)) as im:
        im.load()
        assert im.format in ('JPEG','GIF')
        name = sha256(data).hexdigest()[:20] + ('.jpg' if im.format=='JPEG' else '.gif')
    save(PUBLIC/name, data)
    return '/narod/'+name


def transcription(raw, offline, images):
    # The host adds UTF-8 advertising outside the original Windows-1252 document.
    original = raw.split(b'<!-- copyright')[0].split(b'</script>')[-1]
    reference = html.fromstring(original.decode('cp1252')).find('body')
    article, = html.fromstring(offline.decode('utf8')).xpath('//article')
    assert norm(reference) == norm(article)
    toc = []
    for tag in article.iter():
        assert tag.tag in TAGS
        for key in list(tag.attrib):
            if key not in ATTRS:
                del tag.attrib[key]
        if tag.tag=='img':
            photo = b64decode(tag.get('src').split(',',1)[1], validate=True)
            assert sha256(photo).digest() in images
            tag.set('src',image(photo))
            tag.set('loading','lazy')
        else:
            assert 'src' not in tag.attrib
        if tag.get('id'):
            assert re.fullmatch('[a-z0-9]+',tag.get('id'))
            tag.set('id','art-'+tag.get('id'))
        href = tag.get('href')
        if href:
            assert tag.tag=='a'
            if href.startswith('#'):
                target='art-'+href[1:]
                tag.set('href','#'+target)
                toc.append(dict(anchor=target,title=norm(tag)))
            else:
                assert href.startswith(('https://','http://','mailto:'))
    assert {t['anchor'] for t in toc} == set(article.xpath('.//@id'))
    assert len(toc)==len(article.xpath('.//@id'))
    assert len(reference.xpath('.//img'))==len(article.xpath('.//img'))
    return html.tostring(article,encoding='unicode',method='html'),toc


def generate():
    editions, texts = [], {}
    with ZipFile(SOURCE/'Sources-Narod.zip') as archive, ZipFile(PUBLIC/'collection.zip') as offline:
        manifest = offline.read('inventaire.json')
        assert archive.read('inventaire.json')==manifest
        save(SOURCE/'inventaire.json',manifest)
        info = json.loads(manifest)
        assert info['origine']==BASE
        assert [x['numero'] for x in info['numeros']]==list(PERIODS)
        images = set()
        for key, desc in info['sources'].items():
            data = archive.read('sources/'+key)
            assert sha256(data).hexdigest()==desc['sha256']
            if 'image' in desc:
                if key=='Cg292/dalai_lama.jpg':
                    data=data.lstrip(b'\0')
                images.add(sha256(data).digest())
        for item in info['numeros']:
            n=item['numero']
            slug=n.lower()
            period,month=PERIODS[n]
            year=int(item['periode'][-4:])
            source=item['source']
            assert source.startswith(BASE)
            uid='cm'+slug
            path='/cosmoglotta-modern/nr-'+slug+'/'
            title='Cosmoglotta · '+('Suplement 302A' if n=='302A' else 'Nr '+n)
            issue=dict(id=uid,number=n,publication='Cosmoglotta',series='M',year=year,
                       period=f'{period} {year}',date=f'{year}-{month:02}-01',title=title,
                       path=path,url=path,source=source,cover=image(archive.read('sources/'+item['couverture'])))
            doc=offline.read(item['lecture'])
            assert sha256(doc).hexdigest()==item['sha256']
            if item['format']=='HTML':
                texts[uid],toc=transcription(archive.read('sources/'+source[len(BASE):]),doc,images)
                issue.update(transcript=source,contents=toc,status='Textu web')
            else:
                assert n in ('291','294','295','296')
                scans=[]
                pdf=PdfReader(BytesIO(doc))
                assert len(pdf.pages)==len(item['scans'])==8
                for page,key in zip(pdf.pages,item['scans']):
                    ob,=page['/Resources']['/XObject'].values()
                    jpeg=archive.read('sources/'+key)
                    assert ob.get_object()._data==jpeg
                    scans.append(image(jpeg))
                filename='cg'+n+'.pdf'
                save(PUBLIC/filename,doc)
                issue.update(pdf='/narod/'+filename,scans=scans,status='8 págines · PDF')
            editions.append(issue)
            save(ROOT/'pages'/(path.strip('/')+'.md'),
                 f'---\ntitle: "{title} · {issue["period"]}"\nlayout: narod\nissue_id: {uid}\n---\n')
    save(ROOT/'data/narod.json',editions)
    save(ROOT/'data/narod_text.json',texts)
    files={}
    for path in sorted(PUBLIC.iterdir()):
        assert re.fullmatch(r'(?:[a-f0-9]{20}\.(?:jpg|gif)|cg(?:291|294|295|296)\.pdf|collection\.zip)',path.name)
        data = path.read_bytes()
        files['/narod/'+path.name]=sha1(data).hexdigest()
    save(SOURCE/'medias.json',files)
    print(len(editions),'editions,',len(texts),'transcriptions,',len(files),'assets')


if __name__=='__main__':
    generate()
