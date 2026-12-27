// Two inline fragments of a single paragraph can belong to different scans.
const blockSelector = 'span[data-scan-segment], summary, h2, h3, h4, h5, h6, p, li, th, td, pre, blockquote, .footnote';
const ignored = '[data-edition], [data-pagefind-ignore="all"], .printed-page-end';

function fold(character) {
  return character.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[’‘ʼ]/g, "'").replace(/[‐‑–]/g, '-');
}

function foldedText(text) {
  let value = '';
  let offset = 0;
  const starts = [];
  const ends = [];
  for (const character of text) {
    const piece = fold(character).replace(/\s/u, ' ');
    const end = offset + character.length;
    if (!piece || (piece === ' ' && value.endsWith(' '))) {
      if (ends.length) ends[ends.length - 1] = end;
    } else {
      for (let i = 0; i < piece.length; i++) {
        starts.push(offset);
        ends.push(end);
      }
      value += piece;
    }
    offset = end;
  }
  return { value, starts, ends };
}

function blockText(block) {
  let text = '';
  const runs = [];
  function visit(node) {
    if (node.nodeType === 3 /* TEXT_NODE */) {
      const start = text.length;
      text += node.data;
      runs.push({ node, start, end: text.length });
    } else if (node.nodeType === 1 /* ELEMENT_NODE */ && !node.matches(ignored)) {
      if (node.tagName === 'BR') text += ' ';
      for (const child of node.childNodes) visit(child);
    }
  }
  visit(block);
  return { text, runs };
}

export function phrase(query) {
  return query.replaceAll('"', '').trim().replace(/\s+/gu, ' ');
}

export function matchPattern(query) {
  const needle = foldedText(phrase(query)).value;
  if (!needle) return null;
  const literal = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const word = /[\p{L}\p{N}\p{M}]/u;
  const left = word.test(needle[0]) ? '(?<![\\p{L}\\p{N}\\p{M}])' : '';
  const right = word.test(needle.at(-1)) ? '(?![\\p{L}\\p{N}\\p{M}])' : '';
  return new RegExp(left + literal + right, 'gu');
}

export function* blocks(root) {
  for (const block of root.querySelectorAll(blockSelector)) {
    if (!block.closest(ignored) && !block.querySelector(blockSelector)) yield block;
  }
}

// The index and the reader must agree on boundaries, accents and skipped markup.
// Newlines separate blocks and cannot match spaces inside a normalized query.
export function searchText(root) {
  if (!root) return '';
  return Array.from(blocks(root), block => foldedText(blockText(block).text).value).join('\n');
}

export function findMatches(root, query) {
  const pattern = matchPattern(query);
  if (!pattern) return [];
  const matches = [];
  let blockIndex = -1;
  for (const block of blocks(root)) {
    blockIndex++;
    const { text, runs } = blockText(block);
    const { value, starts, ends } = foldedText(text);
    const article = block.closest('.review-article, .ocr-supplement details');
    for (const match of value.matchAll(pattern)) {
      matches.push({ blockIndex, text, runs, start: starts[match.index],
        end: ends[match.index + match[0].length - 1],
        anchor: article?.id || 'edition',
        title: article?.querySelector('h2, summary')?.textContent.trim() || '' });
    }
  }
  return matches;
}

// The editorial transcription always precedes any provisional OCR additions.
export function issueMatches(doc, query) {
  return [...doc.querySelectorAll('.transcription, .ocr-supplement')]
    .flatMap(root => findMatches(root, query));
}

export function markMatch(match, id) {
  const segments = match.runs.filter(run => run.end > match.start && run.start < match.end);
  const marks = segments.map((run, index) => {
    const range = run.node.ownerDocument.createRange();
    range.setStart(run.node, Math.max(match.start - run.start, 0));
    range.setEnd(run.node, Math.min(match.end, run.end) - run.start);
    const mark = run.node.ownerDocument.createElement('mark');
    mark.className = 'reader-match';
    if (!index) {
      mark.id = id;
      mark.tabIndex = -1;
    }
    range.surroundContents(mark);
    return mark;
  });
  return marks[0];
}
