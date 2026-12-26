"""Render each document for OCR and for the static reader."""
from pathlib import Path
import pypdfium2 as pdf
from PIL import Image
import sys,json,time,re,unicodedata
cache,root=map(Path,sys.argv[1:3])
def uid(name):
    key=unicodedata.normalize("NFKD",Path(name).stem).encode("ascii","ignore").decode()
    return re.sub('[^a-z0-9]+','-',key.lower()).strip('-')
def names():
    return [t['path'][10:] for t in json.loads((cache/'tree.json').read_bytes())['tree'] if t['path'].startswith('resources/') and t['path'].endswith('.pdf') and not re.match('resources/(Cosmoglotta_|Cg_?3)',t['path'])]
rotations=json.loads((root/'sources/annotations/biblioteca_rotation.json').read_text(encoding='utf-8-sig'))
def render(name):
    code=uid(name)
    src=cache/'pdf'/name
    if not src.exists():raise FileNotFoundError(name)
    doc=pdf.PdfDocument(src)
    raw=cache/'scans'/code
    out=root/'static/libres'/code
    for d in (out,raw):d.mkdir(parents=True,exist_ok=True)
    records=[]
    for i,p in enumerate(doc,1):
        stem=f'{i:03}'
        size=p.get_size()
        scale=min(1640/size[0],2200/size[1]) if size[1]>=size[0] else min(2360/size[0],1800/size[1])
        img=out/(stem+'.webp')
        text=p.get_textpage().get_text_bounded()
        angle=270 if i in rotations.get(code,[]) else 0
        jpgdir=(cache/'scans'/('rect-'+code)) if angle else raw
        jpgdir.mkdir(exist_ok=True,parents=True)
        jpg=jpgdir/(stem+'.jpg')
        refresh=not (img.exists() and jpg.exists() and (i>1 or (out/'cover.webp').exists()))
        if refresh:
            im=p.render(scale=scale,rotation=angle).to_pil().convert('RGB')
            im.save(jpg,quality=88)
            im.save(img,quality=81,method=2)
            if i==1:
                im.thumbnail((380,510))
                im.save(out/'cover.webp',quality=84)
        with Image.open(img) as im:
            records.append([*im.size,text])
            small=out/(stem+'-s.webp')
            if refresh or not small.exists():
                im.thumbnail((610,740))
                im.save(small,quality=78,method=2)
        p.close()
    (raw/'pages.json').write_text(json.dumps(records))
    if code in rotations:(cache/'scans'/('rect-'+code)/'ready').write_text('ok')
    print(code,len(records),sum(len(t) for w,h,t in records),flush=True)
    doc.close()
if __name__=='__main__':
    files=names()
    assert len(set(map(uid,files)))==len(files)
    files.sort(key=lambda name:uid(name) not in rotations)
    for name in files[int(sys.argv[3])::2] if len(sys.argv)>3 else files:
        render(name)
