"""Generate the thematic library from verified sources and cached page OCR."""
import hashlib,json,re,sys
from pathlib import Path
from urllib.parse import quote
from collections import Counter
if len(sys.argv)==1:sys.argv.extend(['sources/cache/biblioteca','.'])
from render_biblioteca import cache,root,uid,rotations
def read(f):return json.loads(f.read_bytes().decode('utf-8-sig'))
def save(path,data):
    f=root/path
    f.parent.mkdir(parents=True,exist_ok=True)
    f.write_text(data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
def norm(t):return ' '.join(re.sub(r'[\x00-\x1f]', ' ',t.replace('\xad','').replace('\x02','-')).split())
def clean(lines):
    return [s for line in lines if (s:=norm(line)) and any(c.isalnum() for c in s) and not re.search(r'(.)\1{7,}',s)]
def win(rec):
    raw=rec['lines']
    if raw and isinstance(raw[0],str):raw=[raw]
    for line in raw:
        if not line:continue
        words=line if isinstance(line[0],list) else [line]
        yield ' '.join(w[0] for w in words)
def recog(slug,i,embedded):
    prefix='rect-' if i in rotations.get(slug,[]) else ''
    key=f'{prefix}{slug}-{i:03}.json'
    raw=read(cache/'ocr'/key)
    native=clean(embedded.splitlines())
    lines=clean(win(raw))
    size=lambda a:sum(map(len,a))
    if native and (size(native)>50 or size(native)>=size(lines)*.6):
        return 'PDF',native
    second=cache/'tess'/key
    if second.exists():
        r=read(second)
        texts=clean(s for x,y,a,b,s,c,p in r['lines'] if c>=28)
        if slug=='lettres-in-occidental' and r['quality']<58 and size(lines)<250:
            return 'Facsimile',[]
        if r['quality']>=53 and size(texts)>size(lines)*.72:
            return 'Tesseract',texts
    if not lines or (slug=='lettres-in-occidental' and size(lines)<250):
        return 'Facsimile',[]
    return 'Windows OCR',lines

def paragraphs(lines,verse):
    if verse:return lines
    parts=[]
    for s in lines:
        if parts and parts[-1].endswith('-') and s[0].islower():
            parts[-1]=parts[-1][:-1]+s
        elif parts and len(parts[-1])>32 and len(parts[-1])<620 and not parts[-1].endswith(('.','!','?',':','»')) and (len(s)>19 or s[0].islower()):
            parts[-1]+=' '+s
        else:parts.append(s)
    return parts

def front(title,layout,code,period):
    return f'---\ntitle: {json.dumps(title,ensure_ascii=False)}\nlayout: {layout}\nissue_id: {code}\nseries_code: L\nperiod: {json.dumps(period,ensure_ascii=False)}\n---\n'

cat=read(root/'sources/annotations/biblioteca.json')
tree=read(cache/'tree.json')
assert tree['sha']==cat['revision']
files={t['path'][10:]:t['sha'] for t in tree['tree'] if t['path'].startswith('resources/') and t['type']=='blob'}
base='https://raw.githubusercontent.com/occidental-lang/occidental-lang.github.io/'+cat['revision']+'/resources/'
docs=[]
texts={}
manifest={}
counts=Counter()
for record in cat['books']:
    name=record['file']
    slug=uid(name)
    code='lib-'+slug
    title=record['title']
    theme=record['theme']
    period=record['credit']
    src=cache/'pdf'/name
    data=src.read_bytes()
    assert hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()==files[name]
    pdf=base+quote(name)
    raw=read(cache/'scans'/slug/'pages.json')
    pages=[];articles=[];zones=[]
    for i,(w,h,native) in enumerate(raw,1):
        method,lines=recog(slug,i,native)
        correction=record.get('captions',{}).get(str(i))
        if correction:
            method,lines='Manual',correction
        if i==1 and not lines:lines=[title,period];method='Notice'
        counts[method]+=1
        scan=f'/libres/{slug}/{i:03}'
        pages.append(dict(id=f'p-{i}',view=i,key=i,width=w,height=h,scan=scan+'.webp',preview=scan+'-s.webp',
                          source=pdf+f'#page={i}',label=f'Págine {i}',method=method))
        label=f'Págine {i}'
        if method=='Facsimile':label+=' · Facsimile'
        blocks=[dict(view=i,text=s) for s in paragraphs(lines,theme=='P' or slug in ('dansk-ordbog','lettres-in-occidental','li-astres-del-verne'))]
        articles.append(dict(id=f'art-{i}',view=i,title=label,authors=[],ocr=True,blocks=blocks,method=method))
        zones.append(dict(article=f'art-{i}',page=f'p-{i}',status='draft',points=[[10,10],[990,10],[990,990],[10,990]]))
    texts[code]=dict(pages=pages,articles=articles,zones=zones)
    status='Textu del PDF e OCR' if any(p['method']=='PDF' for p in pages) else 'OCR provisori'
    note=record.get('note','Li transcription es provisori. Ples comparar it con li facsimile.')
    doc=dict(id=code,number=slug,title=title,publication='Libres',collection='Libres e documentes',home='/biblioteca/',series='L',
             period=period,theme=theme,topic=cat['themes'][theme],url=f'/lectura/{code}/',path=f'/biblioteca/{slug}/',
             total=len(pages),cover='/libres/'+slug+'/cover.webp',status=status,notice=note,scan_provider='occidental-lang',
             scan='https://github.com/occidental-lang/occidental-lang.github.io/blob/'+cat['revision']+'/resources/'+quote(name),
             pdf=pdf,transcript=None)
    if 'other' in record:doc['other']='/lectura/lib-'+record['other']+'/'
    if 'extra' in record:
        extra=record['extra']
        doc['parallel']='/biblioteca/zalosti-textu/'
        rawtxt=(cache/'pdf'/extra).read_bytes()
        manifest[extra]={'reader':doc['parallel'],'blob':files[extra]}
        save('static/libres/Zalosti.txt','\n'.join(s.rstrip() for s in rawtxt.decode('utf-8-sig').splitlines()).rstrip()+'\n')
        save('data/parallel.json',[re.sub('</?b>','',s).split('\t',1) for s in rawtxt.decode('utf-8-sig').splitlines()])
        save('pages/biblioteca/zalosti-textu.md','---\ntitle: Žalosti · Textu bilingue\nlayout: parallel\n---\n')
    docs.append(doc)
    manifest[name]=dict(reader=doc['url'],pages=len(pages),blob=files[name],sha256=hashlib.sha256(data).hexdigest())
    for path,layout in [(doc['url'],'helvetia-reader'),(doc['path'],'bulletin')]:
        save('pages'+path.rstrip('/')+'.md',front(title,layout,code,period))
# The 40 periodical PDFs represent 37 distinct issues. Keep alternate scans accessible.
periodicals={}
cont=read(root/'sources/continuation.json')
for code,x in cont['issues'].items():
    if x['path'].startswith('resources/'):periodicals[code]=[Path(x['path']).name]
for path in cont['excluded']:
    name=Path(path).name
    if name.startswith('Cg'):code='cm'+re.search(r'\d{3}',name)[0]
    else:code={'Cosmoglotta_V_1958.pdf':'cg206','Cosmoglotta_I_1959.pdf':'cg208','Cosmoglotta_I_1960.pdf':'cg214'}[name]
    periodicals.setdefault(code,[]).append(name)
revues=[]
for issue in read(root/'data/continuation.json')+read(root/'data/periodica.json'):
    code=issue['id']
    if code not in periodicals:continue
    links=[]
    for name in periodicals[code]:
        manifest[name]={'reader':issue['url'],'blob':files[name]}
        links.append(base+quote(name))
    revues.append(dict(title=issue['title'],url=issue['url'],links=links))
assert len(manifest)==110 and set(manifest)==set(files) and len(revues)==37
save('sources/biblioteca.json',dict(revision=tree['sha'],files=manifest))
save('data/libres.json',docs)
save('data/libres_text.json',texts)
save('data/biblioteca.json',dict(themes=cat['themes'],revues=revues))
save('pages/biblioteca.md','---\ntitle: Libres e documentes\nlayout: biblioteca\n---\n')
print(len(docs),sum(counts.values()),counts)
