import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const data = name => JSON.parse(readFileSync('data/' + name + '.json', 'utf8'));
const months = 'januar februar marte april may junio julí august septembre octobre novembre decembre'.split(' ');

// Use the printed period, never the placeholder date assigned for sorting.
function interval(period) {
  const names = period.toLowerCase().split(' ')[0].split('–');
  const indices = names.map(name => months.indexOf(name === 'mai' ? 'may' : name) + 1);
  return {start:indices[0], end:indices.at(-1)};
}

export function cataloguePages(dir) {
  const readers = existsSync('data/readers.json') ? data('readers') : [];
  const views = data('archive_views');
  const reviews = data('relectures');
  const ocr = data('ocr');
  const pdf = data('cg317');
  const records = [
    ...data('catalogue'),
    ...Object.values(data('facsimile_ocr')).filter(n => n.path),
    ...[...data('continuation'), ...data('periodica')].filter(n => ['G','M'].includes(n.series)),
    ...data('narod'),
    {...pdf, id:'cm317', number:pdf.title.split(' ').at(-1), path:pdf.pdf, status:'PDF ↗'}
  ];
  const byYear = new Map();
  const tracks = new Map();
  const ids = new Set();
  for (const n of records) {
    if (ids.has(n.id)) throw Error('Duplicate issue ' + n.id);
    ids.add(n.id);
    const {id, title, year, period, path} = n;
    const series = ['A','B'].includes(n.series) ? n.series : '';
    const reader = readers.find(r => r.id === id);
    const url = reader?.url || n.url || path;
    const cover = views[id]?.cover || n.cover?.web || n.cover || null;
    const supplements = readers.filter(r => r.parent === id).map(r =>
      ({url:r.url, title:r.title || 'Suplement al Cosmoglotta · Nr ' + r.number}));
    const status = reviews[id]?.status || (!series && n.status) || (n.transcript ? 'Transcription' :
      ocr[id] ? 'OCR provisori' : cover ? 'Facsimile' : 'Notice bibliografic');
    const item = {collection:n.series || 'M', id, title, year, period, path, url, cover, series, status, supplements,
      number:String(n.number_label ?? n.number ?? id.slice(1)), ...interval(period),
      scan:n.facsimile_path || null, thumbnail:n.thumbnail || null, width:n.previewWidth || null,
      order:n.date || String(year), total:views[id]?.total ?? n.total ?? 0};
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year).push(item);
  }
  mkdirSync(join(dir,'pages/cosmoglotta'), {recursive:true});
  // Cecil paginates pages, so provide one temporary section child per represented year.
  for (const year of [...byYear.keys()].sort()) {
    const issues = byYear.get(year).sort((a,b) => a.order.localeCompare(b.order) ||
      a.series.localeCompare(b.series) || a.number.localeCompare(b.number,'en',{numeric:true}));
    for (const issue of issues) {
      // The unlettered continuation follows A. B has its own numbering.
      const track = issue.series === 'B' ? 'B' : 'main';
      if (!tracks.has(track)) tracks.set(track, []);
      tracks.get(track).push(issue);
    }
    writeFileSync(join(dir,'pages/cosmoglotta',year+'.md'), [
      '---','layout: archive','title: "Kosmoglott e Cosmoglotta · '+year+'"',
      'description: '+JSON.stringify('Fascicules de '+year+' · '+issues.map(i => i.title).join(', ').slice(0,125)),
      'weight: '+year,'annual: '+year,'issues: '+JSON.stringify(issues),
      'consultable: '+issues.some(n => n.cover || n.url.startsWith('https:')), '---',''
    ].join('\n'));
  }
  const adjacent = new Map();
  for (const items of tracks.values()) {
    const link = n => n && {path:n.path, title:n.title};
    items.forEach((n,i) => adjacent.set(n.path.slice(1,-1)+'.md',
      'metatags: { navigation: false }\nneighbours: '+JSON.stringify({year:n.year, before:link(items[i-1]), after:link(items[i+1])})));
  }
  return adjacent;
}
