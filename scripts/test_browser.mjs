import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.COSMOGLOTTA_URL || 'http://127.0.0.1:8314/';
const screenshots = process.argv[2] || 'verification/local';
const catalogue = JSON.parse(await readFile('CATALOGUE.json', 'utf8'));
await mkdir(screenshots, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_BIN,
});
const profiles = [
  ['ordinateur', { viewport: { width: 1440, height: 1080 } }],
  ['tablette', { ...devices['iPad Mini'], viewport: { width: 768, height: 1024 } }],
  ['telephone', { ...devices['iPhone 13'], defaultBrowserType: 'chromium' }],
];
const errors = [];
const result = [];

async function load(page, path, status = 200) {
  const response = await page.goto(path, { waitUntil: 'networkidle' });
  assert.equal(response.status(), status, path);
  await page.locator('h1').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  const dims = await page.evaluate(() => ({
    width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
  }));
  assert.ok(dims.scroll <= dims.width + 1, `Débordement sur ${path}: ${JSON.stringify(dims)}`);
  assert.equal(await page.locator('html').getAttribute('lang'), 'ie');
}

async function search(page, query, expected) {
  await page.locator('#q').fill(query);
  await page.getByRole('button', { name: 'Serchar' }).click();
  if (expected) {
    const resultLink = page.locator(`#search-results a[href="${expected}"]`);
    await resultLink.waitFor();
    assert.ok(await page.locator('#search-results mark').count());
    await resultLink.click();
    await page.waitForURL(new URL(expected, baseURL).href);
  } else {
    await page.getByText('Null resultate.', { exact: true }).waitFor();
  }
}

try {
  for (const [profile, settings] of profiles) {
    const context = await browser.newContext({ baseURL, ...settings });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(`${profile}: ${error.message}`));
    page.on('response', response => {
      if (response.status() >= 400 && !response.url().endsWith('/verification-inconnue/')) {
        errors.push(`${profile}: ${response.status()} ${response.url()}`);
      }
    });
    await load(page, '/');
    const cards = page.locator('.issue-list li:visible');
    assert.equal(await cards.count(), 4);
    if (profile === 'ordinateur') await page.screenshot({path: `${screenshots}/accueil.png`});
    await page.locator('[name=serie]').selectOption('B');
    assert.equal(await cards.count(), 1);
    await page.locator('[name=annu]').selectOption('1950');
    await page.getByText('Null númere por ti selection.').waitFor();
    await page.locator('[name=serie]').selectOption('');
    assert.equal(await cards.count(), 1);
    await page.locator('[name=annu]').selectOption('');
    await page.locator('[name=ordine]').selectOption('number');
    assert.equal(await cards.first().getAttribute('data-number'), '1');
    await page.locator('[name=ordine]').selectOption('series');
    assert.equal(await cards.last().getAttribute('data-series'), 'B');
    for (const [index, issue] of catalogue.entries()) {
      await load(page, issue.path);
      assert.equal(await page.locator('.review-article').count(), issue.sections);
      assert.equal(await page.locator('.page-marker[id]').count(), issue.page_markers.length);
      const natural = await page.locator('.lead-figure img').evaluate(img => img.naturalWidth);
      assert.ok(natural > 0);
      if (profile !== 'tablette') await page.screenshot({path: `${screenshots}/${issue.id}-${profile}.png`});
      if (profile === 'telephone') await page.locator('.contents summary').click();
      const toc = page.locator('.contents a').first();
      const hash = await toc.getAttribute('href');
      await toc.click();
      assert.equal(new URL(page.url()).hash, hash);
      const next = page.locator(`${hash} nav a`).last();
      const nextHash = await next.getAttribute('href');
      await next.click();
      assert.equal(new URL(page.url()).hash, nextHash);
      await page.locator('.page-index summary').click();
      const printed = page.locator('.page-index a').last();
      const pageHash = await printed.getAttribute('href');
      await printed.click();
      assert.equal(new URL(page.url()).hash, pageHash);
      await page.locator('.reading-modes a').last().click();
      await load(page, issue.facsimile_path);
      if (issue.pdf) {
        const pdf = await page.locator('object').getAttribute('data');
        const response = await context.request.head(pdf);
        assert.equal(response.headers()['content-type'], 'application/pdf');
      } else {
        assert.equal(await page.locator('.scan-pages figure').count(), issue.views);
      }
      await page.getByRole('link', {name: 'Edition digital'}).click();
      await page.waitForURL(new URL(issue.path, baseURL).href);
      if (index < catalogue.length - 1) {
        await page.locator('[rel=next]').click();
        await page.waitForURL(new URL(catalogue[index + 1].path, baseURL).href);
      }
    }
    const queries = [
      ['transtemporanes', catalogue[0].path], ['wapiti', catalogue[1].path],
      ['mimeografat', catalogue[2].path], ['alfabet Braille', catalogue[3].path],
      ['xyztrouvaillexyz', null]
    ];
    for (const [query, expected] of queries) {
      await load(page, '/sercha/');
      await search(page, query, expected);
    }
    await load(page, '/verification-inconnue/', 404);
    result.push({ profile, editions: catalogue.length, facsimiles: catalogue.length, recherches: queries.length });
    await context.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${screenshots}/navigateur.json`, JSON.stringify({ result, errors }, null, 2));
  console.log(JSON.stringify({ result, errors }, null, 2));
} finally {
  await browser.close();
}
