// Run from the repository root with the pilot served on 8338.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = 'http://127.0.0.1:8338/';
const original = 'http://127.0.0.1:18338';
const legacy = spawn(process.execPath,['scripts/serve.mjs','18338'], { windowsHide:true });
const errors = [];
const expected = JSON.parse(readFileSync('pilot/a38/zones.json')).zones;
const listen = page => {
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {if(r.status()>=400) errors.push(r.url())});
};
let browser;
try {
  await once(legacy.stdout, 'data');
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_BIN});
  const p = await browser.newPage({baseURL, permissions:['clipboard-read','clipboard-write']});
  listen(p);
  const old = await browser.newPage({viewport:{width:390,height:844}});
  listen(old);
  const path = '/numeros/a/1927/038/';
  await old.goto(original + path);
  const sections = page => page.evaluate(() => {
    const source = document.querySelector('#source')?.content || document;
    return Object.fromEntries([...source.querySelectorAll('section.review-article')].map(n => {
      const copy=n.cloneNode(true);
      copy.querySelector('#bandeau-suplement')?.remove();
      return [n.id,copy.innerHTML.trim()];
    }));
  });
  const reference = await sections(old);
  assert.equal(Object.keys(reference).length,16);
  assert.equal(await old.locator('.contents li a').count(),16);
  assert(await old.evaluate(()=> document.documentElement.scrollWidth <= innerWidth+1));
  await old.goto(original + '/sercha/');
  await old.fill('#q','transtemporanes');
  await old.click('.search-form button');
  await old.locator('#search-results a[href^="'+path+'"]').first().waitFor();
  await old.close();
  console.log('Legacy A38 mobile, contents and Pagefind OK');
  await p.goto('/');
  await p.waitForSelector('polygon');
  assert.deepEqual(await sections(p),reference);
  const checkGeometry = async () => {
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert(await p.evaluate(()=>[...document.querySelectorAll('.leaf')].every(leaf=>{
      const a = leaf.querySelector('img').getBoundingClientRect();
      const svg = leaf.querySelector('svg');
      const b = svg.getBoundingClientRect();
      const c = new DOMPoint(500,500).matrixTransform(svg.getScreenCTM());
      return ['x','y','width','height'].every(k=>Math.abs(a[k]-b[k])<.1)
          && Math.abs(c.x-a.x-a.width/2)<.1 && Math.abs(c.y-a.y-a.height/2)<.1;
    })));
  };
  let count = 0;
  for(let n=1;n<=16;n++) {
    await p.selectOption('#page',{value:String(n-1)});
    await p.locator('.leaf img').evaluate(img=>img.decode());
    const zones = expected.filter(z=>z.page==='p-'+n);
    assert.equal(await p.locator('polygon').count(),zones.length);
    for(const [i,z] of zones.entries()) {
      const area = p.locator('polygon').nth(i);
      await area.hover();
      assert(await area.evaluate(el=>el.classList.contains('hover')));
      await area.click();
      await p.locator('article > #'+z.article).waitFor();
      assert.equal(await area.getAttribute('aria-pressed'),'true');
      await checkGeometry();
      count++;
    }
    if (zones.length) await p.click('#close');
  }
  assert.equal(count,37);
  console.log('A38 main: 16 scans, 37 hits, 16 article bodies');
  await p.selectOption('#page','0');
  await p.click('#double');
  await p.click('#next');
  assert.equal(await p.locator('.leaf').count(),2);
  await p.locator('polygon').first().focus();
  await p.keyboard.press('Enter');
  await p.waitForSelector('article #art-6');
  assert.equal(await p.locator('polygon[aria-pressed=true]').count(),4);
  await p.keyboard.press('+');
  assert.equal(await p.textContent('#scale'),'125%');
  const box = await p.locator('#stage').boundingBox();
  const x = box.x+box.width/2, y = box.y+box.height/2;
  await p.mouse.move(x,y);
  await p.mouse.wheel(0,-180);
  await p.waitForFunction(()=>parseInt(document.querySelector('#scale').textContent)>125);
  const drag = async (x,y,dx,dy) => {
    await p.mouse.move(x,y); await p.mouse.down();
    await p.mouse.move(x+dx,y+dy,{steps:5}); await p.mouse.up();
  };
  const rect = async selector => (await p.locator(selector).first().boundingBox());
  const prev = await rect('.leaf');
  await drag(x,y,-65,30);
  assert(Math.abs((await rect('.leaf')).x-prev.x+65)<1);
  const grip = await rect('#gutter');
  await drag(grip.x+5,grip.y+50,70,0);
  assert(Math.abs((await rect('#panel')).width-box.x-70)<2);
  await checkGeometry();
  await p.click('#fit');
  assert.equal(await p.textContent('#scale'),'100%');
  await p.click('#full');
  await p.waitForFunction(()=>!!document.fullscreenElement);
  await p.click('#full');
  await p.locator('.leaf').last().locator('polygon').first().click();
  await p.click('#single');
  assert.equal(await p.inputValue('#page'),'2');
  await p.click('#link');
  const permanent = await p.evaluate(()=>navigator.clipboard.readText());
  assert.equal(permanent,baseURL+'#art-6/p-3');
  await p.click('#copy');
  assert((await p.evaluate(()=>navigator.clipboard.readText())).includes('Hodiaŭ'));
  await p.goto(permanent);
  await p.reload();
  await p.locator('article #art-6').waitFor();
  await p.click('#after');
  await p.locator('article #art-68').waitFor();
  await p.click('#before');
  await p.locator('article #art-6').waitFor();
  await p.click('#close');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.inputValue('#page'),'1');
  await p.click('#toc');
  await p.locator('#choices button').filter({hasText:'Postulationes'}).click();
  await p.click('#nota-8-ref a');
  assert(await p.locator('#nota-8').evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight));
  await p.click('#issues');
  await p.selectOption('#choices select','B');
  assert.equal(await p.locator('#choices a').count(),107);
  await p.keyboard.press('Escape');
  await p.click('#info');
  await p.locator('#original[href]').waitFor();
  await p.keyboard.press('Escape');
  console.log('Zoom, pan, resize, keyboard, links, notes, fullscreen, clipboard and menus OK');
  const phone = await browser.newPage({baseURL,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  listen(phone);
  await phone.goto('/#p-15');
  const cdp = await phone.context().newCDPSession(phone);
  const touch = (type,r) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:r ?
    [{x:195-r,y:300,id:1},{x:195+r,y:300,id:2}] : []});
  await touch('touchStart',40);
  for(const r of [50,70,90]) await touch('touchMove',r);
  await touch('touchEnd');
  await phone.waitForFunction(()=>parseInt(document.querySelector('#scale').textContent)>150);
  await phone.tap('#fit');
  await phone.locator('[data-article="art-181"]').tap();
  await phone.locator('article img').evaluate(i=>i.decode());
  for(const [width,height] of [[320,640],[390,844],[430,820],[768,1024],[1366,800]]) {
    await phone.setViewportSize({width,height});
    await phone.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    assert(await phone.evaluate(()=> [...document.querySelectorAll('header,footer,nav,#reading')].every(n=>n.scrollWidth<=n.clientWidth+1) && document.documentElement.scrollWidth<=innerWidth+1), 'Overflow at '+width);
    if(process.env.SHOTS) await phone.screenshot({path:process.env.SHOTS+'/'+width+'.png'});
  }
  assert.deepEqual(errors,[]);
  console.log('Pinch, touch selection and five viewports OK. No JS or HTTP errors.');
} finally {
  legacy.kill();
  await browser?.close();
}
