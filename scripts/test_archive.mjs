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
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  page.setDefaultTimeout(30000);
  const items=page.locator('.archive-item:visible');
  const select=(key,value)=>page.selectOption('[name="'+key+'"]',value);
  const visibleYears=()=>page.locator('.swiss-line section:visible').evaluateAll(nodes=>nodes.map(el=>el.dataset.year));
  const take=async name=>{
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('.archive-item:visible img').first().evaluate(img=>img.decode());
    if(dir)await page.screenshot({path:dir+'/'+name+'.png'});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),name);
  };
  await page.goto('/#numeros');
  const size=await page.locator('.archive-item').count();
  assert([247,255].includes(size));
  assert.equal(await page.locator('.archive-item img').count(),size-2);
  assert.equal(await page.locator('.notice-cover').count(),2);
  assert.equal(await page.locator('.swiss-line section').count(),29);
  assert.equal(await page.locator('.swiss-date a').count(),29);
  const seen=new Set();
  for(let n=1;n<=10;n++){
    const paths=await items.evaluateAll(nodes=>nodes.map(a=>a.pathname));
    for (const path of paths) {assert(!seen.has(path),path);seen.add(path);}
    const dates=await items.evaluateAll(nodes=>nodes.map(a=>a.parentElement.dataset.date));
    assert.deepEqual(dates,[...dates].sort());
    assert.equal(await page.locator('.archive-pages [aria-current]').textContent(),String(n));
    if(n<10)await page.locator('.swiss-years [aria-label="Págine secuent"]').click();
  }
  assert.equal(seen.size,size);
  await page.reload();
  assert.deepEqual(await visibleYears(),['1949','1950']);
  if(size===255){
    assert(await page.locator('.archive-item[href="/lectura/b107/"]').isVisible());
    assert.equal(await page.locator('.supplement-link').count(),12);
    assert.equal(await page.locator('.reader-access').count(),257);
  }
  await page.locator('.archive-pages a').first().click();
  assert.deepEqual(await visibleYears(),['1946','1947','1948']);
  await page.goBack();
  assert.deepEqual(await visibleYears(),['1949','1950']);
  await select('serie','B');
  assert.deepEqual(await visibleYears(),['1935','1936','1937']);
  assert.equal(await items.count(),14);
  await select('annu','1922');
  assert(await page.locator('.no-results').isVisible());
  await select('serie','');
  assert.equal(await items.count(),10);
  await select('annu','');
  await select('ordine','number');
  assert.equal(await items.count(),12);
  await select('ordine','series');
  await page.locator('.archive-pages').getByLabel('Págine '+Math.ceil(size/12),{exact:true}).click();
  assert.equal(await items.last().evaluate(a=>a.parentElement.dataset.series),'B');
  await select('ordine','date');
  assert.equal(await items.count(),18);
  await page.locator('.swiss-years a[href="#annu-1923"]').click();
  await page.waitForSelector('.swiss-years [data-year="1923"][aria-current]');
  assert(await page.locator('#annu-1923 .notice-cover').first().isVisible());
  await page.goto('/#annu-1940');
  await page.waitForSelector('#annu-1940');
  assert.equal(await page.locator('#annu-1940 li').count(),0);
  for(const width of [1240,768,390,320]) {
    await page.setViewportSize({width,height:855});
    await page.goto('/#numeros');
    await take('archive'+width);
    await page.goto('/?annu=1935#numeros');
    assert.equal(await items.count(),10);
    await take('both'+width);
    await page.goto('/?page=1000#numeros');
    assert.deepEqual(await visibleYears(),['1949','1950']);
    await take('last'+width);
    console.log(width,'OK');
  }
  if(size===255) {
    await page.goto('/?serie=B&annu=1935#numeros');
    await items.first().click();
    await page.locator('.leaf img').first().evaluate(img=>img.decode());
    await page.goBack();
    await page.locator('.reader-access:visible').first().click();
    await page.waitForSelector('.reading-bar');
  }
  assert.deepEqual(errors,[]);
  console.log('Archive OK',size,baseURL);
} finally {await browser.close();}
