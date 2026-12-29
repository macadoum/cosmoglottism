"""Import the additional Cosmoglotta facsimiles. Never regenerate the earlier collections."""
from pathlib import Path
import sys,json,re,hashlib,unicodedata
from collections import defaultdict, Counter
from statistics import median
from PIL import Image
import pypdfium2 as pdf

root=Path(__file__).resolve().parents[1]
cache=Path(sys.argv[1]) if len(sys.argv)>1 else root/'sources/cache/continuation'
def read(p):return json.loads(p.read_bytes())
def write(p,d):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
def norm(s):return ' '.join(s.split())
def fold(s):return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s.lower()))

def windows(f):
    result=[]
    for row in read(f)['lines']:
        if not row:continue
        if isinstance(row[0],str):row=[row]
        s=norm(' '.join(t[0] for t in row))
        result.append((min(t[1] for t in row),min(t[2] for t in row),max(t[1]+t[3] for t in row),max(t[2]+t[4] for t in row),s))
    return result

def rows_for(uid,j):
    name=f'{uid}-{j:03}.json'
    win=windows(cache/'ocr'/name)
    tess=cache/'tess'/name
    if not tess.exists():
        assert uid in ('cg161','cg162','cm326') or uid.startswith('cc'),name
        if uid=='cm326' and j==1:
            win.sort(key=lambda t:(t[0]>1160 and 670<t[1]<1860,t[1],t[0]))
        return 'Windows OCR',win
    doc=read(tess)
    raw=doc['lines']
    # Page curl can break the start of a line into unrelated fragments.
    # Retain the first OCR when Tesseract loses text or breaks up the columns.
    def chars(lines):return sum(len(row[4]) for row in lines)
    if ((j>1 and sum(row[5]<68 for row in raw[:10])>=2 and chars(win)>.87*chars(raw))
        or name in ('cg197-002.json','cg199-010.json','cg210-002.json')
        or doc['quality']<72 or chars(raw)<.91*chars(win)
        or len(raw)>1.29*len(win) or (len(raw)>14 and sum(len(r[4])<13 for r in raw)>.24*len(raw))):
        return 'Windows OCR',win
    lines=[(x,y,r,b,norm(s)) for x,y,r,b,s,q,_ in raw if q>20 or len(s)>7]
    return 'Tesseract',lines

def masthead(n,period,year):
    if n in (161,162):
        return ['COSMOGLOTTA · OFICIAL ORGAN MENSUAL DEL INTERLINGUE-UNION',
                'Redaction e Administration : INTERLINGUE-INSTITUTE, CHESEAUX s/Lausanne, Svissia',
                'Expedition: INTERLINGUE-SERVICIE WINTERTHUR, Svissia',
                'Abonnament annual : 1 ex. : sviss Fr. 8.—, 3 ex. : Fr. 14.—, 5 ex. : Fr. 20.—',
                f'30-im annu · {period} {year} · Nr A.{n}']
    result=['COSMOGLOTTA · ORGAN OFICIAL DEL INTERLINGUE-UNION']
    if n==266:
        result.extend(['Redaction: A. Matejka, 8, Av. Léopold Robert, CH-2300 La Chaux-de-Fonds, Svissia',
                'Administration: Interlingue-Institute CH-1033 Cheseaux, Svissia',
                'Abonnament annual : 1 ex. : sviss Fr. 8.—, 3 ex. : Fr. 12.—, 5 ex. : Fr. 15.—'])
    else:
        result.extend(['Redaction: '+('Interlingue-Institute, CHESEAUX s/Lausanne, Svissia' if n<205 else
                'A. Matejka, 8, Av. Léop. Robert, LA CHAUX-DE-FONDS, Svissia'),
                'Administration: Interlingue-Centrale ST. GALLEN 7, Svissia',
                'Abonnament annual : 1 ex. : sviss Fr. 5.—, 3 ex. : Fr. 9.—, 5 ex. : Fr. 13.—'])
    return result+[f'{year-1921}-im annu · {period} {year} · Nró {n}']

