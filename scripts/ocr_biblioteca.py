"""Second OCR pass for the printed books using Tesseract 5 and tessdata_fast/fra."""
import os,sys,json,threading
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
os.environ['OMP_THREAD_LIMIT']='1'
import tesserocr as t
cache=Path(sys.argv[1])
model=sys.argv[2]
thread=threading.local()
out=cache/'tess'
out.mkdir(exist_ok=True,parents=True)
def scan(f):
    dst=out/(f.parent.name+'-'+f.stem+'.json')
    if dst.exists():return
    if not hasattr(thread,'engine'):
        thread.engine=t.PyTessBaseAPI(path=model,lang='fra')
    api=thread.engine
    im=Image.open(f).convert('L')
    w,h=im.size
    api.SetImage(im)
    api.SetRectangle(10,10,w-20,h-20)
    api.Recognize()
    iterator=api.GetIterator()
    lines=[]
    if iterator:
        for line in t.iterate_level(iterator,t.RIL.TEXTLINE):
            try:
                s=line.GetUTF8Text(t.RIL.TEXTLINE).strip()
                x,y,r,b=line.BoundingBox(t.RIL.TEXTLINE)
                if s:lines.append([x,y,r,b,s,round(line.Confidence(t.RIL.TEXTLINE)),line.IsAtBeginningOf(t.RIL.PARA)])
            except RuntimeError:continue
    dst.write_text(json.dumps(dict(width=w,height=h,lines=lines,quality=api.MeanTextConf()),ensure_ascii=False),encoding='utf8')
def files():
    for folder in sorted((cache/'scans').glob('*/pages.json')):
        raw=json.loads(folder.read_bytes())
        if sum(len(page[2]) for page in raw)>500:continue
        for n in range(1,len(raw)+1):
            f=folder.parent/f'{n:03}.jpg'
            rect=folder.parent.parent/('rect-'+folder.parent.name)/f.name
            yield rect if rect.exists() else f
with ThreadPoolExecutor(2) as pool:
    for i,_ in enumerate(pool.map(scan,files())):
        if i%50==0:print(i,flush=True)
