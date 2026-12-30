// Search both parts of a double number and keep suffixes such as 302A.
export function matches(issue, year, text, series) {
  if (series !== 'omni' && issue.series !== series) return false;
  const q = text.toUpperCase().replace(/[\s.]+/g,'').replace(/^NR/,'').replace('-', '–');
  if (!q || q === year) return true;
  const [prefix,number] = /^[AB]/.test(q) ? [q[0],q.slice(1)] : ['',q];
  if (prefix && prefix !== issue.series) return false;
  return !number || issue.number === number ||
    issue.number.split('–').includes(number.replace(/^0+(?=\d)/,''));
}
