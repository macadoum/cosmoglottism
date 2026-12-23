from pathlib import Path
import pypdfium2 as pdf
from PIL import Image,ImageChops
import sys
v=Path(sys.argv[1])
root=Path(sys.argv[2])
for f in sorted((v/'pdf').glob('*.pdf'),key=lambda f:(f.stem!='cm334',f.name)):
    if f.stem.endswith('alt'):continue
    dest=root/'static/periodica'/f.stem
    dest.mkdir(parents=True,exist_ok=True)
    doc=pdf.PdfDocument(f)
    for n,p in enumerate(doc,1):
        if f.stem=='cm333' and n>8:break # The second set of eight printed pages duplicates the first.
        if f.stem=='cm330':
            # Six landscape PDF spreads, printed pages 17 to 28.
            spread=p.render(scale=3320/p.get_width()).to_pil().convert('RGB')
            w,h=spread.size
            for half in range(2):
                leaf=spread.crop((half*w//2,0,(half+1)*w//2,h))
                name=f'{2*n-1+half:03}'
                leaf.save(dest/(name+'.webp'),quality=84,method=3)
                leaf.thumbnail((570,760))
                leaf.save(dest/(name+'-s.webp'),quality=80,method=3)
            continue
        out=dest/f'{n:03}.webp'
        small=dest/f'{n:03}-s.webp'
        if small.exists() and out.exists():continue
        scale=1660/p.get_width()
        im=p.render(scale=scale).to_pil().convert('RGB')
        if f.stem=='cm334':
            (v/'scans/cm334').mkdir(exist_ok=True,parents=True)
            im.save(v/f'scans/cm334/{n:03}.jpg',quality=96)
        im.save(out,quality=84,method=3)
        im.thumbnail((570,760))
        im.save(small,quality=80,method=3)
    print(f.stem,len(doc),flush=True)
    doc.close()
