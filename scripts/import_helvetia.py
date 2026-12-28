"""Collate the two periodicals from cached ÖNB manifests, scans, PBworks HTML and local OCR."""
from pathlib import Path
from collections import defaultdict, Counter
import json,re,unicodedata as ud,sys
from lxml import html as dom
from PIL import Image
V=Path(sys.argv[1]) if len(sys.argv)>1 else Path('sources/cache/helvetia')
ROOT=Path(sys.argv[2]) if len(sys.argv)>2 else Path.cwd()
month='Januar Februar Marte April May Junio Julí August Septembre Octobre Novembre Decembre'.split()
def issues():
    yield 1928,11,6,'10265CB9',1,32
    yield 1928,12,7,'10265CB9',33,64
    for m in (2,5,6,7,8,9,11,12):
        yield 1929,m,m+7,f'e1e192900{50+(5 if m==6 else m)}',19 if m==6 else 1,18 if m==5 else None
    for y in range(1930,1934):
        for m in range(1,13,2):
            yield y,m,19+(y-1930)*12+m,f'e1e{y}00{50+m}',1,None

def read(f):return json.loads(f.read_bytes())
def put(f,data):
    f.parent.mkdir(exist_ok=True,parents=True)
    f.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
def norm(t):return ' '.join(t.split())
def fold(s):return re.sub('[^a-z0-9]','',ud.normalize('NFKD',s.lower()))
def lines(k,n):
    j=read(V/'ocr'/f'{k}-{n:03}.json')
    groups=j['lines'] or []
    if groups and isinstance(groups[0],str):groups=[groups]
    groups=[[l] if isinstance(l[0],str) else l for l in groups if l]
    data=[]
    for group in groups:
        t=norm(' '.join(w[0] for w in group))
        x=round(1000*min(w[1] for w in group)/j['width'])
        y=round(1000*min(w[2] for w in group)/j['height'])
        if x<35 and len(t)<10 or not fold(t) or len(t)<2:continue
        data.append((y,x,t))
    return data

# When PBworks provides headings as ordinary paragraphs, use their zero-based positions.
titles={1:{8,10,18,22,35,40,45,53,65,69,77,86,96,102,116,129,135,144,155,164,183,230,237,251,254,275,278,283,294,306,317,335,354,364,371,377,382,386,392,396,401,411,416},
        2:{9,19,32,49,61,68,74,80,86,88,90,98,113,123,127,134,144,155},
        14:{13,29,37,44,48}}
first=[0,8,9,8,7,4,3,10,15,16,14,21,11,10,13]
def pb(i):
    f=V/'pb'/f'{i:02}.html'
    tree=dom.fromstring(f.read_text(encoding='utf8'))
    root=tree.get_element_by_id('wikipage-inner')
    url=tree.xpath('//link[@rel="canonical"]/@href')[0].replace('http://','https://')
    parts=[]
    for el in root:
        if el.tag=='table':
            text='\n'.join('  ·  '.join(norm(cell.text_content()) for cell in row.xpath('./td|./th')) for row in el.xpath('.//tr'))
        else:
            for br in el.xpath('.//br'):br.tail='\n'+(br.tail or '')
            text=el.text_content()
        for line in text.splitlines() if i==13 else [text]:
            chunks=[norm(s) for s in line.splitlines() if norm(s)]
            if chunks:parts.append(chunks)
    blocks=[]
    for idx,ls in enumerate(parts):
        if i==14 and idx==51:continue # page 77 is only a marker, the transcription stops immediately before it.
        for j,s in enumerate(ls):
            heading=(not j and idx in titles.get(i,set())) or (idx>=first[i] and s.startswith('##') and len(s)<145 and s not in ['###de'] and not (i==3 and idx in [103,104]))
            t=s.lstrip('#').strip() if s.startswith('#') else s
            if re.fullmatch(r'[-=* _–—]{2,}',t) or not t:continue
            if re.fullmatch(r'[-–—]\s*\d+\s*[-–—]',t):continue
            blocks.append(dict(index=idx,s=t,heading=heading))
    return url,blocks

# Match short substrings in order, constrained to nondecreasing page positions.
# Every text block remains in its original order, even a weak or missing OCR match.
def align(blocks,scans):
    index=defaultdict(list)
    for p,rows in enumerate(scans):
        for y,x,line in rows:
            t=fold(line)
            for i in range(len(t)-6):index[t[i:i+7]].append((p,y))
    costs=[0]*len(scans);trace=[]
    for b in blocks:
        votes=Counter()
        t=fold(b['s'])
        for i in range(0,len(t)-6,2):
            m=index.get(t[i:i+7],())
            if 0<len(m)<9:
                for p,y in m:votes[p,y]+=1/len(m)
        scores=Counter()
        for (p,y),w in votes.items():scores[p]+=w
        best=-1e9;at=0;steps=[];new=[]
        for p,c in enumerate(costs):
            if c>=best:best=c;at=p
            steps.append(at);new.append(best+min(30,scores[p]))
        trace.append(steps);costs=new
        b['votes']=votes
    p=max(range(len(costs)),key=costs.__getitem__)
    for b,steps in zip(reversed(blocks),reversed(trace)):
        rows=[(y,w) for (a,y),w in b.pop('votes').items() if a==p]
        b['view']=p+1
        b['y']=min((y for y,w in rows if w>=1.5),default=None)
        p=steps[p]
    blocks[0].update(view=1,y=45)
    prev=0
    for pos,b in enumerate(blocks):
        if b['heading'] and b['y'] is None:
            later=next((x for x in blocks[pos+1:pos+7] if x['y'] is not None),None)
            if later:
                b['view']=later['view'];b['y']=max(25,later['y']-35)
        if pos and b['view']<prev:b['view']=prev
        prev=b['view']
    return blocks

