import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseHTML } from 'linkedom';

const data = name => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'));
const book = '/salute-jonathan/';
const categories = {
  '/cosmoglotta/': 'Kosmoglott e Cosmoglotta', '/revues/': 'Revúes',
  '/historie/': 'Historie', '/ludes/': 'Ludes',
  '/numeros/': 'Kosmoglott e Cosmoglotta · Series A e B',
  '/facsimile/': 'Facsimiles',
  '/cosmoglotta-1951/': 'Cosmoglotta 1951–1972',
  '/cosmoglotta-modern/': 'Cosmoglotta modern',
  '/cosmoglotta-comunite/': 'Cosmoglotta Comunité',
  '/helvetia/': 'Helvetia e Svissia',
  '/ie-munde/': 'IE-Munde',
  '/biblioteca/': 'Libres e documentes',
  [book]: 'Salute, Jonathan!'
};

function guide(base) {
  const links = {
    ...categories, '/annus/': 'Annus', '/autores/': 'Autores e signatures',
    '/cronologie/': 'Cronologie', '/sitemap.xml': 'XML sitemap', '/atom.xml': 'Atom feed'
  };
  return [
    '# Cosmoglottism', '',
    '> Digital archive of periodicals, books and audio in Occidental (Interlingue, language code ie).', '',
    'Use the canonical HTML editions for reading and citation. The table of contents links to passages by fragment. The interactive /lectura/ views show the original scans. Check provisional OCR against the scans. Some issues are scans or bibliographic records only.', '',
    '## Collections and indexes', '',
    ...Object.entries(links).map(([path,label]) => '- [' + label + '](' + base + path + ')'), ''
  ].join('\n');
}

function entity(item, path, document, base) {
  if (path === book || item?.audio) {
    const novel = {'@type':'Book', '@id':base + book + '#book', name:'Salute, Jonathan!',
      author:{'@type':'Person', name:'Mithridates'}, inLanguage:'ie', url:base + book};
    if (path === book) return novel;
    return {'@type':'Chapter', name:item.title, position:item.n, isPartOf:novel,
      audio:{'@type':'AudioObject', name:item.title, contentUrl:base + item.audio, encodingFormat:'audio/mpeg'}};
  }
  if (!item) return;
  if (item.series === 'L') return {'@type':'CreativeWork', name:item.title, about:item.topic};
  const edition = item.edition || item.publication || 'Cosmoglotta';
  const issue = {
    '@type':'PublicationIssue', name:item.title + ' · ' + item.period,
    issueNumber:String(item.number_label ?? item.number ?? item.id.slice(1)),
    isPartOf:{'@type':'Periodical', name:edition},
    datePublished:String(item.year ?? item.date.slice(0,4))
  };
  // Only link passages actually present in this HTML edition. Never infer authors.
  const parts = [];
  for (const link of document.querySelectorAll('.contents a[href^="#"]')) {
    const hash = link.getAttribute('href');
    if (!document.getElementById(hash.slice(1)) || /^(#(ocr-)?front)$/.test(hash)) continue;
    parts.push({name:link.textContent.trim().replace(/^#+\s*/, ''), url:base + path + hash});
  }
  for (const {anchor,title} of item.contents ?? []) {
    if (document.getElementById(anchor)) parts.push({name:title, url:base + path + '#' + anchor});
  }
  if (parts.length) issue.hasPart = parts.map(part => ({'@type':'CreativeWork', ...part}));
  return issue;
}

export function publishDiscovery(site) {
  const index = new Map();
  for (const collection of ['catalogue','facsimile_ocr','periodica','helvetia','continuation','narod','libres','jonathan']) {
    for (const item of Object.values(data(collection))) {
      if (item.path) index.set(item.path, item);
    }
  }
  const sitemap = join(site, 'sitemap.xml');
  const xml = readFileSync(sitemap, 'utf8');
  const base = new URL(xml.match(/<loc>([^<]+)<\/loc>/)[1]).origin;
  const urls = new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
  const website = {'@type':'WebSite', '@id':base + '/#website', url:base + '/', name:'Cosmoglottism', inLanguage:'ie'};
  const images = new Map();
  const linked = new Set();
  const titles = new Set();
  for (const url of urls) {
    const path = new URL(url).pathname;
    const file = join(site, decodeURIComponent(path), 'index.html');
    const html = readFileSync(file, 'utf8');
    const {document} = parseHTML(html);
    const meta = key => document.querySelector('meta[property="' + key + '"]')?.content;
    if (document.querySelector('link[rel=canonical]')?.getAttribute('href') !== url ||
        document.querySelector('meta[name=robots]')?.content.includes('noindex') || !meta('og:title')) {
      throw Error('Invalid sitemap entry ' + url);
    }
    if (!document.title || titles.has(document.title) || !meta('og:description')) throw Error('Check title or description ' + url);
    titles.add(document.title);
    for (const link of document.querySelectorAll('a[href^="/"]')) {
      const href = link.getAttribute('href');
      if (!href.includes('?')) linked.add(base + href.split('#')[0]);
    }
    const page = {
      '@type':path === '/' || categories[path] && path !== book ? 'CollectionPage' : 'WebPage',
      '@id':url + '#webpage', url, name:meta('og:title'), description:meta('og:description'),
      inLanguage:'ie', isPartOf:website, image:meta('og:image')
    };
    const work = entity(index.get(path), path, document, base);
    if (work) page.mainEntity = {url, image:page.image, ...work};
    if (path !== '/') {
      const parent = '/' + path.split('/')[1] + '/';
      const trail = [['Cosmoglottism',base + '/']];
      if (parent !== path && categories[parent]) trail.push([categories[parent],base + parent]);
      trail.push([page.name,url]);
      page.breadcrumb = {'@type':'BreadcrumbList', itemListElement:trail.map(([name,item],i) => {
        if (!urls.has(item)) throw Error('Unknown breadcrumb ' + item);
        return {'@type':'ListItem', position:i+1, name, item};
      })};
    }
    const json = JSON.stringify({'@context':'https://schema.org', ...page}).replaceAll('<','\\u003c');
    // Keep original markup, including transcription spacing and historical anchors.
    writeFileSync(file, html.replace('</head>', () => '  <script type="application/ld+json">' + json + '</script>\n</head>'));
    const pictures = new Set();
    for (const img of document.querySelectorAll('main img[src]')) {
      const src = img.getAttribute('src');
      if (/^\/(illustrationes|jonathan\/dessins|narod|facsimiles|periodica|continuation|helvetia|libres)\//.test(src))
        pictures.add(new URL(src, base).href);
    }
    images.set(url, [...pictures].slice(0,1000));
  }
  for (const url of urls) {
    if (!linked.has(url)) throw Error('No direct internal link to ' + url);
  }
  // Cecil dates can be print dates or build timestamps, not page modifications.
  const updated = xml.replace('<urlset ', '<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" ')
    .replace(/^[ \t]*<(lastmod|changefreq|priority)>[^<]+<\/\1>\r?\n/gm, '')
    .replace(/<loc>([^<]+)<\/loc>/g, (loc, url) => loc + images.get(url).map(src =>
      '\n    <image:image><image:loc>' + src.replaceAll('&','&amp;') + '</image:loc></image:image>').join(''));
  writeFileSync(sitemap, updated);
  writeFileSync(join(site,'llms.txt'), guide(base));
}
