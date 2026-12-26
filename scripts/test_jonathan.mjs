import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const baseURL=process.env.COSMOGLOTTA_URL||'http://127.0.0.1:8314/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-quic']});
const dir=process.argv[2];
try {
  const page=await browser.newPage({baseURL});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.status()>=400) errors.push(r.url()+' '+r.status());});
  page.setDefaultTimeout(30000);
  async function fit(name,width) {
    await page.setViewportSize({width,height:820});
    await page.evaluate(()=>document.fonts.ready);
    if(dir)await page.screenshot({path:dir+'/'+name+width+'.png'});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+width);
  }
  await page.goto('/');
  for(const w of [320,390,768,1240])await fit('home',w);
  await page.click('.archive-description a[href="/salute-jonathan/"]');
  assert.equal(await page.locator('.chapters li').count(),100);
  for(const w of [1240,768,390,320])await fit('index',w);
  await page.click('.ranges a:last-child');
  await page.click('.chapters li:last-child a');
  assert.equal(await page.locator('h1').innerText(),'Centesim capitul');
  await page.waitForFunction(()=>document.querySelector('audio').duration>865);
  await page.selectOption('#speed','0.75');
  await page.click('#theme');
  const theme=await page.getAttribute('html','data-theme');
  await page.evaluate(async()=>{
    const audio=document.querySelector('audio');
    audio.muted=true;
    audio.currentTime=85;
    await audio.play();
  });
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>85.25);
  await page.evaluate(()=>document.querySelector('audio').pause());
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>=85);
  assert.equal(await page.locator('audio').evaluate(a=>a.playbackRate),.75);
  assert.equal(await page.getAttribute('html','data-theme'),theme);
  await fit('last',320);
  await page.click('.turn a:first-child');
  await page.waitForURL('**/salute-jonathan/capitul-99/');
  await page.waitForSelector('#theme:not([hidden])');
  await page.goto('/salute-jonathan/');
  await page.waitForSelector('#resume:not([hidden])');
  assert.equal(await page.locator('#resume').evaluate(a=>a.pathname),'/salute-jonathan/capitul-99/');
  await page.click('.book-actions .primary-link');
  await page.waitForFunction(()=>document.querySelector('audio').duration>305);
  for(const w of [1240,768,390,320])await fit('first',w);
  await page.click('a[href="#images"]');
  await page.locator('figure img').first().evaluate(i=>i.decode());
  assert.equal(await page.locator('figure details').count(),0);
  assert.equal(await page.locator('figure img[src^="/jonathan/dessins/001/"]').count(),6);
  await page.locator('figure img').evaluateAll(imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode();})));
  await fit('images',320);
  await fit('images',1240);
  for(const n of [2,50,100]){
    await page.goto('/salute-jonathan/capitul-'+n+'/#images');
    const pictures=page.locator('figure img');
    const href=await page.locator('figure a').first().getAttribute('href');
    if(!href.startsWith('/jonathan/dessins/')){
      await page.click('figure:first-of-type summary');
      await page.waitForSelector('figure:first-of-type details[open]');
      continue;
    }
    assert.equal(await page.locator('figure details').count(),0);
    assert.equal(await page.locator('.book-sources a[href="https://creativecommons.org/publicdomain/zero/1.0/"]').count(),1);
    await pictures.evaluateAll(imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode();})));
    for(const width of [320,1240]){
      await fit('drawings-'+n+'-',width);
      assert(await pictures.evaluateAll(imgs=>imgs.every(img=>{
        const box=img.getBoundingClientRect();
        return img.naturalWidth>0 && box.width>0 && box.height>0 && box.right<=innerWidth+1 &&
          img.closest('a').href===img.src && img.alt.trim() &&
          (getComputedStyle(img).objectFit==='contain'||Math.abs(box.height-box.width*img.naturalHeight/img.naturalWidth)<2);
      })),n+' at '+width);
    }
    await pictures.first().click();
    await page.waitForURL(new URL(href,baseURL).href);
    await page.locator('img').first().evaluate(img=>img.decode());
  }
  await page.goto('/sercha/');
  await page.fill('#q','Un mann sta in un cité');
  await page.click('.book-query a');
  await page.waitForSelector('.chapters mark');
  await page.click('.chapters li:first-child a');
  await page.waitForSelector('article mark');
  await page.click('a[href="#parte-1"]');
  await fit('grammar',320);
  await page.click('.publications summary');
  await page.click('.publications a[href="/salute-jonathan/"]');
  await page.waitForSelector('.chapters');
  assert.deepEqual(errors,[]);
  console.log('Salute, Jonathan! OK',baseURL);
} finally {await browser.close();}
