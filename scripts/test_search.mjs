import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.COSMOGLOTTA_URL || 'http://127.0.0.1:8314/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN, args: ['--disable-quic'] });
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => { if (!r.ok() && r.status() >= 400) errors.push(r.url()); });
  const results = page.locator('#search-results > li');
  const nav = page.locator('.search-pages').first();
  const select = (name, value) => page.selectOption(`select[name=${name}]`, value);
  const check = async (label, count) => {
    await page.waitForFunction(label =>
      document.querySelector('#search-status')?.textContent.replaceAll('\u202f', '') === label, label);
    assert.equal(await results.count(), count);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    // The Narod web editions have no corresponding scan.
    const withoutScans = results.locator('li:has(> a[href^="/cosmoglotta-modern/nr-2"]):not(:has(.search-facsimile)) mark, li:has(> a[href^="/cosmoglotta-modern/nr-30"]):not(:has(.search-facsimile)) mark');
    assert.equal(await results.locator('a.search-facsimile').count() + await withoutScans.count(), await results.locator('mark').count());
    console.log(label);
  };
  const full = n => '12221 occurrenties in 344 númeres · Págine ' + n + ' de 35';
  const checkLink = async link => {
    const href = await link.getAttribute('href');
    await link.click();
    await page.waitForURL(new URL(href, baseURL).href);
    await page.waitForSelector('#occurrence-trovat');
    assert.match(await page.textContent('#occurrence-trovat'), /occidental/i);
    await page.goBack();
  };
  const checkScan = async link => {
    const href = await link.getAttribute('href');
    if (!href.startsWith('/lectura/')) return; // Standalone builds use the classic viewer.
    const [article, folio] = href.split('#')[1].split('/').slice(-2);
    await link.click();
    await page.waitForURL(new URL(href, baseURL).href);
    const zone = page.locator('#book polygon[aria-pressed="true"]').first();
    await zone.waitFor();
    assert.equal(await zone.getAttribute('data-article'), article);
    assert.equal(await page.inputValue('#page'), String(Number(folio.slice(2)) - 1));
    await page.locator('.leaf img').first().evaluate(img => img.decode());
    await page.goBack();
  };
  await page.goto('/sercha/?q=Occidental');
  await check(full(1), 10);
  await checkScan(results.first().locator('.search-facsimile').first());
  await check(full(1), 10);
  await nav.getByRole('link', {name:'Págine 35', exact:true}).click();
  await check(full(35), 4);
  await page.reload();
  await check(full(35), 4);
  assert(!await nav.getByLabel('Págine secuent').count());
  await checkLink(results.last().locator('a').first());
  await check(full(35), 4);
  await select('serie', 'B');
  await check('4465 occurrenties in 107 númeres · Págine 1 de 11', 10);
  assert(!new URL(page.url()).searchParams.has('page'));
  await nav.getByLabel('Págine secuent').click();
  await check('4465 occurrenties in 107 númeres · Págine 2 de 11', 10);
  assert.equal(new URL(page.url()).searchParams.get('serie'), 'B');
  await page.goBack();
  await check('4465 occurrenties in 107 númeres · Págine 1 de 11', 10);
  await select('annu', '1935');
  await check('460 occurrenties in 4 númeres', 4);
  await select('textu', 'ocr');
  await check('Null resultate.', 0);
  assert(await nav.isHidden());
  await page.click('.reset-filters');
  await check(full(1), 10);
  assert.equal(await page.inputValue('#q'), 'Occidental');

  // The 1926 issues now use the reviewed editorial text.
  await page.goto('/sercha/?q=Occidental&serie=A&annu=1926&textu=ocr&page=999');
  await check('Null resultate.', 0);
  await select('textu','editorial');
  await check('129 occurrenties in 6 númeres', 6);
  assert(!new URL(page.url()).searchParams.has('page'));
  const a32 = results.filter({ hasText: 'Kosmoglott A 32' });
  await a32.locator('summary').click();
  await checkLink(a32.locator('a:has(mark)').last());
  await check('129 occurrenties in 6 númeres', 6);
  if (!(await a32.locator('details').evaluate(d => d.open))) await a32.locator('summary').click();
  await checkScan(a32.locator('details .search-facsimile').last());
  await check('129 occurrenties in 6 númeres', 6);
  assert.equal(await page.locator('.ocr-label').count(), 0);
  await page.setViewportSize({width:320,height:700});
  await page.goto('/sercha/?q=lingue+international&page=11');
  await check('1784 occurrenties in 304 númeres · Págine 11 de 31', 10);
  await page.fill('#q','xyztrouvaillexyz');
  await page.click('button[type=submit]');
  await check('Null resultate.', 0);
  await page.goto('/sercha/?q=Co+je+Occidental&serie=B&annu=1935');
  const bulletin = results.locator('.search-facsimile').first();
  await bulletin.waitFor();
  if ((await bulletin.getAttribute('href')).startsWith('/lectura/')) {
    assert.equal(await bulletin.getAttribute('href'), '/lectura/b2/#praha3/art-195/p-1');
    await checkScan(bulletin);
    await page.goto('/sercha/?q=Contenete&annu=1927');
    const contents = results.locator('.search-facsimile[href="/lectura/a39/#art-6"]').first();
    assert.match(await contents.innerText(), /Sin zone/i);
    await contents.click();
    await page.waitForSelector('article .text-only-note');
    assert.equal(await page.locator('article .text-only').getAttribute('id'), 'art-6');
    assert.equal(await page.locator('#book polygon[aria-pressed=true]').count(), 0);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
