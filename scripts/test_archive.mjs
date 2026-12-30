import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.COSMOGLOTTA_URL || 'http://127.0.0.1:8314/';
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_BIN,args:['--disable-quic']});
const data = file => JSON.parse(readFileSync(file+'.json','utf8'));
const records = [
  ...data('CATALOGUE'),
  ...Object.values(data('data/facsimile_ocr')).filter(n => n.path),
  ...data('data/continuation').filter(n => n.series !== 'C'),
  ...data('data/periodica').filter(n => n.series === 'M'),
  ...data('data/narod'), {...data('data/cg317'),id:'cm317',path:data('data/cg317').pdf}
];
const expected = new Map(records.map(n => [n.id,n]));
assert.equal(expected.size,313);
const errors = [];
try {
  const page = await browser.newPage({baseURL});
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {if(r.status()>=400) errors.push(r.url())});
  const go = async route => {
    const response = await page.goto(route);
    if (response) assert.equal(response.status(),200,route);
  };
  const fit = async width => {
    await page.setViewportSize({width,height:820});
    await page.evaluate(() => document.fonts.ready);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1), page.url()+' '+width);
  };
  await go('/');
  assert.equal(await page.locator('.portal-card').count(),9);
  assert.equal(await page.locator('.portal-card:has(img)').count(),9);
  await page.locator('.portal-card img').evaluateAll(images => Promise.all(images.map(img => {
    img.loading = 'eager';
    return img.decode();
  })));
  assert.equal(await page.locator('.site-header nav a').count(),7);
  for (const width of [320,375,768,960,1280]) await fit(width);
  await page.fill('input[name=q]','Occidental');
  await page.click('.archive-search button');
  await page.waitForSelector('#search-results li');
  await page.waitForFunction(()=>[...document.querySelectorAll('.book-query a')].every(a=>/\d/.test(a.textContent)));
  await go('/#numeros');
  await page.waitForURL('**/cosmoglotta/');
  const seen = new Set();
  const ids = selector => page.locator(selector).evaluateAll(nodes=>nodes.map(el=>el.dataset.id));
  const select = value => page.locator('label:has([value="'+value+'"])').click();
  for (let n=1;n<=9;n++) {
    await page.waitForSelector('.annual');
    assert.equal(await page.locator('.annual').count(),n===9?2:6);
    assert.equal(await page.locator('.archive-pages a[title]').count(),9);
    assert.equal(await page.textContent('.archive-pages [aria-current]'),String(n));
    const entries = await page.locator('.issue-list li').evaluateAll(nodes=>nodes.map(el=>({
      id:el.dataset.id, year:el.closest('.annual').dataset.year,
      title:el.querySelector('strong').textContent, period:el.querySelector('strong + span').textContent,
      urls:[...el.querySelectorAll('a')].map(a=>a.getAttribute('href'))
    })));
    assert.deepEqual((await ids('.calendar-issue')).sort(),entries.map(n=>n.id).sort());
    for (const item of entries) {
      const record = expected.get(item.id);
      assert(record && !seen.has(item.id),item.id);
      seen.add(item.id);
      assert.equal(item.title,record.title);
      assert.equal(item.period,record.period);
      assert.equal(item.year,String(record.year));
      assert(item.urls.includes(record.path),record.path);
      if (record.url) assert(item.urls.includes(record.url),record.url);
      if (record.facsimile_path) assert(item.urls.includes('/lectura/'+record.id+'/'));
    }
    await select('liste');
    assert.equal(await page.locator('.archive-item:visible').count(),entries.length);
    await select('calendarium');
    assert.equal(await page.locator('.calendar-issue:visible').count(),entries.length);
    await select('facsimiles');
    if (n<9) await page.click('.archive-pages [rel=next]');
  }
  assert.equal(seen.size,records.length);
  console.log(seen.size,'unique records, 9 pages, three views');
  await page.click('.archive-pages [rel=prev]');
  await page.waitForURL('**/page/8/');
  await page.goBack();
  await page.waitForURL('**/page/9/');
  // The production build writes an absolute canonical destination.
  const alias = await page.request.get('/cosmoglotta/page/1/');
  assert.match(await alias.text(), /http-equiv="refresh" content="0;url=[^"]*\/cosmoglotta\/"/);
  await go('/cosmoglotta/');
  await page.locator('summary',{hasText:'1950'}).click();
  await page.click('[data-annual="1951"]');
  await page.waitForSelector('#annu-1951');
  for (const y of [1922,1950,1951,1972,2000,2026]) {
    await go('/cosmoglotta/'+y+'/');
    await page.waitForSelector('.annual#annu-'+y);
  }
  await go('/annus/');
  assert.equal(await page.locator('.extra').count(),12);
  assert.equal(await page.locator('.season a').count(),2);
  assert.deepEqual(await page.locator('.notice-cover').allTextContents(),['Notice bibliografic','Notice bibliografic','PDF ↗']);
  assert.equal(await page.locator('td[colspan="2"] a[data-id="a7"]').count(),1);
  assert.equal(await page.locator('td[colspan="4"] a[data-id="cm302a"]').count(),1);
  assert.equal(await page.locator('span#annu-1940,span#annu-1980').count(),2);
  await page.fill('#issue-query','302A');
  assert.deepEqual(await ids('.calendar-issue:visible'),['cm302a']);
  await page.fill('#issue-query','');
  await select('B');
  assert.equal(await page.locator('.calendar-issue:visible').count(),107);
  await select('A');
  assert.equal(await page.locator('.calendar-issue:visible').count(),148);
  await select('omni');
  for (const mode of ['calendarium','liste','facsimiles']) {
    await select(mode);
    for (const width of [320,390,768,1024,1280]) await fit(width);
  }
  for (const theme of ['dark','solarized','dracula','sepia','light']) {
    await page.selectOption('#palette',theme);
    assert.equal(await page.getAttribute('html','data-theme'),theme);
    await fit(375);
  }
  await go('/?page=3#numeros');
  await page.waitForURL('**/annus/?vista=facsimiles#annu-1928');
  await go('/lectura/a1/');
  await page.waitForSelector('#book .leaf img');
  await go('/');
  assert.equal(await page.getAttribute('.resume a','href'),'/lectura/a1/');
  await go('/ludes/');
  const episodes = await page.locator('.episodes a').evaluateAll(links=>links.map(a=>[a.getAttribute('href'),a.textContent.trim().slice(3,-2)]));
  assert.equal(episodes.length,4);
  for (const [path,title] of episodes) {
    await go(path);
    await page.getByText(title,{exact:false}).first().waitFor();
    await go('/ludes/');
  }
  const offline = await browser.newPage({baseURL,javaScriptEnabled:false,viewport:{width:360,height:800}});
  await offline.goto('/');
  await offline.keyboard.press('Tab');
  assert.equal(await offline.evaluate(()=>document.activeElement.className),'skip');
  await offline.keyboard.press('Tab');
  await offline.keyboard.press('Tab');
  await offline.keyboard.press('Tab');
  await offline.keyboard.press('Enter');
  await offline.waitForURL('**/cosmoglotta/');
  await offline.click('.archive-pages [rel=next]');
  await offline.waitForSelector('#annu-1928');
  await offline.click('label:has([value=calendarium])');
  assert(await offline.locator('.calendar-issue:visible').count());
  assert.deepEqual(errors,[]);
  console.log('Navigation, filters, keyboard, themes, games and no-script OK');
} finally { await browser.close(); }