def cover(n,year,period,rows):
    # Boundaries were checked on the scanned title pages at 1660 pixels wide.
    top={161:790,162:790,184:692,185:655,186:692,187:755,188:753,189:795,196:1000,197:766,
         198:810,199:764,200:766,201:802,203:813,204:817,205:785,206:795,207:800,208:750,
         209:765,210:755,211:792,212:795,213:800,214:790,215:790,266:765}
    body=[r for r in rows if r[1]>=top[n]]
    head=masthead(n,period,year)
    if n==196:
        head.append('CONTENETE: K. Hamburger: Dr. Joseph Condrau. — International incontra del interlinguistes in 1958. — A. Matejka: Li splittre e li trave. — Decision che li Europa-Consilie. — R.S.: Un paradoxe, li cargo-avion minu custosi quam li nave por transportes. — Construire: Li hom nu crea li materie. — Jitka Zverionová: Li autun. — P. Nikolaus Scheeb: Okay. — Cronica. — Catalog del Interlingue-litteratura. — Cosmoglotta 1957.')
    if n==201:
        head.append('CONTENETE: W. Pl.: Li Capricorn. — Kurt Hamburger: Utopie e realitá. — Bibliografie. — Cronica. — Index.')
        body=[r for r in body if r[1]>920]
    if n==203:
        head.append('CONTENETE: K. Hamburger: Li Säntis. — Cosmoglotta: Edgar De Wahl in Memoriam. — Li Problema del Regul De Wahl. — A. Matejka H. Homolka: Prof. Dr. Albert Debrunner. — Bibliografie.')
        body=[r for r in body if r[1]>980]
    return head,body

def paragraphs(rows,folio,uid):
    if not rows:return []
    left=median(t[0] for t in rows)
    right=median(t[2] for t in rows)
    height=median(t[3]-t[1] for t in rows)
    out=[]
    prev=None
    for x,y,r,b,text in rows:
        s=norm(text)
        if not s or (y>1920 and re.sub('[^0-9]','',s)==str(folio) and not re.search('[a-zA-Z]',s)):continue
        if y>2120 and len(s)<5 and not any(l.isalpha() for l in s):continue
        if not any(l.isalnum() for l in s) and len(s)>6:continue
        head=s.isupper() and len(s)>5
        if prev:
            px,py,pr,pb,ph=prev
            wrap=out[-1].endswith(('-','‐','\xad')) or (uid in ('cg161','cg162') and out[-1].endswith('—'))
            if wrap and s[0].islower() and y>=py-10 and not head:
                out[-1]=out[-1][:-1]+s
            elif (head or ph or y<py-20 or y-pb>height*.55 or x>left+55
                  or pr<right-95 or abs(px-x)>460 or len(out[-1])>950):
                out.append(s)
            else:out[-1]+=' '+s
        else:out.append(s)
        prev=x,y,r,b,head
    return out

def digital(page):
    # The body text of Comunité is born digital. Its fonts encode line-end
    # hyphens as U+0002 or U+2010. The image-only pages still require OCR.
    lines=page.get_textpage().get_text_bounded().splitlines()
    result=[]
    for line in lines:
        s=norm(line)
        if not s:continue
        if result and result[-1].endswith(('\x02','‐','\xad')):
            result[-1]=result[-1][:-1]+s
        elif (result and len(s)>9 and len(result[-1])>12 and len(result[-1])<550
              and not result[-1].endswith(('.','!','?',':','…')) and s[0].islower()):
            result[-1]+=' '+s
        else:result.append(s)
    return [s.replace('\x02','-') for s in result]

gaps={161:[43],186:[47],187:[57,59,63],189:[95]}
def metadata(uid):
    n=int(uid[2:])
    if uid.startswith('cc'):
        year,month,label={1:(2025,10,'Octobre'),2:(2026,4,'April'),3:(2026,12,'Decembre')}[n]
        return year,month,label,'C','Cosmoglotta Comunité','cosmoglotta-comunite'
    if n==326:return 2020,1,'Januar–Decembre','M','Cosmoglotta modern','cosmoglotta-modern'
    if n==266:year,month,label=1972,1,'Januar–Marte'
    elif n<184:year,month,label=1951,n-158,('Marte' if n==161 else 'April')
    else:
        year=1955+(n-184)//6
        m=(n-184)%6
        month=m*2+1
        label=['Januar–Februar','Marte–April','May–Junio','Julí–August','Septembre–Octobre','Novembre–Decembre'][m]
    return year,month,label,'G','Cosmoglotta 1951–1972','cosmoglotta-1951'

