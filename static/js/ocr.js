import { issueMatches, markMatch } from './matches.js';

const url = new URL(location.href);
const query = url.searchParams.get('trova');
if (query && url.hash.startsWith('#ocr-')) {
  const match = issueMatches(document, query)[Number(url.searchParams.get('occ')) - 1];
  if (match && '#' + match.anchor === url.hash) {
    document.getElementById(match.anchor).open = true;
    const mark = markMatch(match, 'occurrence-trovat');
    requestAnimationFrame(() => mark?.scrollIntoView({block:'center'}));
  }
}
