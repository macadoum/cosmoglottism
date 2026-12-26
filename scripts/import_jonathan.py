"""Rebuild the annotated reader from the saved Wikibooks & Commons pages."""
from pathlib import Path
import re, json, sys, os, shutil
from lxml import html, etree
from hashlib import sha256
from urllib.parse import unquote,quote
from PIL import Image

root=Path(__file__).resolve().parents[1]
cache=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'sources/cache/jonathan'
def save(path,text):
    dest=root/path
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(text,encoding='utf8',newline='\n')
def data(path,obj):save(path,json.dumps(obj,ensure_ascii=False,indent=2)+'\n')
def normal(s):return ' '.join(s.split())
def plain(s):return normal(html.fragment_fromstring(s,create_parent='div').text_content()) if s else ''
def commons(x):return 'https://commons.wikimedia.org/wiki/File:'+quote(x)
def digest(b):return sha256(b).hexdigest()

metadata={}
for f in cache.glob('meta*.json'):
    for item in json.loads(f.read_bytes())['query']['pages'].values():
        key=item['title'][5:].replace(' ','_')
        metadata[key]={k:v['value'] for k,v in item['imageinfo'][0]['extmetadata'].items()}

credits={'Aquavit_linie.jpg':'Vadakkan','Human_skin_structure.jpg':'XenonR',
         'Pectoralis_major.png':'Chrizz','Scar_(xndr).jpg':'Svdmolen',
         'Garden_bench_001.jpg':'JFPerry~commonswiki','Water_splashes_001.jpg':'Omegatron',
         'R-algebra2.png':'Blotwell','Cathedrale-saint-etienne-metz-de-place-prefecture.jpg':'Tertulien'}
audio,images=json.loads((cache/'files.json').read_bytes())
files={}
for name,src in images.items():
    meta=metadata[name]
    blob=cache/'img'/digest(name.encode())
    with Image.open(blob) as im:
        w,h=im.size
        ext={'PNG':'png','JPEG':'jpg','GIF':'gif'}[im.format]
        im.verify()
    raw=blob.read_bytes()
    path='/jonathan/img/'+digest(name.encode())[:16]+'.'+ext
    dst=root/('static'+path)
    dst.parent.mkdir(parents=True,exist_ok=True)
    dst.write_bytes(raw)
    author=plain(meta.get('Artist')) or credits.get(name,'')
    if not author and '_Wellcome_' in name:author='Wellcome Collection'
    license=meta['LicenseShortName']
    assert author or license.lower()=='public domain',name
    link=meta.get('LicenseUrl',commons(name)).replace('http://','https://')
    assert link.startswith('https://'),link
    files[name]=dict(path=path,w=w,h=h,source=commons(name),original=src,sha256=digest(raw),
                     author=author,attribution=plain(meta.get('Attribution')),license=license,link=link)

def clean(el):
    for sub in el.iter():
        assert sub.tag in 'p br b i ul li div blockquote table tbody caption th td tr h2 h3 h4 span small figcaption'.split(),sub.tag
        sub.attrib.clear()
    etree.strip_tags(el,'span')
    return html.tostring(el,encoding='unicode',with_tail=False)

def illustration(el):
    name=unquote(el.xpath('.//a[.//img]/@href')[0].split('File:')[1])
    cap=el.xpath('./figcaption|./div[@class="gallerytext"]')[0]
    cap.tag='div'
    return dict(name=name,caption=clean(cap),**files[name])

durations=json.loads((root/'sources/jonathan_audio.json').read_bytes())
book=[]
manifest=[]
for n in range(1,101):
    source=(cache/f'{n}.html').read_text(encoding='utf8')
    doc=html.fromstring(source)
    page=doc.xpath('//*[contains(@class,"mw-parser-output")]')[0]
    rev=re.search(r'"wgRevisionId":(\d+)',source)[1]
    audiofile=audio[str(n)]
    name=audiofile['file']
    assert plain(metadata[name]['Artist'])=='Mithridates'
    assert metadata[name]['LicenseShortName']=='CC BY-SA 4.0'
    assert int(re.search(r'(\d+)\.og[ga]$',name)[1])==n
    assert page.xpath('.//audio/@data-mwtitle')==[name]
    nav=page.xpath('./p')[0]
    assert 'Contenete' in nav.text_content()
    gallery=[]
    sections=[]
    for el in page:
        if not isinstance(el.tag,str) or el.tag=='meta' or el is nav or (el.tag=='table' and el.get('class')!='wikitable'):continue
        if el.tag=='figure':
            gallery.append(illustration(el))
            continue
        if el.tag=='ul' and 'gallery' in el.get('class',''):
            gallery.extend(illustration(pic) for pic in el.xpath('./li'))
            continue
        if el.tag=='div':
            el=el[0]
            if el.tag=='h2':
                sections.append(dict(title=normal(el.text_content()),body=[]))
                continue
        if el.tag=='p' and not normal(el.text_content()):continue
        sections[-1]['body'].append(clean(el))
    # The first chapter uses only the six captioned drawings.
    if n==1 and gallery[-1]['name']=='Speech_bubble.svg' and not plain(gallery[-1]['caption']):
        gallery.pop()
    for section in sections:section['body']='\n'.join(section['body'])
    story=sections[0]
    title=story['title'].split(' (')[0]
    excerpt=normal(html.fragment_fromstring(story['body'],create_parent=True).text_content())
    assert len(excerpt)>200
    excerpt=excerpt[:86].rsplit(' ',1)[0].rstrip('.,;:–-')+'…'
    track=durations[str(n)]
    assert abs(track['length']-audiofile['seconds'])<2
    assert digest((root/f'static/jonathan/audio/{n:03}.mp3').read_bytes())==track['sha256']
    secs=int(track['length'])
    url=f'https://en.wikibooks.org/wiki/Salute,_Jonathan!/Capitul_{n}'
    entry=dict(n=n,title=title,excerpt=excerpt,duration=f'{secs//60}:{secs%60:02}',path=f'/salute-jonathan/capitul-{n}/',
               recording=commons(name),audio=f'/jonathan/audio/{n:03}.mp3',fallback=audiofile['mp3'],source=url,
               revision='https://en.wikibooks.org/w/index.php?oldid='+rev,sections=sections,pictures=gallery)
    book.append(entry)
    manifest.append(dict(chapter=n,url=url,revision=rev,html_sha256=digest(source.encode()),**audiofile))
    save(f'pages/salute-jonathan/capitul-{n}.md',f'---\ntitle: "Salute, Jonathan! · Capitul {n}"\nlayout: jonathan\nchapter: {n}\n---\n')
data('sources/jonathan.json',dict(chapters=manifest,images=files))
data('data/jonathan.json',book)
print(len(book),'chapters,',sum(len(c['pictures']) for c in book),'figures,',sum(len(c['sections']) for c in book),'sections')
