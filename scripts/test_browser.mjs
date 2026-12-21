import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.COSMOGLOTTA_URL || 'http://127.0.0.1:8314/';
const screenshots = process.argv[2] || 'verification/local';
const catalogue = JSON.parse(await readFile('CATALOGUE.json', 'utf8'));
const editionsById = new Map(catalogue.map(issue => [issue.id, issue.path]));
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
    const resultLink = page.locator(`#search-results a[href^="${expected}?trova="]`).first();
    const next = page.locator('.search-pages').first().getByLabel('Págine secuent');
    await page.waitForSelector('#search-results > li');
    while (!await resultLink.count() && await next.count()) {
      await next.click();
      await page.waitForSelector('#search-results > li');
    }
    await resultLink.waitFor();
    const word = await resultLink.locator('mark').textContent();
    const address = await resultLink.getAttribute('href');
    await resultLink.click();
    await page.waitForURL(new URL(address, baseURL).href);
    const match = page.locator('#occurrence-trovat');
    await match.waitFor();
    assert.ok(word.startsWith(await match.textContent()));
    await page.waitForFunction(() => document.activeElement?.id === 'occurrence-trovat');
    await page.locator('.historical-figure img').evaluateAll(async images => {
      await Promise.all(images.map(image => {
        image.loading = 'eager';
        return image.decode();
      }));
    });
    await page.waitForFunction(() => {
      const element = document.getElementById('occurrence-trovat');
      const box = element.getBoundingClientRect();
      return box.bottom > 0 && box.top < innerHeight;
    }).catch(error => { throw new Error(`Occurrence hors de l’écran pour « ${query} » sur ${page.url()}`, { cause: error }); });
  } else {
    await page.getByText('Null resultate.', { exact: true }).waitFor();
  }
}