def folios(uid,total):
    n=int(uid[2:])
    if n==162:return [*range(45,51),1,2,3,4,*range(51,57)]
    base=29 if n==161 else 1 if n>=266 or n<161 else 1+16*((n-184)%6)
    return [v for v in range(base,base+total+len(gaps.get(n,[]))) if v not in gaps.get(n,[])]

titles=defaultdict(dict)
for line in (root/'sources/annotations/continuation.txt').read_text(encoding='utf-8-sig').splitlines():
    if not line:continue
    if not line[0].isdigit():key=line
    else:
        view,_,rest=line.partition(' ')
        titles[key][int(view)]=rest.split('|')

edits=read(root/'sources/annotations/continuation_corrections.json')
manifest=read(root/'sources/continuation.json')
repo='occidental-lang/occidental-lang.github.io'
works=defaultdict(list)
people={}
aliases={'A. Matejka':'Alphonse Matejka','E. de Wahl':'Edgar de Wahl','L. M. de Guesnet':'Louis-Marie de Guesnet',
         'Jaroslav Podobsky':'Jaroslav Podobský','J. Podobsky':'Jaroslav Podobský','K. Feder':'Kurt Feder',
         'Dr G. Morin':'Dr. G. Morin','Dr C. H. Pollog':'Dr. C. H. Pollog'}
existing={p['slug'] for name in ['autores','periodica_authors'] for p in read(root/'data'/(name+'.json'))}
def register(signed,item,title,anchor):
    name=signed.removeprefix('Trad. ')
    name=aliases.get(name,name)
    slug=re.sub('[^a-z]+','-',unicodedata.normalize('NFKD',name.lower()).encode('ascii','ignore').decode()).strip('-')
    if slug not in existing:
        family=name.split()[-1]
        people[slug]=dict(slug=slug,name=name,letter=fold(family)[0].upper(),works=[])
    works[slug].append(dict(year=item['year'],code=item['title'],series=item['series'],kind='bulletin',issue=item['id'],
                            signed=signed,anchor=anchor,path=item['url'],title=title))
def make_blocks(rows,view,title):
    # A title in the page index can occur after the end of another article.
    # Keep headings explicitly marked in the transcription in their printed position.
    blocks=[]
    for row in rows:
        if isinstance(row,str):
            if row and (not title or fold(row)!=fold(title)):
                blocks.append(dict(view=view,text=row))
            continue
        text=row['text']
        block=dict(view=view,text=text)
        for key in ('columns','nextColumn','endColumns'):
            if key in row:block[key]=row[key]
        if row['kind']=='text':
            pass
        elif row['kind']=='table':
            assert text==' '.join(s for line in row['cells'] for s in line if s)
            assert len(set(map(len,row['cells'])))==1
            block['cells']=row['cells']
        elif row['kind'] in ('verse','translation'):
            block[row['kind']]=True
        elif row['kind']=='heading':
            block['runs']=['',text,'']
        elif row['kind']=='signature':
            block['signature']=True
        elif row['kind']=='footnote':
            block['footnote']=True
        else:
            raise ValueError(row)
        blocks.append(block)
    return blocks

