import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const online=!!process.env.PUBLIC_URL;
const baseURL=process.env.PUBLIC_URL||'http://127.0.0.1:8338/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-quic']});
const errors=[];
const plan=JSON.parse(readFileSync('pilot/publications.json'));
const listen=p=>{
  p.setDefaultTimeout(online?60000:6500);
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('response',r=>{if(r.status()>=400) errors.push([r.status(),r.url()])});
};
try {
 const p=await browser.newPage({baseURL,viewport:{width:1280,height:800}});
 listen(p);
 const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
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
 let views=0,zones=0,tabs=0;
 await p.goto('/lectura/',{waitUntil:'domcontentloaded'});
 assert.equal(await p.locator('#serie-b ~ a:not(.extra)[href^="/lectura/b"]').count(),107);
 const notices='a[href="/serie-b-1949-1950/"]';
 await p.locator(notices).click();
 assert.equal(await p.locator('li').filter({hasText:/Nr 10[0-7] ·/}).count(),8);
 for(const [id,extras] of Object.entries(plan).filter(([id])=>id.startsWith('b'))){
   await go('/lectura/'+id+'/#p-1/strip');
   assert.match(await p.innerText('#issues'),new RegExp('Serie B · Nr '+id.slice(1)+'\\b'));
   const data=JSON.parse(readFileSync('pilot/series-b/'+id+'.json'));
   const mapping=data.rectangles;
   if (data.missing_folios || data.partial_folio) {
     const gap=data.missing_folios?.join('–') || String(data.partial_folio);
     await p.click('#toc');
     assert((await p.innerText('#choices p')).includes(gap));
     await p.keyboard.press('Escape');
     await p.click('#info');
     assert((await p.innerText('#notice')).includes(gap));
     await p.keyboard.press('Escape');
   }
   if(id==='b86' || id==='b99') {
     const start=id==='b86'?[1,2,3,4,5,6,9,10,11,12]:Array.from({length:12},(_,i)=>i+97);
     assert.deepEqual(await p.locator('.leaf img').evaluateAll(imgs=>imgs.map(im=>im.alt)),start.map(n=>'Págine '+n));
   }
   const seen=new Set();
   for(const tab of [id,...extras.map(e=>e.id)]){
     tabs++;
     if(tab!==id) await p.click('[data-doc='+tab+']');
     await geometry();
     const imgs=await p.locator('.leaf img').evaluateAll(nodes=>nodes.map(el=>el.dataset.scan));
     views+=imgs.length;
     const expected=[];
     for(const url of imgs){
       const key=Number(url.match(/p(\d+)\.webp/)[1]);
       assert(!seen.has(key));seen.add(key);
       expected.push(...mapping[key].map(z=>z[0]));
     }
     const hits=await p.locator('polygon').evaluateAll(nodes=>nodes.map(el=>{
       if(!document.querySelector('#source').content.querySelector('#'+el.dataset.article))throw Error(el.dataset.article);
       return [el.dataset.article,Number(el.closest('.leaf').dataset.page.slice(2))-1];
     }));
     assert.deepEqual(hits.map(h=>h[0]),expected);
     zones+=hits.length;
     await p.evaluate(async ({urls,online})=>{
       for(const url of online&&!urls[0].match(/\/b10[0-7]\//)?[urls[0],urls.at(-1)]:urls){
         const im=new Image();im.src=url;await im.decode();
       }
     },{urls:imgs,online});
     for(let i=0;i<(online?1:hits.length);i++){
       const [key,index]=hits[i];
       await p.selectOption('#page',{value:String(index)});
       await settle();
       const zone=p.locator('polygon').nth(i);
       await zone.click();
       assert.equal(await p.locator('article section').first().getAttribute('id'),key);
       assert.equal(await zone.getAttribute('aria-pressed'),'true');
     }
     if (data.views) {
       assert(await p.locator('#copy').isHidden());
       const extracts = p.locator('article .scan-extract img');
       assert(await extracts.count()>0);
       await extracts.first().evaluate(im=>im.decode());
       assert(await extracts.first().evaluate(im=>im.naturalWidth>0 && im.closest('a').href.startsWith("https://api.onb.ac.at/")));
     }
     await p.click('#close');
     await p.click('#info');
     assert.match(await p.innerText('#original'),/Nationalbibliothek/);
     await p.keyboard.press('Escape');
   }
   assert.equal(seen.size,Object.keys(mapping).length);
   console.log(id,seen.size,'views OK');
 }
 assert.equal(views,1338);assert.equal(zones,2132);assert.equal(tabs,114);
 await p.click('#issues');
 await p.waitForSelector('#choices select');
 assert.equal(await p.inputValue('#choices select'),'B');
 assert.equal(await p.locator('#choices a').count(),107);
 assert.equal(await p.locator('#choices a[href="/lectura/b107/"]').count(),1);
 await p.keyboard.press('Escape');
 for(const [id,article,page] of [['b31','art-scoed',1],['b37','art-lehrgang',2],['b60','art-22',12],
   ['b66','art-ambition',1],['b69','art-rimarium',1],['b95','art-131',10],['b99','art-205',12],
   ['b105','art-7',8],['b105','art-8',8],['b107','art-23',12]]){
   await go('/lectura/'+id+'/#'+article+'/p-'+page+'/strip');
   await p.waitForSelector('article #'+article);
   assert.equal(await p.inputValue('#page'),String(page-1));
   await p.click('#double'); await p.click('#single');
   await p.waitForSelector('article #'+article);
   await p.click('#close');
   await p.click('#toc');
   assert.equal(await p.locator('#choices button').count(),await p.evaluate(()=>
     document.querySelector('#source').content.querySelectorAll('section').length));
   await p.keyboard.press('Escape');
 }
 await go('/lectura/b4/#pedagogic/art-204/p-2/strip');
 await p.waitForSelector('article #art-204');
 await p.click('#double'); await p.click('#single');
 await p.waitForSelector('article #art-204');
 await p.click('#close');
 for (const [width,height] of [[320,640],[390,844],[768,1024],[844,390]]) {
   await p.setViewportSize({width,height});
   await p.waitForTimeout(120);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1&&
     [...document.querySelectorAll('footer,header,#tabs')].every(el=>el.scrollWidth<=el.clientWidth+1)), 'Overflow '+width);
   assert(await p.evaluate(()=>[...document.querySelectorAll('#tabs button,footer button,footer select')].every(el=>{
     const r=el.getBoundingClientRect();
     return !r.width || el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
   })), 'Control obscured at '+width);
   if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/b4-'+width+'.png'});
 }
 assert.deepEqual(errors,[]);
 console.log(views,'views,',zones,'zones,',tabs,'publications OK');
} finally { await browser.close(); }
