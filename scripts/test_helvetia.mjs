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
  await page.goto('/annus/');
  assert.equal(await page.locator('.calendar-issue').count(),255);
  assert.equal(await page.locator('.calendar-issue[href*="helvetia"],.calendar-issue[href^="/lectura/h"]').count(),0);
  await page.click('.publications summary');
  await page.click('.site-header a[href="/helvetia/"]');
  assert.equal(await page.locator('.swiss-line li').count(),34);
  assert.equal(await page.locator('.swiss-line section').count(),6);
  for(const width of [1240,768,390,320]) {
    await page.setViewportSize({width,height:840});
    await fit('swiss'+width);
  }
  await page.click('.swiss-years a:last-child');
  await page.click('#annu-1933 .swiss-date a');
  const current = page.locator('#book polygon[aria-pressed=true]').first();
  await current.waitFor();
  assert.equal(await current.getAttribute('data-article'),'art-ocr-3');
  await page.locator('.leaf img').first().evaluate(img => img.decode());
  await fit('fusion');
  await page.click('#theme');
  const theme = await page.getAttribute('html','data-theme');
  await page.click('.reading-bar a:nth-child(2)');
  await page.waitForSelector('.reading-bar');
  assert.equal(await page.getAttribute('html','data-theme'),theme);
  assert.match(await page.textContent('#ocr-art-ocr-3'),/Post un existentie/);
  await fit('continuous');
  await page.goto('/helvetia/');
  await page.fill('input[name=q]','reminiscenties');
  await page.click('button[type=submit]');
  await page.waitForSelector('.search-facsimile');
  assert.equal(await page.inputValue('[name=serie]'),'H');
  const result = page.locator('.search-facsimile[href^="/lectura/h192902/#art-101"]').first();
  await result.click();
  await current.waitFor();
  assert.equal(await current.getAttribute('data-article'),'art-101');
  assert.equal(await page.inputValue('#page'),'14');
  await page.setViewportSize({width:1180,height:850});
  await page.click('#toc');
  await page.waitForSelector('#choices button');
  await page.keyboard.press('Escape');
  await page.click('#issues');
  await page.waitForSelector('#choices a[href^="/lectura/h"]');
  assert.equal(await page.locator('#choices a[href^="/lectura/h"]').count(),34);
  await page.goto('/sercha/?q=carriera+independent&serie=H&textu=ocr');
  await page.waitForSelector('.search-facsimile[href="/lectura/h193311/#art-ocr-3/p-3"]');
  await page.locator('#search-results li:has(a[href*="h193311"]) a:has(mark)').first().click();
  await page.waitForSelector('#occurrence-trovat');
  await fit('match');
  await page.goto('/autores/');
  await page.selectOption('#author-filter','H');
  assert.equal(await page.locator('.person:not([hidden])').count(),3);
  assert.equal(await page.locator('.person [data-series=H]').count(),11);
  await page.goto('/helvetia/nr-1928-11/');
  await page.waitForURL('**/lectura/h192811/');
  await page.locator('.leaf img').first().evaluate(img => img.decode());
  assert.deepEqual(errors,[]);
  console.log('Helvetia OK',baseURL);
} finally {
  await browser.close();
}
