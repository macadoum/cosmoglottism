import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { phar } from '../scripts/cecil.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const base = resolve('pilot/.local');
const put = (source, dest = source) => cpSync(source, resolve(base, dest), { recursive: true });
const read = file => readFileSync(file, 'utf8');
const run = (binary, args, cwd) => {
  const r = spawnSync(binary, args, { stdio: 'inherit', cwd });
  if (r.error) throw r.error;
  if (r.status) process.exit(r.status);
};
const plan = JSON.parse(read('pilot/publications.json'));
const ocr = JSON.parse(read('data/ocr.json'));
const catalog = JSON.parse(read('CATALOGUE.json'));
mkdirSync(resolve(base, 'pages/lectura'), { recursive: true });
put('pilot/cecil.yml','cecil.yml');
put('themes/cosmoglotta-facsimile');
put('static/fonts');
put('static/js/reading.js');
put('static/css/reading.css');
put('pages/serie-b-1949-1950.md');
for (const uid of Object.keys(plan)) {
  const issue = catalog.find(n => n.id === uid);
  if (!issue) {
    // The final eight B issues have independent IIIF records, without a classic edition.
    const {titles,period,views} = JSON.parse(read('pilot/series-b/'+uid+'.json'));
    const number = Number(uid.slice(1));
    if (!/^b10[0-7]$/.test(uid) || !views.length) throw Error(uid);
    put('static/facsimiles/'+uid);
    const entries = Object.entries(titles).map(([id,title]) => ({id,title}));
    const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const sections = entries.map(({id,title}) =>
      '<section id="'+id+'"><h2>'+escape(title)+'</h2></section>');
    const front = ['---', 'title: "Cosmoglotta B '+number+'"', 'layout: "reader"',
      'series_code: "B"', 'period: '+JSON.stringify(period), 'number: '+number,
      'issue_id: "'+uid+'"', 'toc_entries: '+JSON.stringify(entries.slice(1)),
      'printed_pages: '+JSON.stringify(views.map(v=>v.label)), '---'];
    writeFileSync(resolve(base,'pages/lectura/'+uid+'.md'),
      front.join('\n')+'\n\n'+sections.join('\n\n')+'\n');
    continue;
  }
  put('static/illustrationes/' + uid);
  if (issue.series === "B" || issue.iiif_pages) put("static/facsimiles/" + uid);
  let md = read('pages' + issue.path.slice(0,-1) + '.md');
  const first = '<section markdown="1" class="review-article"';
  // Split the Prague insert from the resumption of the Swiss chronicle.
  if (uid === 'b2') {
    const marker = '<div class="page-marker" id="p-23"';
    md = md.replace(marker, '</section>\n\n'+first+' id="art-198-rest">\n\n'+marker);
  }
  // The transcription places the continuation of «Progreso» inside APIS.
  if (uid === 'b19') {
    const start = md.indexOf('<div class="page-marker" id="p-59"');
    const end = md.indexOf('<p>NB: APIS',start);
    const insert = md.indexOf('</section>',md.indexOf('id="art-72"'));
    if (!(insert>0 && start>insert && end>start)) throw Error('Review B19');
    md = md.slice(0,insert)+md.slice(start,end)+md.slice(insert,start)+md.slice(end);
  }
  const number = issue.number_label || issue.number;
  const heading = '<section markdown="1" id="front">\n\n<h2>' + issue.edition + ' · Nr ' + number
    + '</h2>\n\n<img src="' + issue.cover.web + '" alt="' + issue.cover.alt + '">\n\n';
  let withHeading = md.replace('layout: "issue"', 'layout: "reader"\nseries_code: "'+issue.series+'"\nperiod: "'+issue.period+'"\nnumber: '+JSON.stringify(number))
    .replace(/<figure [^>]*id="bandeau-suplement"[^>]*>.*?<\/figure>/s,'');
  if (md.indexOf('<div class="page-marker"') < md.indexOf(first))
    withHeading = withHeading.replace('<div class="page-marker"',heading+'<div class="page-marker"')
      .replace(first, '</section>\n\n' + first);
  // Some printed inserts have no independent heading in the transcription.
  // Split only the reader copy, leaving the text and the classic anchors intact.
  function separate(id, title, marker) {
    const start = withHeading.indexOf(marker);
    if (start < 0 || start !== withHeading.lastIndexOf(marker)) throw Error('Review '+uid+' '+id);
    const previous = [...withHeading.slice(0,start).matchAll(/<section [^>]*?id="([^"]+)"/g)].at(-1)[1];
    withHeading = withHeading.replace(marker,'</section>\n\n'+first+' id="'+id+'">\n\n'+marker)
      .replace(/^toc_entries: (.+)$/m, (_, json) => {
        const toc = JSON.parse(json);
        const pos = toc.findIndex(item => item.id === previous);
        if (pos < 0 && previous !== 'front') throw Error('Missing section '+previous);
        toc.splice(pos+1, 0, { id, title });
        return 'toc_entries: '+JSON.stringify(toc);
      })
      .replace(/^sections: (\d+)/m, (_, count) => 'sections: '+(Number(count)+1));
  }
  // In the transcription a signature can divide a title or a preface from its text.
  // Keep the original headings and IDs inside one continuous reader section.
  const continuations = {a53:[94], a61:[71,75], a67:[164,166],
    a121:[29,31], a133:[31,391,397], a135:[63],
    a136:[7,13], a137:[114,115], a140:[10,16], a144:[11], a150:[9], a151:[131], a152:[334], a153:[29,91,210], a154:[187], a155:[233]};
  for (const n of continuations[uid] || []) {
    const id = 'art-'+n;
    const at = withHeading.indexOf(first+' id="'+id+'"');
    const end = withHeading.lastIndexOf('</section>',at);
    const title = withHeading.indexOf('<h2 ',at);
    if (at<0 || end<0 || title<0 || withHeading.slice(end+10,at).trim())
      throw Error('Review '+uid+' '+id);
    withHeading = (withHeading.slice(0,end)+'<span id="'+id+'"></span>\n\n'+withHeading.slice(title))
      .replace(/^toc_entries: (.+)$/m, (_, json) =>
        'toc_entries: '+JSON.stringify(JSON.parse(json).filter(item=>item.id!==id)))
      .replace(/^sections: (\d+)/m, (_, count) => 'sections: '+(Number(count)-1));
  }
  if (uid === 'a75') {
    separate('art-contene','Contene','CONTENE: Anglic,');
    separate('art-anglic','Anglic','ANGLIC\\.');
    separate('art-abonnamentes','Abonnamentes e subventiones','Abonnamentes e subventiones a Cosmoglotta recivet:');
    separate('art-subvention','Subvention ad Occidental-Union','Subvention ad Occidental\\-Union:');
    separate('art-abonnament','Abonnament de Cosmoglotta por 1931','ABONNAMENT DE COSMOGLOTTA POR 1931:');
    separate('art-ovre','Ovre, Biblioteca in Occidental','OVRE, BIBLIOTECA IN OCCIDENTAL');
  }
  if (uid === 'a76') {
    separate('art-contene','Contene',"\\(CONTENE: Li chimera");
    separate('art-pantheon','Pál Ligeti: Pantheon',"PÁL LIGETI: PANTHEON");
    separate('art-ovre','Ovre, Biblioteca in Occidental',"\nOVRE\n");
  }
  if (uid === 'a77') {
    separate('art-contene','Contene',"CONTENE: Pri li metodes");
    separate('art-grammatica','Complet grammatica',"COMPLET GRAMMATICA\\.");
  }
  if (uid === 'a78') separate('art-principies','Li cardinal principies de Occidental',"Li cardinal principies de Occidental es maximum");
  if (uid === 'a79') separate('art-contene','Contene',"CONTENE: Hans Hoerbiger");
  if (uid === 'a80') {
    separate('art-adresse','Change de adresse',"Change de adresse\\.");
    separate('art-weltsprache','Occidental, die Weltsprache',"\nOccidental, die Weltsprache\n");
  }
  if (uid === 'a82') {
    separate('art-carte','Un part de Europa — un masse de lingues',"Un part de Europa \\-\\- un masse de lingues");
    separate('art-vienna','Vienna',"VIENNA \\-\\- li grand centre");
    separate('art-helsingfors','Helsingfors',"HELSINGFORS \\-\\- li bell metropole");
    separate('art-heroes','Heróes',"Heróes\\.");
  }
  if (uid === 'a88') separate('art-avis','Esque vu ha ja payat vor abonnament?',"ESQUE VU HA JA PAYAT VOR ABONNAMENT?");
  if (uid === 'a91') separate('art-avis','Grav avis a nor letores',"GRAV AVIS A NOR LETORES");
  if (uid === 'a97') separate('art-dessin','Didactique du dessin',"Just aparit:");
  if (uid === 'a99') separate('art-vienna','Li equip de Vienna',"E\\. PIGAL, K\\. JANOTTA");
  if (uid === 'a107') {
    separate('art-contene','Contene',"Contene \\-\\- Li musica");
    separate('art-musica','Li musica e li capilles',"\nLi musica e li capilles\n");
    separate('art-gumme','Li invention del gumme',"Li invention del gumme\\. \\-\\- Til");
    separate('art-gallery','Li National Gallery',"Save vu que li National Gallery");
    separate('art-truc','Un truc',"Un truc: Un amator");
    separate('art-gustes','U li gustes es mutabil',"U li gustes es mutabil\\. \\-\\- Quande");
    separate('art-baston','Li baston de chef de orchestre',"\nLi baston de chef de orchestre\n");
  }
  if (uid === 'a129') {
    separate('art-contene','Contenete',"CONTENETE : Lagnel");
    separate('art-esperanto','Esperanto o Occidental?',"ESPERANTO O OCCIDENTAL?");
    separate('art-italic','Li 450-im anniversarie del invention del italic caracteres',"Li 450\\-im anniversarie");
    separate('art-abonnament','Cosmoglotta',"\nCOSMOGLOTTA\n\nLi");
  }
  if (uid === 'a131') {
    separate('art-contene','Contenete',"CONTENETE: Matejka");
  }
  if (uid === 'a132') {
    separate('art-contene','Contenete',"CONTENETE: Berger");
    separate('art-atom','Misterie e potentie del atom (fragment)',"It es talmen solmen pro que li equilibrie");
    separate('art-express','Li Express Nr. 13',"LI EXPRESS Nr\\. 13");
  }
  if (uid === 'a133') {
    separate('art-contene','Contenete',"CONTENETE: Martinet");
    separate('art-nota','Nota del redaction',"Nota del redaction\\. Noi nota");
    separate('art-lettre','Un lettre de Sr. Waringhien',"UN LETTRE DE Sr\\. WARINGHIEN");
    separate('art-facil','Quel es li max facil lingue auxiliari?',"QUEL ES LI MAX FACIL LINGUE AUXILIARI?");
    separate('art-labor','Un long labor',"\nUn long labor\n");
  }
  if (uid === 'a134') {
    separate('art-contene','Contenete',"CONTENETE: De Guesnet");
    separate('art-chaucer','Geoffrey Chaucer',"Ples examinar ti liste de paroles:");
    separate('art-image','Un image tre difuset',"Un image tre difuset\\.");
    separate('art-radar','Un nov aplication del radar',"Un nov aplication del radar\\.");
    separate('art-billet','Orígine del billet de ferrovia',"Orígine del billet de ferrovia\\.");
  }
  if (uid === 'a135') {
    separate('art-contene','Contenete',"CONTENETE: \\- AIKES");
    separate('art-rubi','Li rubi-pectores',"\nLi rubi\\-pectores\n");
    separate('art-apostrofat','Li apostrofat lítteres de Esperanto',"\nLi apostrofat lítteres de Esperanto\n");
    separate('art-feder','Kurt Feder',"<figure class=\"historical-figure\" id=\"feder\"");
    separate('art-liga','Esperanto e li Liga del Nationes',"ESPERANTO e li LIGA del NATIONES");
    separate('art-venus','Li insul de Venus',"Li insul de Venus");
    separate('art-orfane','Li Orfane',"\nLi Orfane\n");
    separate('art-pipe','Mi canne e mi pipe',"\nMi canne e mi pipe\n");
  }
  if (uid === 'a1') separate('art-letores',"A nor letores","A nor letores\\. 1\\)");
  if (uid === 'a1') separate('art-liga',"Kosmoglott e li Liga de Nationes","KOSMOGLOTT e li Liga de Nationes\\.");
  if (uid === 'a1') separate('art-nitobe',"Société des Nations · Inazo Nitobé","\nSociété des Nations\\.\n");
  if (uid === 'a136') separate('art-autonomie',"Autonomie e Regularitá in li lingue international","Autonomie e Regularitá in li lingue international");
  if (uid === 'a137') separate('art-projecte',"Un projecte de P. Mitrouich","UN PROJECTE de P\\. MITROUICH");
  if (uid === 'a139') separate('art-guste',"Question de guste","QUESTION de GUSTE\\.");
  if (uid === 'a139') separate('art-barnum',"Qui es Barnum?","Moriente, Barnum lassat");
  if (uid === 'a141') separate('art-morte',"Morte de E. de Wahl","MORTE de E\\. de WAHL");
  if (uid === 'a142') separate('art-manders',"Dr Manders criticat!","Dr MANDERS CRITICAT\\!");
  if (uid === 'a143') separate('art-post',"Sviss post-marcas pro Juventute","SVISS POST\\-MARCAS PRO JUVENTUTE");
  if (uid === 'a144') separate('art-concurse',"Concurse del erras de dessin","CONCURSE del ERRAS de DESSIN");
  if (uid === 'a145') separate('art-invasion',"Invasion de nov lingues international","INVASION de NOV LINGUES INTERNATIONAL");
  if (uid === 'a145') separate('art-finale',"Li finale -i del adjectives","LI FINALE \\-I del ADJECTIVES");
  if (uid === 'a145') separate('art-graham',"Sra Graham, de Gainsborough","Sra GRAHAM, de GAINSBOROUGH");
  if (uid === 'a146') separate('art-poete',"Li poete","LI POETE, de William Wordsworth");
  if (uid === 'a147') separate('art-articul',"Li question del articul","Li QUESTION del ARTICUL");
  if (uid === 'a148') separate('art-latin',"Latin e Interlingue","LATIN e INTERLINGUE");
  if (uid === 'a149') separate('art-expressiones',"Expressiones national in L.I.","EXPRESSIONES NATIONAL in L\\.I\\.");
  if (uid === 'a149') separate('art-labores',"Li labores de IALA","Li LABORES DE IALA\n");
  if (uid === 'a149') separate('art-gulliver',"Gulliver in Lagado","GULLIVER in LAGADO");
  if (uid === 'a151') separate('art-picto',"Pictografie e Interlingue","PICTOGRAFIE e INTERLINGUE");
  if (uid === 'a151') separate('art-jazz',"Musica e Jazz","MUSICA e Jazz");
  if (uid === 'a153') separate('art-occitan',"Li lingue Occitan","\nLi lingue Occitan\n");
  // OCR supplements are kept separate from the historical transcription.
  const supplement = ocr[uid];
  if (supplement) {
    const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
    const {articles,first: start} = supplement;
    const body = ({paragraphs}) => '<div class="ocr"><p class="edition-credit">OCR · Transcription provisori</p>\n'
      + paragraphs.map(t=>'<p>'+escape(t).replaceAll('\n','<br>')+'</p>').join('\n')+'\n</div>';
    const section = item => '<section id="'+item.id+'"><h2>'+escape(item.title)+'</h2>\n'+body(item)+'</section>\n\n';
    const replaceOnce = (before,after) => {
      if (!withHeading.includes(before) || withHeading.indexOf(before)!==withHeading.lastIndexOf(before))
        throw Error('Review OCR insertion '+uid+' '+before);
      withHeading=withHeading.replace(before,()=>after);
    };
    const append = (id,html) => {
      const tag = 'id="'+id+'"';
      const from = withHeading.indexOf(tag);
      const end = withHeading.indexOf('</section>',from);
      if (from<0 || end<0) throw Error(uid+' '+id);
      withHeading=withHeading.slice(0,end)+html+'\n\n'+withHeading.slice(end);
    };
    let toc=JSON.parse(withHeading.match(/^toc_entries: (.+)$/m)[1]);
    const entries = articles.map(({id,title})=>({id,title}));
    if (start) {
      const folios=Array.from({length:issue.views},(_,j)=>start+j);
      withHeading=withHeading.replace(/^printed_pages: .+$/m,'printed_pages: '+JSON.stringify(folios));
    }
    if (supplement.labels && supplement.labels.length !== issue.views) throw Error('Review folios '+uid);
    if (!issue.transcript) {
      if ((!start && !supplement.labels) || toc.length) throw Error('Review '+uid);
      withHeading+='\n<div markdown="1" class="transcription" data-pagefind-body>\n\n'
        + heading + '</section>\n\n' + articles.map(section).join('') + '</div>\n';
      toc=entries;
    } else if (issue.edition==='Kosmoglott' && issue.number>=32 && issue.number<=37) {
      // The reference transcribes only the supplement following the main issue.
      const marker='<div class="page-marker"';
      const at=withHeading.indexOf(marker);
      if (at<0 || !withHeading.includes(heading+marker)) throw Error('Review supplement '+uid);
      withHeading=withHeading.slice(0,at)+'</section>\n\n'+articles.map(section).join('')
        +first+' id="art-suplement">\n\n'+withHeading.slice(at);
      toc=[...entries,{id:'art-suplement',title:'Suplement al Kosmoglott · Nr '+(issue.number-31)},
        ...toc.map(t=>({...t,title:t.title.replace(/^#+\s*/,'').trim()}))];
      // Keep isolated author lines and subheadings together with the text they introduce.
      const groups={
        a32:[[30,26,28,30],[75,73,75],[138,138,140],[162,162,164],[217,217,219],[275,273,275],[305,303,305]],
        a33:[['suplement','suplement',6],[12,12,14]],
        a34:[[48,48,50]], a36:[[8,8,10]], a37:[[68,68,69]]
      };
      for (const [keep,...ids] of groups[uid]??[]) {
        const keys=ids.map(id=>'art-'+id);
        const pos=toc.findIndex(t=>t.id===keys[0]);
        if (pos<0 || keys.some((key,i)=>toc[pos+i]?.id!==key)) throw Error(uid+' '+keys);
        const block=key=>first+' id="'+key+'"';
        const start=withHeading.indexOf(block(keys[0]));
        const end=withHeading.indexOf('</section>',withHeading.indexOf(block(keys.at(-1))));
        if (start<0 || end<=start) throw Error(uid+' '+keys);
        const text=withHeading.slice(start,end).replace(/<\/section>\s*(?=<section )/g,'')
          .replace(/<section [^>]+>/g,'');
        const id='art-'+keep;
        withHeading=withHeading.slice(0,start)+block(id)+'>'+text+withHeading.slice(end);
        const title=toc.slice(pos,pos+keys.length).map(t=>t.title).join(' · ');
        toc.splice(pos,keys.length,{id,title});
      }
      if(uid==='a34') {
        const text='Paneuropa del vidpunctu economic';
        const pos=toc.findIndex(t=>t.id==='art-48');
        if(pos<0) throw Error(uid);
        toc.splice(pos,0,{id:'art-paneuropa',title:text});
        replaceOnce(text+'\\.', '</section>\n\n'+first+' id="art-paneuropa">\n\n<h2>'+text+'.</h2>');
      }
    } else if (uid==='a1') {
      // The reference stops on page 6 and marks the Interlingua article as omitted.
      replaceOnce('\\(Articul scrit in Interlingua \\- ne tipat\\)',body(articles[0]));
      append('art-202',body(articles[1]));
      replaceOnce('</section>\n\n</div>','</section>\n\n'+articles.slice(2).map(section).join('')+'</div>');
      toc=toc.map(t=>({...t,title:t.title.replace(/^## /,'')})).concat(entries.slice(2));
    } else if (uid==='a139') {
      const marker='Moriente, Barnum lassat';
      replaceOnce(marker,'<h2>Qui es Barnum?</h2>\n\n'+body(articles[0])+'\n\n'+marker);
    } else {
      const anchor={a151:'art-167',a156:'art-307'}[uid];
      const at=toc.findIndex(t=>t.id===anchor);
      if (at<0) throw Error('Review '+uid);
      toc.splice(at,0,...entries);
      const tag=first+' id="'+anchor+'"';
      replaceOnce(tag,articles.map(section).join('')+tag);
    }
    withHeading=withHeading.replace(/^toc_entries: .+$/m,()=> 'toc_entries: '+JSON.stringify(toc))
      .replace(/^sections: \d+/m,'sections: '+toc.length);
  }
  if (uid === 'b37') separate('art-lehrgang','JUST APARIT LI 25 JULÍ 1942','JUST APARIT LI 25 JULÍ 1942');
  if (['b31','b32','b34','b35','b37','b38'].includes(uid))
    separate('art-scoed','SCOED','Devenir membre del SCOED');
  if (uid === 'b66') separate('art-ambition','Ambition mal plazzat','AMBITION MAL PLAZZAT');
  if (uid === 'b69') separate('art-rimarium','Rimarium in Occidental','RIMARIUM IN OCCIDENTAL');
  writeFileSync(resolve(base,'pages/lectura/'+uid+'.md'), withHeading);
  if (uid === 'a38') writeFileSync(resolve(base,'pages/index.md'),withHeading);
}
run(process.env.PYTHON_BIN || 'python', ['pilot/import.py'], process.cwd());
put('pilot/.local/static/lectura/catalog.json','data/readers.json');
writeFileSync(resolve(base,'pages/lectura/index.md'),'---\ntitle: "Facsimiles"\nlayout: "shelf"\n---\n');
run(process.env.PHP_BIN || 'php', [phar, 'build','--no-interaction','--no-ansi'], base);
for (const file of ['reader.css','reader.js','viewport.js','sheet.js'])
  put('themes/cosmoglotta-facsimile/static/'+file,'_site/lectura/'+file);
if (process.argv.includes('--serve'))
  run(process.execPath, [resolve('scripts/serve.mjs'), '8338'], base);
