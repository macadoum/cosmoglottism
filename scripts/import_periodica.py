"""Import the digital periodicals. Page and zone coordinates refer to the unmodified PDF scans."""
import json,re,sys,unicodedata
from pathlib import Path
from collections import defaultdict
from lxml import etree
import pdfplumber
from PIL import Image

cache=Path(sys.argv[1]) if len(sys.argv)>1 else Path('sources/cache/periodica')
root=Path(sys.argv[2]) if len(sys.argv)>2 else Path.cwd()
def read(path):return json.loads(path.read_bytes())
def put(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
def norm(s):return ' '.join(s.split())
def fold(s):return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s.lower()))

def group(page,rows,uid):
    # Sidebars of the opening page interrupt the main text in geometric order.
    # Split the contents column only in the area that has two columns.
    def area(x,y):
        if page==1 and uid.startswith('cm') and uid not in ('cm329','cm338'):
            cut=710 if uid in ('cm327','cm328') else 654
            end={'cm327':550,'cm328':550,'cm330':715,'cm331':735,'cm332':730,
                 'cm333':720,'cm334':720,'cm335':720,'cm336':740,'cm337':811}.get(uid,710)
            if 280<y<end:return 1 if x<cut else 4
            if y>=end:return 3
        return 0
    lines=[]
    for row in rows:
        pieces=defaultdict(list)
        for x,y,r,b,word in row:
            pieces[area(x,y)].append((x,y,r,b,word))
        for col,part in pieces.items():
            x,y,r,b=min(w[0] for w in part),min(w[1] for w in part),max(w[2] for w in part),max(w[3] for w in part)
            s=norm(' '.join(w[-1] for w in part))
            if not s or y>939 and re.search(r'[0-9]|COSMOGLOTTA',s):continue
            if uid.startswith('ie') and y>900 and s.isdigit():continue
            lines.append([col,y,x,r,b,s])
    return sorted(lines)

def digital(uid):
    pages=[]
    with pdfplumber.open(cache/'pdf'/(uid+'.pdf')) as pdf:
        for page in pdf.pages:
            slices=2 if uid=='cm330' else 1
            w,h=page.width/slices,page.height
            for part in range(slices):
                crop=page.crop((part*w,0,(part+1)*w,h))
                rows=[]
                for l in crop.extract_text_lines(x_tolerance=2):
                    # Separate the sidebar at whitespace using the positions of individual glyphs.
                    cs=l['chars']
                    runs=[[]]
                    for c in cs:
                        if runs[-1] and c['x0']-runs[-1][-1]['x1']>w*.024:runs.append([])
                        runs[-1].append(c)
                    row=[]
                    for run in runs:
                        if not run:continue
                        s=l['text'] if len(runs)==1 else pdfplumber.utils.extract_text(run,x_tolerance=2)
                        s=norm(s.replace('\xad','-').replace('\uf0b7','•').replace('\x02',''))
                        if not s:continue
                        x=round(1000*(run[0]['x0']/w-part))
                        r=round(1000*(run[-1]['x1']/w-part))
                        y=round(1000*l['top']/h)
                        b=round(1000*l['bottom']/h)
                        if fold(s)=='cosmoglotta':s='COSMOGLOTTA'
                        row.append((x,y,r,b,s))
                    rows.append(row)
                pages.append(group(len(pages)+1,rows,uid))
    return pages

def ocr(uid):
    pages=[]
    if uid=='cm334':
        for n in range(1,9):
            rec=read(cache/f'ocr/{uid}-{n:03}.json')
            w,h=rec['width']/1000,rec['height']/1000
            rows=[]
            for row in rec['lines']:
                if not row:continue
                if isinstance(row[0],str):row=[row]
                rows.append([(round(x/w),round(y/h),round((x+dx)/w),round((y+dy)/h),s) for s,x,y,dx,dy in row])
            pages.append(group(n,rows,uid))
        return pages
    for p,obj in enumerate(etree.parse(str(cache/f'xml/{uid}.xml'),etree.XMLParser(resolve_entities=False,no_network=True)).findall('.//OBJECT'),1):
        if uid=='cm333' and p>8:break
        w,h=int(obj.get('width'))/1000,int(obj.get('height'))/1000
        rows=[]
        for l in obj.findall('.//LINE'):
            row=[]
            for word in l.findall('WORD'):
                x,b,r,y=map(int,word.get('coords').split(',')[:4])
                row.append((round(x/w),round(y/h),round(r/w),round(b/h),word.text or ''))
            rows.append(row)
        pages.append(group(p,rows,uid))
    return pages

