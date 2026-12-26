"""Second OCR pass for the printed issues using Tesseract 5 and tessdata_fast/fra."""
import os,sys,time,json,threading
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
    api.SetRectangle(49,33,w-94,h-66)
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
with ThreadPoolExecutor(2) as pool:
    for n in [*range(184,190),*range(196,202),*range(203,216),266]:
        if len(sys.argv)>3 and 'cg'+str(n)!=sys.argv[3]:continue
        folder=cache/'scans'/f'cg{n}'
        limit=time.time()+1800
        while not (folder/'ready').exists():
            if time.time()>limit:raise RuntimeError(n)
            time.sleep(2)
        list(pool.map(scan,sorted(folder.glob('*.jpg'))))
        print(n,len(list(out.glob('*.json'))),flush=True)