# Handwritten pages in December are not reliably recognized by Windows OCR.
manual={19:(3,125),191:(19,76),193:(19,78),200:(19,345),210:(19,725),
        217:(21,70),220:(21,132),222:(21,308),228:(21,550),233:(21,795),
        238:(22,92),255:(23,157),256:(23,230),263:(23,645),266:(23,772),
        269:(24,175),271:(24,238),280:(24,455),286:(24,690),292:(25,55),
        293:(25,114),295:(25,262),299:(25,565),304:(26,118),305:(26,158),
        309:(26,395),313:(26,780),316:(27,118)}
signed={(1,53):'Ric Berger',(1,164):'Ric Berger',(1,237):'Ric Berger',(2,32):'Ric Berger',
        (2,113):'Henri Nidecker',(3,101):'Prof. Augustin Levanzin',(4,147):'Henri Nidecker',
        (10,68):'Henri Nidecker',(11,159):'Henri Nidecker',(11,188):'Henri Nidecker',
        (13,38):'Ric Berger'}
opening={15:'Avis a nor letores',16:'Abonnamentes por 1931',19:'Dr. Gustav Grossmann por Occidental',
         20:'Li litteres apostrofat',21:'Li «Historie del lingue international»',
         22:'Historie del lingue international',24:'Un nov ovre de sr. Creux',
         25:'Propaganda',26:'Funere',27:'Abonnament 1933',28:'Russia',
         31:'Tre important',34:'Fusion de «Helvetia» con «Cosmoglotta»'}
def article(key,title,n,y,author='',ocr=False):
    return dict(id=key,title=title,view=n,y=y,authors=[author] if author else [],ocr=ocr,blocks=[])

def editorial(i,scans):
    url,blocks=pb(i)
    align(blocks,scans)
    parts=[]
    for b in blocks:
        idx=b['index']
        if i==3 and idx in (99,100):continue # Links to untranscribed Ladin leaves
        if i==7 and 35<=idx<=44:
            b['view']=6
            if idx==38:b['y']=515
        if i==2 and (19<=idx<32 or 191<=idx<316):
            start=max(k for k in manual if k<=idx)
            b['view'],b['y']=manual[start]
        s=b['s'].replace('## ','').replace('**','').strip()
        if not s:continue
        if not parts or b['heading'] and (i,idx)!=(6,3):
            key='art-'+str(idx)
            if any(a['id']==key for a in parts):key+='-'+str(len(parts))
            parts.append(article(key,s,b['view'],b['y'],signed.get((i,idx),'')))
        else:
            item=dict(view=b['view'],text=s)
            marked=b['s'].replace('## ','').strip()
            if '**' in marked and marked.count('**')%2==0:
                item['runs']=marked.split('**')
            if re.match(r'^-{1,3} ',s):item['dash']=True
            if re.match(r'^(?:--- )?(?:Ric Berger|Dr\. Henri Nidecker|Trad\.|Ex Cosmoglotta|Li administration|De Henri Nidecker|Prof\. Augustin Levanzin)',s) and len(s)<90:
                item['signature']=True
            parts[-1]['blocks'].append(item)
    return url,parts

def machine(i,n,rows):
    title=opening.get(i) if n==3 else None
    a=article('art-ocr-'+str(n),f'Image {n}'+(' · '+title if title else ''),n,40,ocr=True)
    paragraphs=[]
    if i==34 and n==3:
        paragraphs.append('Post un existentie de 5 1/2 annus, Helvetia termina per ti numero su carriera independent. Noi ne va expresser melancolic pensas pri ti eveniment pro que de ti fusion va surtir un organ mensual, artisticmen presentat e vivent.')
        rows=[r for r in rows if r[0]>435]
    line=''
    prev=0
    for y,x,t in rows:
        if x<35 and len(t)<18:continue
        if line and (y-prev>39 or (x>=145 and y-prev>12 and len(line)>80) or len(line)>850):
            paragraphs.append(line)
            line=''
        if line.endswith(('-','—','­')) and t[0].islower():
            line=line[:-1]+t
        else:line=norm(line+' '+t)
        prev=y
    if line:paragraphs.append(line)
    a['blocks']=[dict(view=n,text=t) for t in paragraphs]
    return a