def assemble_articles(item,pages,outline):
    # Parts are [view, first row, last row, top, bottom]. Rows are one-based
    # and inclusive. Each corrected row must be used once, in print order.
    uid=item['id']
    source={p['view']:edits[f"{uid}-{p['view']:03}"] for p in pages}
    pending=[(view,i) for view,rows in source.items() for i in range(1,len(rows)+1)]
    used=[]
    articles=[]
    zones=[]
    joins=set(outline['continued'])
    for spec in outline['articles']:
        aid,title=spec['id'],spec['title']
        blocks=[]
        notes=[]
        for view,start,end,top,bottom,*bounds in spec['parts']:
            # Width is optional for articles sharing a page side by side.
            left_x,right_x=bounds or (25,975)
            assert 0<=left_x<right_x<=1000
            assert 0<start<=end<=len(source[view]) and 0<=top<bottom<=1000
            used.extend((view,i) for i in range(start,end+1))
            rows=source[view][start-1:end]
            part=make_blocks(rows,view,'')
            # Promote printed headings to the article heading, including the
            # two cases where a byline precedes the title.
            if not blocks and 'pages' not in outline:
                part=[b for b in part if fold(b['text'])!=fold(title)]
                if part[0]['text'].startswith(title+': '):
                    part[0]['text']=part[0]['text'][len(title)+2:]
            zone=dict(article=aid,page=f'p-{view}',status='reviewed',
                      points=[[left_x,top],[right_x,top],[right_x,bottom],[left_x,bottom]])
            legacy=f'art-{view}'
            if start==1 and outline['aliases'].get(legacy)==aid:
                zone['anchor']=legacy
                part[0]['anchor']=legacy
            zones.append(zone)
            if start==1:
                if blocks:
                    part[0]['folio']=pages[view-1]['label'].split()[-1]
                if view in joins:
                    joins.remove(view)
                    left=blocks.pop()
                    right=part.pop(0)
                    segments=left.get('segments',[left])
                    assert segments[-1]['view']==view-1
                    blocks.append(dict(view=left['view'],text=left['text']+' '+right['text'],
                                       segments=[*segments,right]))
            for b in part:
                if b.get('footnote'):
                    b['view']=outline['notes'].get(str(view),view)
                    if 'pages' in outline:
                        notes.append(b)
                        continue
                if b['text'].startswith('— '):
                    b['dash']=True
                blocks.append(b)
        blocks.extend(notes)
        first,row=spec['parts'][0][:2]
        article=dict(id=aid,view=first,title=title,authors=spec['authors'],ocr=False,blocks=blocks)
        if spec.get('pairStart'):article['pairStart']=True
        if spec.get('pairEnd'):article['pairEnd']=True
        if row==1:
            article['folio']=pages[first-1]['label'].split()[-1]
        for signed in article['authors']:
            register(signed,item,title,aid)
        articles.append(article)
    # Inserted supplements and continuations printed at the back may
    # interrupt an article. Check coverage independently of reading order.
    assert pending==sorted(used) and not joins,uid
    for article in articles:
        assert all(a['view']<=b['view'] for a,b in zip(article['blocks'],article['blocks'][1:])
                   if not b.get('footnote')),article['id']
    assert len(articles)==len({a['id'] for a in articles})
    assert {z['anchor']:z['article'] for z in zones if 'anchor' in z}==outline['aliases']
    item.update(aliases=outline['aliases'],hasOCR=False,status='Transcription reviset',
                notice='Li textu es ordinat secun li articules. Li numerós del págines refere al facsimile original.')
    if 'pages' in outline:
        item.update(status='OCR reviset',notice=outline['notice'])
    return articles,zones

