import { cataloguePages } from './catalogue.mjs';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const data = name => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'));

function metadata() {
  const pages = new Map();
  function add(path, description, image, title, articles) {
    if (!path) return;
    const filename = path === '/' ? 'index.md' : path.slice(1,-1) + '.md';
    pages.set(filename, {description, image, title, articles});
  }
  add('/', 'Cosmoglottism · Revúes, libres, documentes, libres audio e ludes in Occidental-Interlingue.', '/illustrationes/a56/covriment.webp');
  add('/annus/', 'Kosmoglott e Cosmoglotta desde 1922. Trova un númere per annu, mensu e serie.');
  add('/autores/', 'Índex de autores e signatures in li revúes in Occidental-Interlingue, con ligamines al articules.');
  add('/cronologie/', 'Cronologie del historie de Occidental-Interlingue con documentes e articules del archives.');
  add('/sercha/', 'Serchar paroles e frases in li revúes, libres e documentes in Occidental-Interlingue.');
  add('/biblioteca/', 'Libres e documentes in Occidental-Interlingue, grupat per tema, con facsimiles e textus.');
  add('/biblioteca/zalosti-textu/', 'Žalosti · Li textu original e li traduction in Occidental, un apu li altri.');
  add('/serie-b-1949-1950/', 'Li ott ultim númeres de Cosmoglotta, serie B, de 1949 a 1950. Facsimiles del ÖNB.');
  add('/helvetia/', 'Helvetia e Svissia, organ del Sviss Association por Occidental. Númeres de 1928 a 1933.');
  add('/ie-munde/', 'IE-Munde · Novas, litteratura e lectiones de conversation in Interlingue, de 2010 a 2015.');
  add('/cosmoglotta-1951/', 'Cosmoglotta de 1951 a 1972. Númeres conservat pos li serie de 1922 a 1950.');
  add('/cosmoglotta-modern/', 'Cosmoglotta modern · Organ oficial del Interlingue-Union, de 2000 a 2026.');
  add('/cosmoglotta-comunite/', 'Cosmoglotta Comunité · Revúe del comunité de Interlingue, desde octobre 2025.');
  const groups = data('article_groups');
  const early = data('kosmoglott');
  for (const issue of data('catalogue')) {
    const label = issue.title + ' · ' + issue.period;
    const cover = issue.cover?.web;
    const review = groups[issue.id];
    const headings = source => early[issue.id]?.articles ??
      JSON.parse(source.match(/^toc_entries: (.+)$/m)?.[1] ?? '[]')
        .filter(a => !review?.omit?.includes(a.id))
        .map(a => ({...a, title:review?.titles?.[a.id] ?? a.title}));
    add(issue.path, label + (issue.facsimile_path ? ' · Edition digital in Occidental' : ' · Notice bibliografic.'), cover, label, headings);
    add(issue.facsimile_path, 'Facsimile · ' + label + ' · ' + issue.scan_provider, cover, 'Facsimile · ' + label);
  }
  for (const collection of ['helvetia','continuation','periodica','libres']) {
    const books = collection === 'libres';
    const texts = books ? null : data(collection === 'helvetia' ? 'bulletins' : collection + '_text');
    for (const item of data(collection)) {
      const label = item.title + ' · ' + item.period;
      const description = [label, item.topic, item.total + (item.total === 1 ? ' págine' : ' págines')].filter(Boolean).join(' · ');
      add(item.path, description, item.cover, label, books ? null : () => texts[item.id].articles);
    }
  }
  for (const item of data('narod')) {
    add(item.path, [item.title, item.period, item.status].join(' · '), item.cover, null, () => item.contents ?? []);
  }
  const drawings = data('jonathan_drawings');
  add('/salute-jonathan/', 'Salute, Jonathan! de Mithridates. Leer e audir li 100 capitules del roman por aprender Occidental.', '/portal/jonathan.webp');
  for (const c of data('jonathan')) {
    add(c.path, 'Salute, Jonathan! · ' + c.title + ' · ' + c.excerpt, drawings[c.n][0].path);
  }
  return pages;
}

// Supply Cecil with enriched front matter without rewriting the imported editions.
export function withPublicationPages(build) {
  const entries = metadata();
  mkdirSync('.cache', {recursive:true});
  const dir = mkdtempSync('.cache/publication-');
  try {
    const adjacent = cataloguePages(dir);
    for (const file of readdirSync('pages', {recursive:true, withFileTypes:true})) {
      if (!file.isFile()) continue;
      const source = join(file.parentPath, file.name);
      const name = relative('pages', source).split(sep).join('/');
      const target = join(dir, 'pages', name);
      const stat = statSync(source);
      const original = readFileSync(source, 'utf8');
      const info = entries.get(name);
      const hidden = name === '404.md' || name.startsWith('lectura/');
      const lines = [];
      if (adjacent.has(name)) lines.push(adjacent.get(name));
      if (hidden) lines.push('metatags:', '  robots: "noindex,follow"');
      if (info) {
        let description = info.description;
        // Quote real headings in reading order, respecting the reviewed table of contents.
        const topics = new Set();
        for (const {id, title} of info.articles?.(original) ?? []) {
          const text = title.trim().replace(/^#+\s*/, '').replace(/\s+/gu, ' ');
          if (id === 'front' || text === 'IN OCCIDENTAL)' || text.length < 6 || /^(svissia|helvetia|contenete|redaction|editorial|articul redactori|págine \d+|cosmoglotta( · .*)?)$/iu.test(text)) continue;
          if (description.length + text.length + 3 > 165 || topics.has(text)) continue;
          description += ' · ' + text;
          topics.add(text);
          if (topics.size === 3) break;
        }
        lines.push('description: ' + JSON.stringify(description));
        if (info.title) lines.push('seo_title: ' + JSON.stringify(info.title));
        if (info.image) lines.push('share_image: ' + JSON.stringify(info.image));
      }
      mkdirSync(dirname(target), {recursive:true});
      const enriched = lines.length ? original.replace(/^---\r?\n/, () => '---\n' + lines.join('\n') + '\n') : original;
      writeFileSync(target, enriched);
      utimesSync(target, stat.atime, stat.mtime);
    }
    // The final eight series B issues have a facsimile but no PBworks edition.
    for (const info of Object.values(data('facsimile_ocr'))) {
      if (!info.path) continue;
      const file = join(dir,'pages',info.path.slice(1,-1)+'.md');
      if (existsSync(file)) throw Error('New historical transcription: '+info.id);
      mkdirSync(dirname(file), {recursive:true});
      const title = info.title + ' · ' + info.period;
      const description = title + ' · OCR reviset. ' + info.articles[1].title;
      writeFileSync(file, ['---','layout: provisional','issue_id: '+info.id,
        'title: '+JSON.stringify(title),'description: '+JSON.stringify(description),
        adjacent.get(info.path.slice(1,-1)+'.md'), 'date: '+info.date,'share_image: /facsimiles/'+info.id+'/p001.webp','---',''].join('\n'));
    }
    const config = dir + '/pages.yml';
    writeFileSync(config, 'pages:\n  dir: ' + dir + '/pages\n');
    build('--config=' + config);
  } finally {
    rmSync(dir, {recursive:true, force:true});
  }
}