def extract(uid,provisional):
    file=cache/'rows'/(uid+'.json')
    if not file.exists():put(file,ocr(uid) if provisional else digital(uid))
    return read(file)

# Page.line (zero-based line only) or a printed heading prefix. The TOC of IE-Munde 1
# gives several earlier starts than the printed articles themselves.
ie_dates=[(2010,9),(2010,12),(2011,3),(2011,6),(2012,4),(2013,5),(2013,10),(2014,3),(2014,10),(2015,3),(2015,10)]
ie_starts=[
'1:Caramicos 3 5:Dulegendes 6:Angulpoetic 7:LINGUE 8',
'2 3 5:Novasin 6 7 8 8:TEMA',
'2 4 6 8 9 10:LINGUE 11',
'2 3:Noieli 5:Liexredactor 6:Novasin 8 9 10:Duanecdotes 11:WilliamF 13 13:TEMA',
'2 3 5:Angulpoetic 7:Angullitterari 11 14 15:LINGUE 16',
'2 3:Novasde 7 8:Angullyric 9:Angullitterari 13 14 16',
'2 3 4:Limundein 8 10 12:LINGUE 13 16',
'2 3 5 8 11 15 18 22',
'2 3 7 10 12 16 18 20',
'2 3:Novasde 7 9 11 14 15:TEMA 18',
'2 3 7 9:Angulscientific 11 13 22 25 28']
cm_toc={
327:[(1,'Editorial'),(2,'Alrond e li magic fox','Evgeny A. Khvalkov'),(8,'Ultim págine · Jerusalema')],
328:[(1,'Editorial'),(2,'Lege natural e etica','Edgar de Wahl'),('4:Lirattcaptor','Li ratt-captor de Hameln'),(6,'Lacerte prehistoric surprisa scientistes','Hannes Marmsoler'),(7,'Lingues zonal'),(8,'Analises de somnies experi un boom')],
329:[(1,'100-im anniversarie de Interlingue/Occidental'),(2,'Litteratura in Occidental','Vicente Costalago'),(10,'Bibliografie de ovres e textus litterari in Occidental','Vicente Costalago'),(16,'Ultim págine · Vicente Costalago')],
330:[(1,'A nor letores'),(2,'Al lingue','Vicente Costalago'),(3,'Die de Homage por Claude Gacond'),(4,'Li tunnel','Thomas Schmidt'),(10,'Li unesim impression','Dorlota Burdon'),(11,'Deciffrat inscrition sur un ancian péctine'),(12,'Deciffrat secret code')],
331:[(1,'Situation actual de nor lingue · Esque it es plu bon o plu mal?','Vicente Costalago'),('2:Publicationesde','Publicationes de Vicente Costalago'),(3,'1848 e li natur-poesie pri li revolution','Hannes Marmsoler'),(5,'Li balansuore','Dorlota Burdon'),(8,'ChatGPT · Li max nov progress del artificial inteligentie')],
332:[(1,'Editorial'),(2,'Li situation actual del movementes por li lingue artificial','Tazio Carlevaro'),(3,'Viage in li étere','Hannes Marmsoler'),(4,'Li borgo de montes e gufes','Waldemar Napora'),(7,'Brasilian dictionarium addi Pelé quam adjective'),(8,'Dom Pérignon')],
333:[(1,'Editorial'),(2,'Li paradox del steppe eurasiatic','Hannes Marmsoler'),(4,'Bell verdi forestes','Josef Křesina'),(5,'Josef Křesina'),(6,'Musica e lirica'),('6:Pronominesec','Pronómines economisa ressurses cerebral'),(7,'Practic filosofie · Considerationes de un buddhist'),('7:Lettresdeclientes','Lettres de clientes a un societé de assecuranties'),(8,'Salut, quel have su radicas in Hawai')],
334:[(1,'Editorial'),(2,'Ultim adío a Claude Gacond'),(3,'Claude Gacond','Vicente Costalago'),(4,'Li beson del viage del heróe in nor vives','Vicente Costalago'),('5:Etapesdel','Etapes del viage del heróe'),(6,'Li heróes del vapor · Robert Fulton','Karl May'),(8,'Momentes ex li vive de Claude Gacond')],
335:[(1,'Editorial'),(2,'Un regul alternativ por li derivation','Leo Stief'),(3,'Li decedet pontifico in defension del latin'),(4,'Credentes noi es in omni casu','Ludwig Hasler'),('5:Unterribil','Un terribil profetie de un scientist pri li artificial inteligentie'),(7,'U es li aqua de Mars?'),('8:Ungigantesc','Un gigantesc capelle')],
336:[(1,'Nov iniciative!'),(2,'Un lingue es un dialecte con un armé e un marine','Vicente Costalago'),(3,'Contributes del lingue etrusc al vocabularium international','Hannes Marmsoler'),(4,'Quande mem Einstein comensa meditar…'),(6,'On ne save quo on have til quande on perdi it','Vicente Costalago'),('7:CiCalmedel','Li Calme del Autun','Patricia Schmidt'),(8,'Ultim págine')],
337:[(1,'Car letores'),(2,'Un lingue inter du continentes','Hannes Marmsoler'),(4,'Scientistes concorda · Un tip de alcohol posse esser minu nociv quam li altris'),(6,'Li chimere de atinger pace per un lingue universal neutral','Vicente Costalago'),('7:Lialtarte','Li alt arte del insulte'),(8,'Ultim págine')],
338:[(1,'Car letores','Bedřich Plavec','Erich Werner'),(2,'Alquó pri vor departent redactores · Bedřich Plavec','Bedřich Plavec'),(3,'Erich Werner','Erich Werner'),(4,'Organ-transplantat patientes informa pri un strangi facte'),(6,'Angul litterari · Un juristic casu'),(8,'Ultim págine')]}