def generate():
    data={}
    catalog=[]
    rates=Counter()
    for uid,entry in manifest['issues'].items():
        n=int(uid[2:])
        year,m,period,series,collection,slug=metadata(uid)
        publication=collection if series=='C' else 'Cosmoglotta'
        path=entry['path']
        src=cache/'pdf'/Path(path).name
        assert hashlib.sha256(src.read_bytes()).hexdigest()==entry['sha256']
        doc=pdf.PdfDocument(src)
        total=len(doc)
        plan=root/'sources/annotations'/f'{uid}_articles.json'
        outline=read(plan) if plan.exists() else None
        assert outline or (uid in titles and max(titles[uid])<=total)
        labels=folios(uid,total)
        if series=='G':assert total+len(gaps.get(n,[]))==16
        origin=manifest['revision']+'/'+path
        notice='Li textu per OCR es provisori. Ples verificar it in li facsimile. Li índex indica li págines e selectet titules.'
        if n in gaps:notice+=' In li PDF manca: '+', '.join('p. '+str(i) for i in gaps[n])+'.'
        if n==162:notice+=' Pos págine 50 seque li quar págines del Informator (A.P.I.S.).'
        if n==266:notice+=' Li págines 7–10 es transcrit a manu.'
        if series=='C':notice+=' U possibil, noi ha usat li textu del PDF.'
        item=dict(id=uid,number=str(n),series=series,year=year,period=period+' '+str(year),date=f'{year}-{m:02}-01',
            title=publication+' · Nr '+str(n),publication=publication,collection=collection,home='/'+slug+'/',
            path=f'/{slug}/nr-{n}/',url=f'/lectura/{uid}/',total=total,cover=f'/continuation/{uid}/001-s.webp',
            status='PDF + OCR provisori' if series=='C' else 'OCR provisori',hasOCR=True,notice=notice,
            scan_provider='occidental-lang',scan='https://github.com/'+repo+'/blob/'+origin,
            pdf='https://raw.githubusercontent.com/'+repo+'/'+origin,transcript=None)
        if outline and 'pages' in outline:
            assert set(map(int,outline['pages']))==set(range(1,total+1))
            for view,rows in outline['pages'].items():
                edits[f'{uid}-{int(view):03}']=rows
        if all(f'{uid}-{j:03}' in edits for j in range(1,total+1)):
            item.update(revised=True,status='OCR reviset',
                        notice='Li transcription ha esset comparat con li facsimile. Li notas seque li fine del articules e indica li págine original.')
        pages=[];articles=[];zones=[]
        for j,folio in enumerate(labels,1):
            label=('Informator · ' if n==162 and 7<=j<=10 else '')+f'Págine {folio}'
            stem=f'/continuation/{uid}/{j:03}'
            with Image.open(root/('static'+stem+'.webp')) as im:w,h=im.size
            engine,lines=rows_for(uid,j)
            heading=[]
            if j==1 and series=='G':heading,lines=cover(n,year,period,lines)
            paragraphs_on_page=heading+paragraphs(lines,folio,uid)
            key=uid+f'-{j:03}'
            if series=='C' and j<total:
                actual=digital(doc[j-1])
                if sum(map(len,actual))>120:
                    engine='PDF'
                    paragraphs_on_page=actual
            if key in edits:
                engine='OCR reviset' if outline and 'pages' in outline and not (n==266 and 7<=j<=10) else 'Manual'
                paragraphs_on_page=edits[key]
            if key=='cm326-001':
                paragraphs_on_page=[t.replace('ORGAN ONCIAL','ORGAN OFICIAL').replace('nrÔ 326','nró 326') for t in paragraphs_on_page]
            rates[engine]+=1
            pages.append(dict(id=f'p-{j}',view=j,key=j,width=w,height=h,scan=stem+'.webp',preview=stem+'-s.webp',
                label=label,source=item['pdf']+'#page='+str(j),method=engine))
            if outline:
                continue
            title,*authors=titles[uid].get(j,[''])
            aid=f'art-{j}'
            if title:
                for signed in authors:register(signed,item,title,aid)
                label+=' · '+title
            blocks=make_blocks(paragraphs_on_page,j,title)
            if not blocks:raise ValueError(key)
            articles.append(dict(id=aid,view=j,title=label,authors=authors,ocr=True,blocks=blocks))
            zones.append(dict(article=aid,page=f'p-{j}',status='draft',points=[[25,20],[975,20],[975,980],[25,980]]))
        doc.close()
        if outline:
            articles,zones=assemble_articles(item,pages,outline)
        catalog.append(item)
        data[uid]=dict(pages=pages,articles=articles,zones=zones)
        for link,layout in [(item['path'],'bulletin'),(item['url'],'helvetia-reader')]:
            file=root/'pages'/(link.strip('/')+'.md')
            file.parent.mkdir(parents=True,exist_ok=True)
            file.write_text('---\ntitle: "'+item['title']+' · '+item['period']+'"\nlayout: '+layout+'\nissue_id: '+uid+
                '\nseries_code: '+series+'\nnumber: "'+str(n)+'"\nperiod: "'+item['period']+'"\n---\n',encoding='utf8',newline='\n')
    assert len(catalog)==32 and sum(rates.values())==490
    write(root/'data/continuation.json',catalog)
    write(root/'data/continuation_text.json',data)
    write(root/'data/continuation_authors.json',list(people.values()))
    write(root/'data/continuation_works.json',works)
    print(rates,'new entries',len(people),'signatures',sum(map(len,works.values())))
if __name__=='__main__':generate()
