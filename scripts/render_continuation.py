"""Render the verified supplementary issues and prepare the OCR input."""
from pathlib import Path
import pypdfium2 as pdf
from PIL import Image
import json,sys,hashlib
cache=Path(sys.argv[1])
root=Path(sys.argv[2])
def names():
    for n in [161,162,*range(184,190),*range(196,202),*range(203,216),266]:
        name='1957_I' if n==196 else '1955_'+['I','II','III','IV','V','VI'][n-184] if 184<=n<=189 else n
        yield 'cg'+str(n),'Cosmoglotta_'+str(name)+'.pdf'
    yield 'cm326','Cg_326_2020.pdf'
    for n in range(1,4):yield 'cc'+str(n),f'Cosmoglotta_Comunite_{n}.pdf'
if __name__=='__main__':
    for uid,name in names():
        if len(sys.argv)>3 and uid!=sys.argv[3]:continue
        doc=pdf.PdfDocument(cache/'pdf'/name)
        out=root/'static/continuation'/uid
        raw=cache/'scans'/uid
        for d in (out,raw):d.mkdir(parents=True,exist_ok=True)
        for i,p in enumerate(doc,1):
            stem=f'{i:03}'
            if (out/(stem+'-s.webp')).exists() and (raw/(stem+'.jpg')).exists():continue
            im=p.render(scale=1660/p.get_width()).to_pil().convert('RGB')
            im.save(raw/(stem+'.jpg'),quality=96)
            im.save(out/(stem+'.webp'),quality=84,method=3)
            im.thumbnail((570,760))
            im.save(out/(stem+'-s.webp'),quality=80,method=3)
        print(uid,len(doc),flush=True)
        (raw/'ready').write_text(str(len(doc)))
        doc.close()
