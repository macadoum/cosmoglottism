import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.COSMOGLOTTA_URL || 'http://127.0.0.1:8314/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_BIN, args: ['--disable-quic'] });
const dir = process.argv[2];
if (dir) await mkdir(dir, {recursive:true});
try {
  const page = await browser.newPage({ baseURL });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
  page.setDefaultTimeout(45000);
  const go = async route => {
    const response = await page.goto(route);
    if (response) assert.equal(response.status(), 200, route);
    await page.evaluate(() => document.fonts.ready);
  };
  const fit = async name => {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name);
    if (dir) {
      await page.waitForTimeout(300);
      await page.screenshot({path:dir + '/' + name + '.png'});
    }
  };
  for (const width of [1240, 360, 320, 768]) {
    await page.setViewportSize({width, height: 850});
    await go('/');
    await fit('home' + width);
    await page.click('.catalogue-title a');
    await page.waitForSelector('.guide-tools');
    await fit('years' + width);
    const entries = page.locator('.calendar-issue');
    const count = await entries.count();
    assert([247,255].includes(count));
    const paths = await entries.evaluateAll(nodes => nodes.map(n => n.pathname));
    assert.equal(new Set(paths).size, count);
    assert.equal(await page.locator('#annu-1941 td:has(a + a)').count(), 1);
    assert.equal(await page.locator('#annu-1923 a[aria-label*="Notice"]').count(), 2);
    for (const [q,number] of [['A 52','51–52'], ['B 27','27'], ['A 8','7–8']]) {
      await page.fill('#issue-query',q);
      assert.equal(await page.locator('.calendar-issue:visible').count(),1);
      assert.equal(await page.locator('.calendar-issue:visible').getAttribute('data-number'),number);
    }
    await page.fill('#issue-query','');
    await page.selectOption('[name=annu]','1935');
    assert.equal(await page.locator('.calendar-issue:visible').count(),10);
    await page.selectOption('[name=serie]','B');
    assert.equal(await page.locator('.calendar-issue:visible').count(),4);
    await page.click('.clear-guide');
    await page.fill('#issue-query','1940');
    await page.click('.gap-year a');
    await page.waitForSelector('.time-controls:not([hidden])');
    await page.waitForSelector('#t-1940');
    assert.equal(await page.locator('.event:visible').count(), 1);
    await page.click('[data-step="1"]');
    assert.equal(await page.locator('.event:visible').getAttribute('id'),'t-1941');
    await page.goBack();
    await page.waitForSelector('#t-1940');
    await go('/cronologie/');
    await fit('timeline' + width);
    assert.equal(await page.locator('.event').count(),29);
    await page.selectOption('.time-controls select','1949');
    await page.click('#t-1949 .table-link');
    await page.waitForURL('**/annus/#annu-1949');
    await page.click('header a[href="/autores/"]');
    await page.waitForSelector('#author-query');
    await fit('authors' + width);
    await page.click('[href="#edgar-de-wahl"]');
    await page.waitForSelector('#edgar-de-wahl[open]');
    await fit('wahl' + width);
    await page.fill('#author-query','podobsky');
    await page.waitForSelector('#jaroslav-podobsky');
    await page.fill('#author-query','');
    await page.selectOption('#author-filter','portrait');
    assert.equal(await page.locator('.person:visible').count(),20);
    await page.selectOption('#author-filter','bio');
    assert.equal(await page.locator('.person:visible').count(),24);
    await page.selectOption('#author-filter','B');
    assert.equal(await page.locator('.person:not([hidden]) li[data-series=A]:not([hidden])').count(),0);
    await page.fill('#author-query','Interimari Academie');
    assert.equal(await page.locator('.works a:visible').count(),3);
    await page.click('#ric-berger .works a:visible');
    await page.waitForSelector('#art-5');
    assert(/\/(?:049|b49)\/#art-5$/.test(page.url()),page.url());
    console.log(width,count,'entries, timeline, authors OK');
  }
  await go('/autores/#edgar-de-wahl');
  await page.waitForSelector('#edgar-de-wahl[open]');
  const extra = page.locator('#edgar-de-wahl a[href*="/lectura/a1/#art-liga"]');
  if (await extra.count()) {
    await extra.click();
    await page.waitForSelector('article #art-liga');
    assert.equal(await page.inputValue('#page'),'2');
  }
  await go('/cronologie/#t-1923');
  await page.waitForSelector('.time-controls:not([hidden])');
  await page.click('#t-1923 .source');
  await page.waitForSelector('details#ocr-art-ocr-1-0[open], article #art-ocr-1-0');
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
