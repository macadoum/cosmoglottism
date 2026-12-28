import { issueMatches, markMatch } from './matches.js';

const params = new URLSearchParams(location.search);
const query = params.get('trova')?.slice(0,250);
if (query) {
  const match = issueMatches(document, query)[Number(params.get('occ') || 1) - 1];
  if (match) {
    const mark = markMatch(match, 'occurrence-trovat');
    const locate = () => {
      mark.focus({preventScroll:true});
      mark.scrollIntoView({block:'center'});
    };
    if (document.readyState === 'complete') locate();
    else window.addEventListener('load', locate, {once:true});
  }
}
