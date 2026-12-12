const form = document.querySelector('.catalogue-controls');
const list = document.querySelector('.issue-list');
const feedback = document.querySelector('.no-results');
const items = Array.from(list.children);
const tieBreak = (a, b) => a.dataset.date.localeCompare(b.dataset.date) ||
  a.dataset.series.localeCompare(b.dataset.series) ||
  Number(a.dataset.number) - Number(b.dataset.number);
const orders = {
  date: tieBreak,
  series: (a, b) => a.dataset.series.localeCompare(b.dataset.series) || tieBreak(a, b),
  number: (a, b) => Number(a.dataset.number) - Number(b.dataset.number) || tieBreak(a, b)
};

function update() {
  const filters = new FormData(form);
  const series = filters.get('serie');
  const year = filters.get('annu');
  const order = filters.get('ordine');
  for (const item of items.sort(orders[order])) {
    item.hidden = Boolean((series && item.dataset.series !== series) ||
      (year && item.dataset.year !== year));
    list.append(item);
  }
  feedback.hidden = items.some(item => !item.hidden);
}

form.hidden = false;
form.addEventListener('change', update);
form.addEventListener('submit', event => event.preventDefault());
update();