def ie_toc(n):
    import pypdfium2 as pdf
    with pdf.PdfDocument(cache/f'pdf/ie{n}.pdf') as d:
        raw=d[0].get_textpage().get_text_bounded().split('CONTENETE')[-1]
    starts=ie_starts[n-1].split()
    titles=[]
    title=''
    for s in raw.splitlines()[1:]:
        title=norm(title+' '+s)
        m=re.fullmatch(r'(.+)\s+\d{1,2}',title)
        if m:
            titles.append(m[1])
            title=''
        if len(titles)==len(starts):break
    toc=[(1,'Contenete')]+list(zip(starts,titles,strict=True))
    toc[1]=(*toc[1],'Valodnieks' if n<=5 else 'Thomas Schmidt')
    if n==2:toc.insert(6,('7:Interlingueinciffres','Interlingue in ciffres'))
    if 3<=n<=5:toc.append(({3:14,4:16,5:18}[n],'Interlingue in ciffres'))
    return toc

def chunks(lines):
    last=None
    for col,y,x,r,b,s in lines:
        if not s:continue
        if last:
            # Join typeset lines, leaving verse, inset quotations and new paragraphs separate.
            sep=col!=prev or y-bot>11 or y-bot < -7 or right<767 or (x-left>22 and right>784) or len(last)>850
            if last.endswith(('-','‐')) and col==prev and s[0].islower() and right>610 and y-bot<13:
                last=last[:-1]+s
            elif sep:
                yield last
                last=s
            else:last+=' '+s
        else:last=s
        prev,bot,left,right=col,b,x,r
    if last:yield last

def build(key,n,ps,provisional):
    toc=ie_toc(n) if key.startswith('ie') else cm_toc[n]
    starts={}
    for i,(ref,title,*authors) in enumerate(toc):
        num,_,match=str(ref).partition(':')
        page=int(num)
        try:
            line=next(k for k,row in enumerate(ps[page-1]) if fold(row[-1]).startswith(fold(match)))
        except StopIteration:raise ValueError((key,ref))
        assert (page,line) not in starts
        starts[page,line]=dict(id='art-'+str(i+1),title=title,authors=authors,view=page,ocr=provisional,blocks=[])
    assert list(starts)==sorted(starts)
    zones=[]
    cur=None
    for page,rows in enumerate(ps,1):
        stops=[i for p,i in starts if p==page and i]+[len(rows)]
        a=0
        for b in stops:
            cur=starts.get((page,a),cur)
            top=max(18,rows[a][1]-9) if a else 18
            bottom=rows[b][1]-12 if b<len(rows) else 969
            assert top<bottom,(key,page,a,b)
            zones.append(dict(article=cur['id'],page='p-'+str(page),status='draft',
                        points=[[36,top],[964,top],[964,bottom],[36,bottom]]))
            section=rows[a:b]
            # Music notation is kept in the source image, never interpreted as OCR prose.
            if key=='cm333' and page==4:section=[row for row in section if row[1]<190]
            if key=='cm333' and page==1:section=[row for row in section if row[1]<778]
            if key=='cm338' and page==1:
                section=[row[:-1]+['Car letores'] if row[-1]=='Can betores' else row for row in section]
            if page==1 and 327<=n<=329:
                section=[row[:-1]+[re.sub(r'(\d+-im)annu-nró(\d+) (.+?)(\d{4})',r'\1 annu - nró \2 \3 \4',row[-1])] for row in section]
            if key=='cm334' and page==1:
                section=[row[:-1]+[row[-1].replace('Costa/ago','Costalago').replace('Kar/ May','Karl May').replace('herée','heróe')] for row in section]
            if key=='cm336' and page==1:
                section=[row[:-1]+['COMUNITÉ'] if row[-1]=='OMUNITE' else row for row in section if row[-1]!='r']
            if key=='cm338' and page==2 and section[0][-1]=='Alquó pri vor departent redactores':
                section=section[1:]
            for t in chunks(section):
                if not cur['blocks'] and fold(t)==fold(cur['title']):continue
                cur['blocks'].append(dict(view=page,text=t))
            a=b
    return list(starts.values()),zones

