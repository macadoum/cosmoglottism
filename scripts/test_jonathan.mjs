import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const baseURL=process.env.COSMOGLOTTA_URL||'http://127.0.0.1:8314/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-quic']});
const dir=process.argv[2];
try {
  const page=await browser.newPage({baseURL,hasTouch:true,colorScheme:'light'});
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
  assert.equal(await page.locator('.site-header #theme').count(),1);
  await page.selectOption('#palette','sepia');
  for(const w of [320,390,768,960,1240])await fit('home',w);
  await page.click('.archive-description a[href="/salute-jonathan/"]');
  assert.equal(await page.locator('.chapters li').count(),100);
  assert.equal(await page.getAttribute('html','data-theme'),'sepia');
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
  const banner = page.locator('.book-cover img');
  assert.equal(await banner.evaluate(async img => {
    await img.decode();
    return img.naturalWidth / img.naturalHeight;
  }), 3);
  await page.waitForSelector('#resume:not([hidden])');
  assert.equal(await page.locator('#resume').evaluate(a=>a.pathname),'/salute-jonathan/capitul-99/');
  await page.click('.book-actions .primary-link');
  await page.waitForFunction(()=>document.querySelector('audio').duration>305);
  await page.locator('#images img').first().evaluate(img=>img.decode());
  for(const w of [1240,768,390,320])await fit('first',w);
  assert.equal(await page.locator('.chapter-nav a').count(),1);
  await page.click('.chapter-nav [rel=next]');
  await page.waitForURL('**/capitul-2/');
  await page.click('.chapter-nav [rel=prev]');
  await page.waitForURL('**/capitul-1/');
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
    if(n===2){
      await page.selectOption('#palette','solarized');
      await page.click('a[href="#parte-1"]');
      await fit('study',1240);
      assert(await page.locator('article b').first().evaluate(b=>getComputedStyle(b).color!==getComputedStyle(b.parentElement).color));
      await page.selectOption('#palette','dracula');
      await page.locator('.vocabulary').evaluate(el=>el.scrollIntoView());
      await fit('vocabulary',1240);
      await page.locator('.di-icon').click();
      assert.equal(await page.locator('#gallery[open]').count(),0);
      assert.equal(await page.locator('#images img[src$="di.webp"]').count(),0);
    }
    assert.equal(await page.getAttribute('html','data-theme'),'dracula');
    assert.equal(await page.locator('figure details').count(),0);
    assert.equal(await page.locator('.book-sources a[href="https://creativecommons.org/publicdomain/zero/1.0/"]').count(),1);
    await pictures.evaluateAll(imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode();})));
    for(const width of [320,1240]){
      await fit('drawings-'+n+'-',width);
      assert(await pictures.evaluateAll(imgs=>imgs.every(img=>{
        const box=img.getBoundingClientRect();
        return img.naturalWidth>0 && box.width>0 && box.height>0 && box.right<=innerWidth+1 &&
          img.closest('button.illustration') && img.alt.trim() &&
          (getComputedStyle(img).objectFit==='contain'||Math.abs(box.height-box.width*img.naturalHeight/img.naturalWidth)<2);
      })),n+' at '+width);
    }
    const url=page.url();
    const modal=page.locator('#gallery');
    await pictures.first().click();
    await modal.waitFor();
    const displayed=modal.locator('img');
    await displayed.evaluate(img=>img.decode());
    assert(await pictures.first().evaluate(img=>img.currentSrc!==img.src));
    assert(await displayed.evaluate(img=>img.currentSrc===img.src));
    assert.equal(await displayed.getAttribute('src'),await pictures.first().getAttribute('src'));
    if(n===2){
      await fit('gallery',1240);
      await fit('gallery',320);
      await modal.locator('.next').click();
      assert.equal(await displayed.getAttribute('src'),await pictures.nth(1).getAttribute('src'));
      await page.keyboard.press('ArrowLeft');
      await modal.locator('.previous').click();
      assert.equal(await displayed.getAttribute('src'),await pictures.last().getAttribute('src'));
      await page.keyboard.press('ArrowRight');
      assert.equal(await displayed.getAttribute('src'),await pictures.first().getAttribute('src'));
      await page.mouse.click(5,180);
      assert.equal(await modal.isVisible(),false);
      await pictures.first().tap();
      const session=await page.context().newCDPSession(page);
      const touch=(type,x)=>session.send('Input.dispatchTouchEvent',{
        type,touchPoints:x ? [{x,y:385}] : []
      });
      await touch('touchStart',245);
      await touch('touchMove',65);
      await touch('touchEnd');
      await session.detach();
      assert.equal(await displayed.getAttribute('src'),await pictures.nth(1).getAttribute('src'));
      await page.touchscreen.tap(6,250);
      await modal.waitFor({state:'hidden'});
    }else if(n===50)await page.keyboard.press('Escape');
    else await modal.locator('.dismiss').click();
    assert.equal(await modal.isVisible(),false);
    assert.equal(page.url(),url);
  }
  await page.goto('/sercha/');
  assert.equal(await page.inputValue('#palette'),'dracula');
  await page.selectOption('#palette','light');
  await page.fill('#q','Un mann sta in un cité');
  await page.click('.book-query a');
  await page.waitForSelector('.chapters mark');
  await page.click('.chapters li:first-child a');
  await page.waitForSelector('article mark');
  await page.click('a[href="#parte-1"]');
  await page.setViewportSize({width:320,height:820});
  await page.locator('.grammar').evaluate(el=>el.scrollIntoView());
  await fit('grammar',320);
  await page.click('.site-header a[href="/biblioteca/"]');
  await page.click('.shelf-head a[href="/salute-jonathan/"]');
  await page.waitForSelector('.chapters');
  assert.deepEqual(errors,[]);
  console.log('Salute, Jonathan! OK',baseURL);
} finally {await browser.close();}
