const form = document.querySelector('.guide-tools');
const { serie, annu } = form.elements;
const input = document.querySelector('#issue-query');
const reset = form.querySelector('button');
const count = document.querySelector('.guide-count');
const table = document.querySelector('.calendar');
const groups = [...table.tBodies].map(body => ({
  body, rows: [...body.rows].map(row => ({
    row, entries: [...row.querySelectorAll('.calendar-issue')].map(link => ({
      link, numbers: link.dataset.number.split('–').map(Number)
    }))
  }))
}));

function update() {
  const q = input.value.toUpperCase().replace(/[\s.]+/g, '').replace(/^(?:([AB])?)(\d+)[–-]\d+$/, '$1$2');
  const match = /^([AB])?(\d{0,3})$/.exec(q);
  let total = 0;
  let gap = false;
  for (const { body, rows } of groups) {
    const year = body.dataset.year;
    const validYear = !annu.value || year === annu.value;
    for (const { row, entries } of rows) {
      const series = row.dataset.series;
      if (!series) {
        gap = validYear && !serie.value && (!q || q === year);
        row.hidden = !gap;
        continue;
      }
      const show = validYear && (!serie.value || serie.value === series);
      let shown = 0;
      for (const { link, numbers } of entries) {
        const found = q === year || (match && (!match[1] || series === match[1]) &&
          (!match[2] || numbers.includes(Number(match[2]))));
        link.hidden = !show || !found;
        if (!link.hidden) shown++;
      }
      row.hidden = !shown;
      total += shown;
    }
    body.hidden = rows.every(({row}) => row.hidden);
  }
  reset.hidden = !input.value && !serie.value && !annu.value;
  table.hidden = total === 0 && !gap;
  count.textContent = total ? total + (total === 1 ? ' fascicul' : ' fascicules') :
    gap ? '1940 · Pausa' : 'Null númere por ti selection.';
}

function change() {
  const url = new URL(location.pathname, location.origin);
  for (const [k,v] of [['q',input.value], ['serie',serie.value], ['annu',annu.value]]) {
    if (v) url.searchParams.set(k, v);
  }
  history.replaceState(null, '', url);
  update();
}
function restore() {
  const params = new URLSearchParams(location.search);
  input.value = params.get('q') || '';
  for (const select of [serie, annu]) {
    select.value = params.get(select.name) || '';
    if (select.selectedIndex < 0) select.selectedIndex = 0;
  }
  update();
}
input.addEventListener('input', change);
for (const select of [serie, annu]) select.addEventListener('change', change);
reset.addEventListener('click', () => {
  input.value = serie.value = annu.value = '';
  change();
  input.focus();
});
form.addEventListener('submit', event => {
  event.preventDefault();
  const results = table.querySelectorAll('.calendar-issue:not([hidden])');
  if (results.length === 1) results[0].click();
  else results[0]?.focus();
});
window.addEventListener('popstate', restore);
form.hidden = false;
restore();