def generate():
    data={};catalog=[];by=defaultdict(list);names={}
    for entry in read(root/'sources/periodica.json'):
        uid=entry['id']
        n=int(entry['number'])
        modern=uid.startswith('cm')
        provisional=modern and n>=331
        code='M' if modern else 'I'
        pub='Cosmoglotta' if modern else 'IE-Munde'
        label='Cosmoglotta modern' if modern else pub
        slug='cosmoglotta-modern' if modern else 'ie-munde'
        year,m=(2021+(n-327)//2,1 if n%2 else 7) if modern else ie_dates[n-1]
        term=('Januar–Junio' if m==1 else 'Julí–Decembre') if modern else {3:'Marte',4:'April',5:'May',6:'Junio',9:'Septembre',10:'Octobre',12:'Decembre'}[m]
        period=f'{term} {year}'
        title=pub+' · Nr '+str(n)
        ps=extract(uid,provisional)
        articles,zones=build(uid,n,ps,provisional)
        pages=[]
        for j in range(1,len(ps)+1):
            stem=f'/periodica/{uid}/{j:03}'
            with Image.open(root/('static'+stem+'.webp')) as im:w,h=im.size
            source=(j+1)//2 if n==330 else j
            printed=j+({330:16,332:8,334:8,336:8,338:8}.get(n,0))
            pages.append(dict(id=f'p-{j}',view=j,key=j,width=w,height=h,scan=stem+'.webp',preview=stem+'-s.webp',
                label=f'Págine {printed}',source=entry['pdf']+'#page='+str(source)))
        status='OCR provisori' if provisional else 'Textu del PDF'
        notice='Li zones es aproximativ.'
        if provisional:notice+=' Li textu per OCR posse contener erras. Ples verificar it in li original.'
        if n==330:notice+=' Li 6 duplic págines del PDF es separat por li letura.'
        if n==333:notice+=' Li PDF repeti li sam 8 págines.'
        rec=dict(**entry,series=code,publication=pub,collection=label,home=f'/{slug}/',year=year,
                 date=f'{year}-{m:02}-01',title=title,period=period,status=status,notice=notice,
                 path=f'/{slug}/nr-{n}/',url=f'/lectura/{uid}/',total=len(ps),cover=pages[0]['preview'],
                 scan_provider='Internet Archive',transcript=None,hasOCR=provisional)
        catalog.append(rec)
        data[uid]=dict(pages=pages,articles=articles,zones=zones)
        for a in articles:
            for name in a['authors']:
                s=re.sub('[^a-z]+','-',unicodedata.normalize('NFKD',name.lower()).encode('ascii','ignore').decode()).strip('-')
                names[s]=name
                signed=('Trad. ' if (n,a['view']) in [(332,3),(333,4)] else '')+name
                by[s].append(dict(year=year,code=title,series=code,kind='bulletin',issue=uid,signed=signed,anchor=a['id'],path=rec['url'],title=a['title']))
        for path,layout in [(rec['path'],'bulletin'),(rec['url'],'helvetia-reader')]:
            f=root/'pages'/(path.strip('/')+'.md')
            f.parent.mkdir(exist_ok=True,parents=True)
            f.write_text(f'---\ntitle: "{title} · {period}"\nlayout: {layout}\nissue_id: {uid}\nseries_code: {code}\nnumber: "{n}"\nperiod: "{period}"\n---\n',encoding='utf8',newline='\n')
        print(uid,period,len(ps),len(articles),sum(len(a['blocks']) for a in articles))
    put(root/'data/periodica.json',catalog)
    put(root/'data/periodica_text.json',data)
    put(root/'data/periodica_works.json',dict(by))
    existing={a['slug'] for a in read(root/'data/autores.json')}
    put(root/'data/periodica_authors.json',[dict(slug=s,name=name,letter=fold(name.split()[-1])[0].upper(),works=[]) for s,name in names.items() if s not in existing])

if __name__=='__main__':
    from import_modern_pdf import merge
    generate()
    merge(root)
