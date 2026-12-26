import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const write = (file, data) => writeFileSync(file, JSON.stringify(data));

export function publishBulletins() {
  const catalogue = [...read('data/helvetia.json'), ...read('data/continuation.json'), ...read('data/periodica.json'), ...read('data/libres.json')];
  const content = {...read('data/bulletins.json'), ...read('data/continuation_text.json'), ...read('data/periodica_text.json'), ...read('data/libres_text.json')};
  const base = '_site/lectura/';
  for (const asset of ['reader.js','reader.css','viewport.js','sheet.js']) {
    copyFileSync('themes/cosmoglotta-facsimile/static/' + asset,base + asset);
  }
  // A bundled facsimile catalogue can predate the current shelf template.
  const shelf = base + 'index.html';
  if (existsSync(shelf)) {
    const html = readFileSync(shelf, 'utf8');
    if (html.includes('class="shelf"') && !html.includes('<theme-picker')) {
      writeFileSync(shelf, html
        .replace('</head>', '<script src="/js/theme.js"></script></head>')
        .replace('<section>', '<section><theme-picker></theme-picker>'));
    }
  }
  const nav = base + 'navigation.json';
  const navigation = existsSync(nav) ? read(nav).filter(item => !['H','M','I','G','C','L'].includes(item.series)) : [];
  for (const issue of catalogue) {
    const {id, title, series, period, number, url} = issue;
    const {pages, articles, zones} = content[id];
    const dir = base + id + '/';
    for (const page of pages) {
      for (const asset of [page.scan, page.preview]) {
        if (!existsSync('_site' + asset)) throw Error('Missing scan ' + asset);
      }
    }
    // The continuous edition appends OCR supplements for indexing. In the
    // facsimile, keep those supplements next to the corresponding scans.
    const headings = articles.sort((a,b) => a.view-b.view).map(({id,title,authors,ocr}) => {
      if (!zones.some(zone => zone.article === id)) throw Error('Missing zone ' + dir + id);
      return {id,section:id,title,authors,ocr};
    });
    write(dir+'tabs.json',[id]);
    write(dir+'issue.json',{...issue,pages,articles:headings,reading:issue.path});
    write(dir+'zones.json',{zones});
    navigation.push({id,title,period,number,url,series,interactive:true});
  }
  write(nav,navigation);
}
