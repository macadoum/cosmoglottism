import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const online=!!process.env.PUBLIC_URL;
const baseURL=process.env.PUBLIC_URL||'http://127.0.0.1:8338/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-quic']});
const errors=[];
const plan=JSON.parse(readFileSync('pilot/publications.json'));
const catalog=JSON.parse(readFileSync('CATALOGUE.json'));
const listen=p=>{
  p.setDefaultTimeout(online?60000:6500);
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('response',r=>{if(r.status()>=400) errors.push([r.status(),r.url()])});
};
try {
 const p=await browser.newPage({baseURL,viewport:{width:1280,height:800}});
 listen(p);
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
 const dims=selector=>p.locator(selector).first().boundingBox();
 const geometry=async()=>{
   await settle();
   assert(await p.evaluate(()=>[...document.querySelectorAll('.leaf')].every(el=>{
     const a=el.querySelector('img').getBoundingClientRect();
     const g=el.querySelector('svg').getScreenCTM();
     return Math.abs(a.x-g.e)<.2 && Math.abs(a.y-g.f)<.2 &&
       Math.abs(a.width-g.a*1000)<.2 && Math.abs(a.height-g.d*1000)<.2;
   })));
 };
 const go=async path=>{
   for(let i=0;i<3;i++)try {
     const r=await p.goto(path,{waitUntil:'domcontentloaded'});
     if (r) assert.equal(r.status(),200,path); else await p.waitForTimeout(100);break;
   }catch(e){if(i===2)throw e}
   await p.waitForSelector('.leaf img');
 };
 if(online){
   await goCatalog();
   async function goCatalog(){
     await p.goto('/',{waitUntil:'domcontentloaded'});
     // The eight final B readers supplement the historical archive.
     const historical=catalog.map(e=>e.id);
     const expected=new Set([...historical,...Object.keys(plan)]);
     const entries=await p.locator('.issue-list li').evaluateAll(nodes=>
       nodes.map(li=>li.dataset.series.toLowerCase()+li.dataset.number));
     assert.equal(entries.length,expected.size);
     assert.deepEqual(new Set(entries),expected);
     assert.equal(await p.locator('.reader-access').count(),Object.values(plan).reduce((n,tabs)=>n+1+tabs.length,0));
     await p.locator('a[href="/lectura/a39/#s8/p-1"]').click();
     await p.waitForSelector('[data-doc=s8][aria-selected=true]');
   }
 }
 let count=0, scans=0;
 for(const [id,extra] of Object.entries(plan).filter(([id])=>id.startsWith("a"))){
   await go('/lectura/'+id+'/#p-1/strip');
   const edition=catalog.find(e=>e.id===id);
   const total=extra.length ? edition.pages : edition.views;
   const number=edition.number_label||edition.number;
   assert.equal(await p.innerText('#issues strong'),'Serie A · Nr '+number);
   if(edition.number<=37) {
     const {first:start,labels}=JSON.parse(readFileSync('data/ocr.json'))[id];
     assert.deepEqual(await p.locator('.leaf img').evaluateAll(nodes=>nodes.map(i=>i.alt)),
       labels ?? Array.from({length:total},(_,i)=>'Págine '+(start+i)));
   } else if(edition.pdf_first_view) {
     const labels=await p.locator('.leaf img').evaluateAll(images=>images.map(i=>i.alt));
     assert.equal(labels[0],'Covriment');
     const offset=edition.pdf_facsimile_views?2:edition.pdf_first_view-1;
     assert.equal(labels[offset],'Págine '+edition.pdf_print_start);
     if(edition.number>=106) {
       const folios=labels.filter(l=>l.startsWith('Págine '));
       assert.deepEqual(folios,Array.from({length:edition.pages},(_,i)=>'Págine '+(edition.pdf_print_start+i)));
       const mapped=await p.locator('.leaf:has(polygon) img').evaluateAll(nodes=>nodes.map(i=>i.alt));
       assert.deepEqual(mapped,folios);
       if(id==='a110')assert.deepEqual(labels.slice(8,12),[1,2,3,4].map(i=>'Suplement · '+i));
       if(id==='a126')assert.equal(labels[14],'Figures 4 e 5');
     }
     if(id==='a56')assert.deepEqual(labels.slice(28,30),['Opiniones I','Opiniones II']);
     if(id==='a58')assert.equal(labels.at(-1),'Págine 60');
   }
   if(edition.iiif_pages) {
     const labels=await p.locator('.leaf img').evaluateAll(images=>images.map(i=>i.alt));
     const folios=edition.iiif_pages.map(key=>edition.page_labels?.[key]??key);
     assert.deepEqual(labels,folios.map(f=>typeof f==='number'?'Págine '+f:f));
     const unmapped=await p.locator('.leaf:not(:has(polygon)) img').evaluateAll(images=>images.map(i=>i.alt));
     assert.deepEqual(unmapped,(id==='a156'?[]:edition.iiif_scan_only||[]).map(k=>edition.page_labels?.[k]??'Págine '+k));
   }
   assert.equal(await p.locator('.leaf').count(),total);
   assert.equal(await p.isVisible('#tabs'),!!extra.length);
   const zones=JSON.parse(readFileSync('pilot/'+id+'/zones.json')).zones;
   assert.equal(await p.locator('polygon').count(),zones.length);
   const previews=await p.locator('.leaf img[src$="-s.webp"]').count();
   if(total>=12)assert(previews>5);
   else if(total>=8)assert(previews>0);
   if(edition.number<=37 || ['a139','a151','a156'].includes(id)) {
     const items=JSON.parse(readFileSync('data/ocr.json'))[id].articles;
     for(const {id:key,paragraphs,view} of items) {
       const text=await p.evaluate(key=>document.querySelector('#source').content
         .querySelector('#'+key+' .ocr').textContent,key);
       assert(text.replace(/\s/g,'').includes(paragraphs.join('').replace(/\s/g,'')),id+' '+key);
       assert(zones.some(z=>z.page==='p-'+view && z.article===key));
     }
   }
   await geometry();
   const hits=await p.evaluate(()=>[...document.querySelectorAll('polygon')].map(z=>{
     const source=document.querySelector('#source').content;
     if(!source.querySelector('#'+z.dataset.article))throw Error('Missing '+z.dataset.article);
     return [z.closest('.leaf').dataset.page,z.dataset.article];
   }));
   assert.deepEqual(hits,zones.map(z=>[z.page,z.article]));
   {
     for(let i=0;i<zones.length;i+=online?zones.length:1) {
       const z=zones[i], index=Number(z.page.slice(2))-1;
       await p.selectOption('#page',{value:String(index)});
       await settle();
       const zone=p.locator('polygon').nth(i);
       await zone.click();
       assert.equal(await p.locator('article section').first().getAttribute('id'),z.article);
       assert.equal(await zone.getAttribute('aria-pressed'),'true');
     }
     await p.click('#close');
   }
   count+=hits.length;
   for(const doc of [id,...extra.map(e=>e.id)]) {
     if(doc!==id) {
       await p.click('[data-doc='+doc+']');
       assert.equal(await p.locator('.leaf').count(),extra.find(e=>e.id===doc).count);
       assert.equal(await p.locator('polygon').count(),0);
       assert(await p.isDisabled('#toc'));
     }
     const images=await p.locator('.leaf img').evaluateAll(imgs=>imgs.map(i=>i.dataset.scan));
     scans+=images.length;
     if(!online) await p.evaluate(async urls=>{
       for(const url of urls) {const im=new Image();im.src=url;await im.decode();}
     },images);
     else {
       await p.locator('.leaf img').first().evaluate(i=>i.decode());
       await p.selectOption('#page',{value:String(images.length-1)});
       await settle();
       await p.locator('.leaf img').last().evaluate(i=>i.decode());
     }
   }
   console.log(id,total,hits.length,'zones OK');
 }
 assert.equal(scans,2539);
 assert.equal(count,3566);
 for(const [id,key,page] of [['a44','art-102',16],['a51','art-117',19],['a56','art-133',29],
     ['a61','art-70',17],['a62','art-56',12],['a67','art-162',18],['a75','art-anglic',1],
     ['a77','art-grammatica',8],['a82','art-heroes',10],['a91','art-154',13],['a99','art-vienna',1],
     ['a101','art-61',6],['a105','art-162',15],
     ['a106','art-188',18],['a110','art-58',13],['a121','art-28',6],['a126','art-90',16],
     ['a128','art-4',3],['a132','art-280',13],['a135','art-pipe',18],
     ['a1','art-196',6],['a7','art-ocr-8-0',8],['a9','art-ocr-2-0',2],['a23','art-ocr-5-0',5],
     ['a32','art-30',10],['a34','art-paneuropa',11],['a37','art-96',16],['a139','art-barnum',17],
     ['a151','art-gazette',7],['a156','art-future',14],['a158','art-357',13]]) {
   await go('/lectura/'+id+'/#'+key+'/p-'+page+'/strip');
   await p.waitForSelector('article #'+key);
   assert.equal(await p.inputValue('#page'),String(page-1));
   await p.click('#double'); await p.click('#single');
   await p.waitForSelector('article #'+key);
   await p.click('#close'); await p.click('#toc');
   assert.equal(await p.locator('#choices button').count(),await p.evaluate(()=>
     document.querySelector('#source').content.querySelectorAll('section').length));
   await p.keyboard.press('Escape');
 }
 await go('/lectura/a38/#art-91/p-9/strip');
 await p.waitForSelector('article #art-91');
 await p.click('#plus');
 await p.locator('#reading').evaluate(e=>e.scrollTop=245);
 await settle();
 const before=await dims('#book');
 await p.click('[data-doc=s7]');
 assert.equal(await p.textContent('#total'),'/ 8');
 await p.selectOption('#page',{value:'4'});
 await p.click('#double');
 await p.click('#plus');
 const supURL=p.url();
 await p.click('[data-doc=a38]');
 await settle();
 assert.equal(await p.inputValue('#page'),'8');
 assert.equal(await p.textContent('#scale'),'125%');
 assert.equal(await p.locator('#reading').evaluate(e=>e.scrollTop),245);
 assert.equal(await p.getAttribute('#strip','aria-pressed'),'true');
 assert(Math.abs((await dims('#book')).x-before.x)<1);
 await p.click('[data-doc=s7]');
 assert.equal(p.url(),supURL);
 await p.reload();
 await p.waitForSelector('[data-doc=s7][aria-selected=true]');
 assert.equal(await p.inputValue('#page'),'3');
 await go('/lectura/a38/#p-17');
 assert.equal(await p.getAttribute('[data-doc=s7]','aria-selected'),'true');
 await go('/lectura/a41/#p-16/strip');
 const stage=await dims('#stage'), x=stage.x+stage.width/2,y=stage.y+stage.height/2;
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-490,y+24,{steps:10});await p.mouse.up();
 await settle();
 assert(await p.isHidden('#panel'));
 assert.equal(await p.inputValue('#page'),'16');
 await p.mouse.move(x,y); await p.mouse.wheel(540,0);
 await p.waitForFunction(()=>Number(document.querySelector('#page').value)>=17);
 await p.mouse.wheel(0,-200);
 await p.waitForFunction(()=>parseInt(document.querySelector('#scale').textContent)>100);
 await geometry();
 await p.click('#overview');await settle();
 assert((await dims('#book')).width<=stage.width+1);
 await p.selectOption('#page',{value:'18'});
 await p.locator('[data-page=p-19] [data-article=art-156]').last().click();
 await p.click('#single');await p.click('#double');await p.click('#strip');
 assert.equal(await p.inputValue('#page'),'18');
 assert(await p.isVisible('article #art-156'));
 await geometry();
 await p.click('#fit'); await p.click('#close');
 await p.click('#toc');await p.locator('#choices button').filter({hasText:'Fotografie'}).click();
 assert(await p.isVisible('article #art-171'));
 const phone=await browser.newPage({baseURL,hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
 listen(phone);
 await phone.goto('/lectura/a42/#p-2/strip',{waitUntil:'domcontentloaded'});
 await phone.waitForSelector('.leaf');
 const cdp=await phone.context().newCDPSession(phone);
 const send=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:280,id:1}]:[]});
 await send('touchStart',365);
 for(const x of [300,200,100,20]) await send('touchMove',x);
 await send('touchEnd');
 await phone.waitForFunction(()=>document.querySelector('#page').value==='2');
 assert(await phone.isHidden('#panel'));
 await phone.selectOption('#page',{value:'1'});
 await phone.locator('[data-page=p-2] polygon').last().tap();
 await phone.waitForSelector('article #art-11');
 await phone.tap('[data-doc=s10]');await phone.tap('[data-doc=a42]');
 await phone.waitForSelector('article #art-11');
 for(const [width,height] of [[320,640],[390,844],[768,1024],[844,390]]) {
   await phone.setViewportSize({width,height});
   await phone.waitForTimeout(120);
   assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
     [...document.querySelectorAll('footer,header,#tabs,nav')].every(el=>el.scrollWidth<=el.clientWidth+1)), 'Overflow '+width);
   assert(await phone.evaluate(()=>[...document.querySelectorAll('footer button,footer select')].every(el=>{
     const r=el.getBoundingClientRect();
     return !r.width || el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   })), 'Control obscured at '+width);
   if(process.env.SHOTS)await phone.screenshot({path:process.env.SHOTS+'/strip'+width+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log('2539 scans, 3566 zones, tabs, view state, links, pan, overview and touch OK');
} finally { await browser.close(); }