def annotate(articles):
    # Clip each section to the next start. Leave untranscribed leaves unmarked.
    per=defaultdict(list)
    for a in articles:
        for v in sorted({a['view'],*(b['view'] for b in a['blocks'])}):per[v].append(a)
    for v,items in per.items():
        prev=0
        for j,a in enumerate(items):
            raw=a['y'] if a['view']==v else 35
            y=min(965-(len(items)-j)*35,max(prev+35,(raw or (50+j*900//len(items)))-12))
            a['top']=y
            prev=y
        for j,a in enumerate(items):
            x,r=53,950
            y=a.pop('top')
            end=items[j+1]['top']-2 if j+1<len(items) else 959
            if v==19 and a['id']=='art-191' and a['title'].startswith('Ínresistibil'):
                r,end=376,675
            if v==19 and a['id'] in ['art-193','art-200'] and a['title'].startswith(('Historic loc','Li coclare')):x=380
            yield dict(article=a['id'],page='p-'+str(v),status='draft',points=[[x,y],[r,y],[r,end],[x,end]])

def generate():
    records=[];works=defaultdict(list);bulletins={}
    for i,(year,m,no,key,start,end) in enumerate(issues(),1):
        date=f'{year}-{m:02}'
        uid='h'+date.replace('-','')
        manifest=read(V/'iiif'/(key+'.json'))
        pages=[];scans=[]
        for n,canvas in enumerate(manifest['items'][start-1:end],1):
            leaf=start+n-1
            base=f'/helvetia/{key}/{leaf:03}'
            image=canvas['items'][0]['items'][0]['body']['id']
            with Image.open(V/'scans'/key/f'{leaf:03}.jpg') as im:w,h=im.size
            pages.append(dict(view=n,key=n,id='p-'+str(n),label='Image '+str(n),width=w,height=h,
                              scan=base+'.webp',preview=base+'-s.webp',source=image))
            scans.append(lines(key,leaf))
        double=year>=1930 or (year==1929 and m==9)
        period=month[m-1]+('–'+month[m] if double else '')+' '+str(year)
        number=str(no)+(f'/{no+1}' if double else '')
        publication='Svissia' if year==1928 else 'Helvetia'
        title=publication+' · Nr '+number
        url,articles=editorial(i,scans) if i<=14 else (None,[])
        covered={v for a in articles for v in [a['view'],*(b['view'] for b in a['blocks'])]}
        for n,rows in enumerate(scans,1):
            if n not in covered and len(fold(' '.join(t for _,_,t in rows)))>=100:
                articles.append(machine(i,n,rows))
        zones=list(annotate(articles))
        hasOCR=any(a['ocr'] for a in articles)
        status='PBworks + OCR' if url and hasOCR else 'PBworks' if url else 'OCR provisori'
        notice='Li zones es aproximativ.'
        if hasOCR:notice+=' Li textu per OCR es provisori. Ples verificar it in li facsimile.'
        if i==14:notice+=' Li transcription de PBworks fini sur págine 76.'
        if i==28:notice+=' Li date in li cap (image 3) es 1933. Li catalog del ÖNB indica 1932.'
        rec=dict(id=uid,title=title,period=period,year=year,number=number,publication=publication,
                 series='H',date=date+'-01',path='/helvetia/nr-'+date+'/',url='/lectura/'+uid+'/',
                 cover=pages[2 if i==1 else 0]['preview'],total=len(pages),transcript=url,
                 scan=manifest['homepage'][0]['id'],iiif=manifest['id'],
                 scan_provider='Österreichische Nationalbibliothek',notice=notice,status=status,hasOCR=hasOCR)
        records.append(rec)
        bulletins[uid]=dict(pages=pages,zones=zones,articles=articles)
        for a in articles:
            del a['y']
            for name in a['authors']:
                slug=re.sub('[^a-z]+','-',name.lower())
                works[slug].append(dict(year=year,code=title,kind='bulletin',issue=uid,signed=('Trad. '+name if (i,a['id']) in [(10,'art-68'),(11,'art-159')] else name),
                                       anchor=a['id'],path=rec['url'],title=a['title']))
        for path,layout in [(rec['path'],'bulletin'),(rec['url'],'helvetia-reader')]:
            f=ROOT/'pages'/(path.strip('/')+'.md')
            f.parent.mkdir(exist_ok=True,parents=True)
            f.write_text(f'---\ntitle: "{title} · {period}"\nlayout: {layout}\nissue_id: {uid}\nseries_code: H\nnumber: "{number}"\nperiod: "{period}"\n---\n',encoding='utf8',newline='\n')
        print(uid,number,len(pages),len(articles),status,[a['view'] for a in articles if a['ocr']] if url else '')
    from review_helvetia import revise
    for record in records:
        revise(record,bulletins[record['id']])
    put(ROOT/'data/helvetia.json',records)
    put(ROOT/'data/bulletins.json',bulletins)
    put(ROOT/'data/helvetia_works.json',works)

if __name__=='__main__':generate()