async function checkNoOverlap(sheet) {
  const overlap = await sheet.evaluate(element => {
    const pictures = [...element.querySelectorAll('.print-illustration')]
      .map(figure => figure.getBoundingClientRect());
    const walker = document.createTreeWalker(element.querySelector('.print-flow'), NodeFilter.SHOW_TEXT);
    for (let text; text = walker.nextNode();) {
      if (!text.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(text);
      for (const rect of range.getClientRects()) {
        if (pictures.some(picture =>
          Math.min(picture.right, rect.right) - Math.max(picture.left, rect.left) > 2 &&
          Math.min(picture.bottom, rect.bottom) - Math.max(picture.top, rect.top) > 2)) {
          return text.data.trim().slice(0, 60);
        }
      }
    }
    return null;
  });
  assert.equal(overlap, null, `Texte sur une illustration de ${await sheet.getAttribute('id')}`);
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
    const credit = page.locator('.footer-inner > :first-child');
    assert.equal(await credit.textContent(), 'Creat con Cecil');
    assert.equal(await credit.getAttribute('href'), 'https://cecil.app/');
    const items = page.locator('.issue-list li');
    const visible = page.locator('.issue-list li:visible');
    const pages = page.locator('.archive-pages');
    const count = await items.count();
    assert(count >= catalogue.length);
    assert.equal(await visible.count(), 10);
    if (profile === 'ordinateur') await page.screenshot({path: `${screenshots}/accueil.png`});
    await pages.getByLabel('Págine secuent').click();
    assert.equal(new URL(page.url()).searchParams.get('page'), '2');
    assert.equal(await visible.first().getAttribute('data-year'), '1923');
    await page.locator('[name=serie]').selectOption('B');
    assert(!new URL(page.url()).searchParams.has('page'));
    assert.equal(await visible.count(), 10);
    assert.equal(await visible.first().getAttribute('data-series'), 'B');
    await page.locator('[name=annu]').selectOption('1922');
    await page.getByText('Null númere por ti selection.').waitFor();
    assert(await pages.isHidden());
    await page.locator('[name=serie]').selectOption('');
    assert.equal(await visible.count(), catalogue.filter(issue => issue.year === 1922).length);
    await page.locator('[name=annu]').selectOption('');
    await page.locator('[name=ordine]').selectOption('number');
    assert.equal(await visible.first().getAttribute('data-number'), '1');
    await page.locator('[name=ordine]').selectOption('series');
    await pages.getByLabel('Págine ' + Math.ceil(count / 10), {exact: true}).click();
    assert.equal(await visible.last().getAttribute('data-series'), 'B');
    await page.locator('.archive-search input').fill('lingue international');
    await page.locator('.archive-search button').click();
    await page.waitForURL(new URL('/sercha/?q=lingue+international', baseURL).href);
    await page.locator('#search-results > li').first().waitFor();
    let printedPages = 0;
    for (const [index, issue] of catalogue.entries()) {
      await load(page, issue.path);
      if (issue.number_label) assert.ok((await page.locator('h1').textContent()).includes(issue.number_label));
      if (!issue.transcript) {
        assert.equal(await page.locator('.theme-choice').count(), 0);
        assert.equal(await page.locator('.editorial-note:visible').count(), 1);
        if (issue.facsimile_path) {
          await page.getByRole('link', { name: 'Aperter li facsimile' }).click();
          await page.waitForURL(new URL(issue.facsimile_path, baseURL).href);
          const pdf = await page.locator('object').getAttribute('data');
          const response = await context.request.head(pdf);
          assert.equal(response.status(), 200);
          assert.equal(response.headers()['content-type'], 'application/pdf');
        } else {
          assert.equal(await page.getByRole('link', { name: 'Aperter li facsimile' }).count(), 0);
        }
        continue;
      }
      assert.equal(await page.locator('.review-article').count(), issue.sections);
      assert.equal(await page.locator('.page-marker[id]').count(), issue.page_markers.length);
      if (issue.id === 'b5') {
        const accounts = page.locator('table').filter({ has: page.getByRole('columnheader', { name: 'Dan krones' }) });
        assert.equal(await accounts.getByRole('columnheader').count(), 4);
      }
      const natural = await page.locator('.lead-figure img').evaluate(img => img.naturalWidth);
      assert.ok(natural > 0);
      if (profile !== 'tablette') await page.screenshot({path: `${screenshots}/${issue.id}-${profile}.png`});
      if (await page.locator('.contents').getAttribute('open') === null) {
        await page.locator('.contents summary').click();
      }
      const toc = page.locator('.contents a').first();
      const hash = await toc.getAttribute('href');
      await toc.click();
      assert.equal(new URL(page.url()).hash, hash);
      await page.waitForFunction(anchor =>
        document.querySelector(`.contents [href="${anchor}"]`)?.getAttribute('aria-current') === 'location', hash);
      assert.equal(await page.locator('.article-nav').count(), 0);
      await page.locator('.page-index summary').click();
      const printed = page.locator('.page-index a').last();
      const pageHash = await printed.getAttribute('href');
      const lastPage = issue.page_markers.at(-1);
      assert.equal(await printed.textContent(), String(issue.page_labels?.[lastPage] ?? lastPage));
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
        if (issue.id === 'b4') {
          assert.equal(await page.locator('.scan-pages a[href*="13191A5C"]').count(), 4);
        }
        if (issue.id === 'b14') {
          assert.equal(await page.locator('#scan-108 a[href*="13191A5E"]').count(), 1);
        }
        if (issue.id === 'b16') {
          assert.equal(await page.locator('.scan-pages figure').last().getAttribute('id'), 'scan-108');
          assert.equal(await page.locator('#scan-108 a[href*="13191A61"]').count(), 1);
        }
        if (issue.id === 'b21') {
          assert.equal(await page.locator('#scan-203 a[href*="13191A64"]').count(), 1);
          assert.equal(await page.locator('#scan-301 a[href*="13191A60"]').count(), 1);
        }
      }
      await page.getByRole('link', {name: 'Edition digital'}).click();
      await page.waitForURL(new URL(issue.path, baseURL).href);
      if (index < catalogue.length - 1) {
        await page.locator('[rel=next]').click();
        await page.waitForURL(new URL(catalogue[index + 1].path, baseURL).href);
      }
      await load(page, issue.path + '?tema=original');
      const chooser = page.locator('select.print-jump');
      await chooser.waitFor();
      assert.equal(await page.locator('.page-index').isVisible(), false);
      const first = issue.page_markers[0];
      const last = issue.page_markers.at(-1);
      assert.equal(await chooser.inputValue(), String(first));
      assert.equal(await page.locator('[data-print-direction="-1"]').isDisabled(), true);
      const response = await context.request.get(`/pagines/${issue.id}.json`);
      const frames = await response.json();
      assert.equal(frames.length, issue.page_markers.length);
      printedPages += frames.length;
      for (const frame of frames) {
        await chooser.selectOption({ value: String(frame.page) });
        const sheet = page.locator(`#p-${frame.page}.print-sheet`);
        assert.equal(await page.locator('.print-sheet').count(), 1);
        assert.equal(await page.locator('.reader-facsimile').getAttribute('href'), frame.source);
        assert.ok(await sheet.evaluate(element => element.scrollWidth <= element.clientWidth + 1),
          `Débordement sur ${issue.id}, p. ${frame.page}`);
        const label = issue.page_labels?.[frame.page] ?? frame.page;
        assert.equal(await chooser.locator('option:checked').textContent(), String(label));
        if (typeof label === 'number') {
          assert.equal(await sheet.locator('.print-folio').textContent(), String(label));
        } else {
          assert.equal(await sheet.locator('.print-folio').count(), 0);
        }
        assert.equal(await sheet.locator('.print-illustration').count(), frame.figures.length);
        assert.ok((await sheet.locator('.print-flow').textContent()).trim().length);
        for (const figure of frame.figures) {
          const measurements = await sheet.locator(`#${figure.id}`).evaluate(async element => {
            const image = element.querySelector('img');
            await image.decode();
            const box = element.getBoundingClientRect();
            const canvas = element.parentElement.getBoundingClientRect();
            return { x: (box.x - canvas.x) / canvas.width, y: (box.y - canvas.y) / canvas.width };
          });
          assert.ok(Math.abs(measurements.x - figure.box[0]) < .003);
          assert.ok(Math.abs(measurements.y - figure.box[1] * frame.ratio) < .003);
        }
        if (frame.figures.length) await checkNoOverlap(sheet);
      }
      assert.equal(await chooser.inputValue(), String(last));
      assert.equal(await page.locator('[data-print-direction="1"]').isDisabled(), true);
      await page.locator('[data-print-direction="-1"]').click();
      assert.equal(await chooser.inputValue(), String(issue.page_markers.at(-2)));
      await page.locator('[data-print-direction="1"]').click();
      assert.equal(await chooser.inputValue(), String(last));
      const illustratedPage = {
        a100: ['11', 'a100-pages-originales'],
        a101: ['28', 'a101-dessines'],
        b1: ['3', 'b1-insignes'],
        b2: ['14', 'b2-insignes'],
      }[issue.id];
      if (profile === 'ordinateur' && illustratedPage) {
        const [printedPage, filename] = illustratedPage;
        await chooser.selectOption(printedPage);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({path: `${screenshots}/${filename}.png`});
      }
      if (issue.id === 'a158') {
        await chooser.selectOption('121');
        const page121 = page.locator('#p-121');
        assert.equal(await page121.locator('.edition-divider').count(), 2);
        assert.equal(await page121.locator('.edition-credit').count(), 2);
        assert.equal(await page121.locator('.dash-line').count(), 10);
        assert.equal(await page121.getByRole('heading', { name: 'Lingual Complication in Koréa' }).count(), 1);
        if (profile !== 'tablette') {
          await page.evaluate(() => window.scrollTo(0, 0));
          await page.screenshot({path: `${screenshots}/a158-page121-${profile}.png`});
        }
        if (profile === 'ordinateur') {
          await page121.screenshot({path: `${screenshots}/a158-page121-integrale.png`});
        }
      }
      await page.locator('.theme-choice').selectOption('gabinete');
      assert.equal(await page.locator('html').getAttribute('data-reading-theme'), 'gabinete');
      assert.equal(await page.locator('.transcription:visible').count(), 1);
      if (profile === 'ordinateur' && issue.id === 'a158') {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({path: `${screenshots}/a158-gabinete-nocturn.png`});
      }
      await page.reload({waitUntil:'networkidle'});
      assert.equal(await page.locator('.theme-choice').inputValue(), 'gabinete');
      await page.locator('.theme-choice').selectOption('continu');
    }
    const queries = [
      ['transtemporanes', 'a38'], ['wapiti', 'a100'],
      ['mimeografat', 'b1'], ['alfabet Braille', 'a158'],
      ['Saareeste', 'a39'], ['automatisme', 'a101'],
      ['Segerstähl', 'b2'], ['Leipziger Allerlei', 'b3'],
      ['Monario', 'a40'], ['Grabowski', 'a41'], ['Rosselló', 'a42'],
      ['mollat', 'a43'], ['Asakawa', 'a44'], ['Aristippos', 'a45'],
      ['ultravioletti', 'a46'], ['naufrageant', 'a47'], ['Mundlingues', 'a48'],
      ['Kuechenmeister', 'a49'], ['scrimachine', 'a50'], ['Obliviates', 'a51'],
      ['Aristipp', 'a53'], ['triplic', 'a54'], ['Ibsen', 'a55'], ['Ossiannilsson', 'a56'],
      ['ínjustmen obliviat', 'a57'], ['historic follies', 'a58'], ['Comercial English', 'a59'],
      ['Mauthner', 'a60'], ['Halberstadt', 'a61'], ['Cicade e formíca', 'a62'],
      ['duplic consonantes', 'a64'], ['Radio-dramas', 'a65'], ['Alois Richard Nykl', 'a66'],
      ['Analitic e syntetic', 'a67'], ['Fürstenfeld', 'a68'], ['Idéographie mathématique', 'a69'],
      ['Glacial cosmologie', 'a70'], ['Principies de Novial', 'a71'],
      ['Influentie del lingue anglés', 'a72'], ['Amical concurrentie', 'a73'],
      ['Charade cruceatori', 'a74'], ['Sven Erik Krikortz', 'a75'],
      ['artificial derivation', 'a76'], ['decalcomanie', 'a77'],
      ['Latino sine Flexione', 'a78'], ['Hans Hoerbiger', 'a79'],
      ['Procrustes', 'a80'], ['Henning Berger', 'a81'], ['jurnalistic anate', 'a82'],
      ['Henri Frei', 'a83'], ['Sintaxe international', 'a85'], ['Rasmus Rask', 'a86'],
      ['Djambi', 'a88'], ['Trautonium', 'a89'], ['Jalmar Furuskog', 'a90'],
      ['Edmond Privat', 'a91'], ['Decroly', 'a92'], ['rinócero', 'a93'],
      ['li Oriente protesta', 'a94'], ['Nov simbolisme', 'a95'], ['melolont', 'a96'],
      ['Madhrepore', 'a118'], ['Facilisant ínregularitás', 'a119'], ['fush-laboruro', 'a120'],
      ['revelationes del scritura', 'a121'], ['ortografic decisiones', 'a122'], ['old stradas', 'a123'],
      ['duel de Courteline', 'a124'], ['alfabet fenician', 'a125'], ['Lundgren', 'a126'],
      ['grand numeres', 'a127'], ['con qui yo posse telefonar', 'a128'], ['mondi-lingue', 'a129'],
      ['de Wahl e Rosenberger', 'a130'], ['saving face', 'a131'], ['savanas', 'a132'],
      ['tambures de Africa', 'a133'], ['li sinus', 'a134'], ['rubi-pectores', 'a135'],
      ['autonomie e regularitá', 'a136'], ['consciosi intervention', 'a137'], ['Willy Mildebrath', 'a138'],
      ['li comensa del anatomie', 'a139'], ['li lude de domino', 'a140'],
      ['Rosenberger', 'a1'], ['Alfred de Musset', 'a32'], ['Wegener', 'a33'], ['Vistonice', 'a34'],
      ['Gösta Berling', 'a35'], ['responsabilitá del printat parol', 'a36'], ['Rubaiyat', 'a37'],
      ['Fidel Amore', 'a141'], ['folklore musical', 'a142'], ['rododendron', 'a143'], ['Kioto', 'a144'],
      ['lacte artificial', 'a145'], ['pioneros', 'a146'], ['turre de Babel', 'a147'], ['pictografie', 'a148'],
      ['tularemie', 'a149'], ['dorme del urses', 'a150'], ['Valere', 'a151'], ['pidgin-english', 'a152'],
      ['Mistral', 'a153'], ['Cantonnet', 'a154'], ['Duchenne', 'a155'], ['minimum vital', 'a156'], ['stereocinema', 'a157'],
      ['Rubaiyat', 'a84'], ['Schweiklberg', 'a87'], ['Grimsel', 'a97'], ['Dewey', 'a106'], ['Kemp', 'a112'],
      ['Chanaud', 'a98'], ['Pampelune', 'a99'], ['cangurú', 'a102'], ['parapluvie', 'a103'],
      ['tachotype', 'a104'], ['Combalette', 'a105'], ['linoleum', 'a107'], ['Engadine', 'a108'],
      ['Papamiento', 'a109'], ['Forel', 'a110'],
      ['batisfere', 'a111'], ['Schirrmann', 'a113'], ['Eschenasy', 'a114'],
      ['Gandria', 'a115'], ['Beaufront', 'a116'], ['Landolfe', 'a117'],
      ['Poujet', 'b4'], ['Apostrofat', 'b5'], ['Directives', 'b6'], ['Collinson', 'b7'],
      ['ínaudibil', 'b8'], ['Quarfood', 'b9'], ['Descartes', 'b10'], ['Katzenberger', 'b11'],
      ['Bevilacqua', 'b12'], ['Gonzague', 'b13'],
      ['Morloe', 'b14'], ['Peruzzi', 'b15'],
      ['Littlewood', 'b16'], ['Rädler', 'b17'], ['Mondilingwo', 'b18'],
      ['Lagnel', 'b19'], ['menacies', 'b20'], ['Flandria', 'b21'],
      ['Propaganda-lettres', 'b22'], ['superflú', 'b23'], ['Autonomie', 'b24'],
      ['Bunker', 'b25'], ['modellic', 'b26'], ['Caruso', 'b27'],
      ['SCOED', 'b28'], ['Gilbert', 'b29'], ['monetari', 'b30'],
      ['Auvergne', 'b31'], ['Beaumarchais', 'b32'], ['Voltaire', 'b33'],
      ['Haldin', 'b34'], ['surprisant', 'b35'], ['Picchi', 'b36'],
      ['hipernutrition', 'b37'], ['virilitá', 'b38'], ['ciclope', 'b39'],
      ['radioestesie', 'b40'], ['gardarobe', 'b41'], ['ossette', 'b42'],
      ['samaritano', 'b43'], ['Standardisation', 'b44'], ['scarmuche', 'b45'],
      ['bizarritás', 'b46'], ['matrimonial', 'b47'], ['aeroplan', 'b48'],
      ['Idonia', 'b49'], ['diamante', 'b50'], ['Piaget', 'b51'],
      ['defensive', 'b52'], ['Termocolores', 'b53'], ['retrospective', 'b54'],
      ['Marcas', 'b55'], ['Debrunner', 'b56'], ['utopie', 'b57'],
      ['Saltsjoebaden', 'b58'], ['pedagogos', 'b59'], ['Ascon', 'b60'],
      ['Lamothe', 'b61'], ['Jumbo', 'b62'], ['Polifem', 'b63'],
      ['squale', 'b64'], ['Plagiat', 'b65'],
      ['grafologie', 'b66'], ['telegrafie', 'b67'], ['prenómines', 'b68'],
      ['Masaryc', 'b69'], ['ukases', 'b70'], ['radiofonic', 'b71'],
      ['Minovici', 'b72'], ['Rehabilitation de Welch', 'b73'], ['proverbies latin', 'b74'],
      ['amnesie', 'b75'], ['Truman', 'b76'], ['Regularitá e orientales', 'b77'],
      ['trinitari', 'b78'], ['stabil moné', 'b79'], ['Sensational nova', 'b80'],
      ['retrovat', 'b81'], ['Incredacitá', 'b82'], ['decimal classification', 'b83'],
      ['maritim transatlantic', 'b84'], ['chirurgos', 'b85'], ['privatives', 'b86'],
      ['OECUMEN', 'b87'], ['Regularisation del finales', 'b88'], ['Farfarello', 'b89'],
      ['Krakatoa', 'b90'], ['Defense del naturalitá', 'b91'], ['non-fumatores', 'b92'],
      ['Lebesgue', 'b93'], ['Novas de nor mastro', 'b94'], ['Palladius', 'b95'],
      ['finales verbal', 'b96'], ['verbe reflexiv', 'b97'], ['ilusiones', 'b98'],
      ['raucitá', 'b99'],
      ['xyztrouvaillexyz', null]
    ];
    for (const [query, id] of queries) {
      await load(page, '/sercha/');
      await search(page, query, id ? editionsById.get(id) : null);
    }
    await load(page, editionsById.get('a100') + '?tema=original&trova=compatre&occ=2#art-93');
    assert.equal(await page.locator('#p-11 #occurrence-trovat').textContent(), 'compatre');
    await load(page, '/verification-inconnue/', 404);
    result.push({ profile, editions: catalogue.filter(issue => issue.transcript).length,
      facsimiles: catalogue.filter(issue => issue.facsimile_path).length,
      pagesOriginales: printedPages, recherches: queries.length });
    await context.close();
  }
  assert.deepEqual(errors, []);
  await writeFile(`${screenshots}/navigateur.json`, JSON.stringify({ result, errors }, null, 2));
  console.log(JSON.stringify({ result, errors }, null, 2));
} finally {
  await browser.close();
}
