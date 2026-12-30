import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.COSMOGLOTTA_URL || 'http://127.0.0.1:8314/';
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-quic']});
const dir = process.argv[2];
try {
  const page = await browser.newPage({baseURL});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => {if(r.status() >= 400) errors.push(r.url())});
  page.setDefaultTimeout(40000);
  const fit = async name => {
    await page.evaluate(() => document.fonts.ready);
    if (dir) await page.screenshot({path:dir+'/'+name+'.png'});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1),name);
  };
  await page.goto('/');
  await fit('home');
  for(const [path,series,count,id,word,art,view] of [
    ['cosmoglotta-1951','G',28,'cg266','caligrafie','art-7',7],
    ['cosmoglotta-comunite','C',3,'cc3','Neogallic','art-3',3],
    ['cosmoglotta-modern','M',16,'cm326','hebreic','art-2',2]
  ]) {
    await page.goto('/'+path+'/');
    const unified = ['G','M'].includes(series);
    const line = unified ? '.annual' : '.swiss-line section';
    assert.equal(await page.locator(line+' li .reader-access').count(),count);
    assert.equal(await page.locator(line).count(),({C:2,M:15,G:7,I:6})[series]);
    for(const width of [1240,768,390,320]) {
      await page.setViewportSize({width,height:840});
      await fit(path+width);
    }
    const last = unified ? '.year-strip a:last-child' : '.swiss-years a:last-child';
    await page.click(last);
    await page.waitForSelector(last+'[aria-current]');
    await page.locator(line+' li a:first-child').last().click();
    await page.locator('.leaf img').first().evaluate(img => img.decode());
    await fit(id+'-reader');
    await page.click('#toc');
    await page.waitForSelector('#choices button');
    await page.keyboard.press('Escape');
    await page.click('#issues');
    await page.waitForSelector('#choices a');
    assert.equal(await page.locator('#choices a').count(),count);
    await page.keyboard.press('Escape');
    await page.click('.brand');
    if (unified) await page.goto('/sercha/?serie='+series);
    await page.fill('input[name=q]',word);
    await page.click('button[type=submit]');
    const link='/lectura/'+id+'/#'+art+'/p-'+view;
    const target=page.locator('.search-facsimile[href="'+link+'"]').first();
    await target.waitFor({state:'attached'});
    if (!await target.isVisible()) await target.evaluate(a => { a.closest('details').open=true; });
    assert.equal(await page.inputValue('[name=serie]'),series);
    await fit(id+'-search');
    await target.click();
    await page.waitForSelector('#book polygon[aria-pressed=true][data-article="'+art+'"]');
    assert.equal(await page.inputValue('#page'),String(view-1));
    await page.click('#theme');
    const theme=await page.getAttribute('html','data-theme');
    await page.click('.reading-bar a:nth-child(2)');
    await page.waitForSelector('.reading-bar');
    assert.equal(await page.getAttribute('html','data-theme'),theme);
    await page.waitForSelector('.reading-bar a[href*="'+art+'/p-'+view+'"]');
    await fit(id+'-text');
    await page.goto('/autores/');
    await page.selectOption('#author-filter',series);
    assert(await page.locator('.person:not([hidden])').count()>=2);
    await page.goto('/'+path+'/');
    await page.waitForSelector(line);
    console.log(path,'OK');
  }
  await page.goto('/lectura/cg162/');
  await page.waitForSelector('#page option',{state:'attached'});
  assert.match(await page.locator('#page option').nth(6).getAttribute('title'),/Informator/);
  await page.goto('/lectura/cm330/#art-4/p-4');
  await page.waitForSelector('#book polygon[aria-pressed=true]');
  assert.equal(await page.locator('#page option').count(),12);
  await page.goto('/lectura/cm333/');
  await page.waitForSelector('#page option',{state:'attached'});
  assert.equal(await page.locator('#page option').count(),8);
  assert.deepEqual(errors,[]);
  console.log('Continuation OK',baseURL);
} finally { await browser.close(); }
