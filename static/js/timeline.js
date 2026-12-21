const track = document.querySelector('.year-track');
const years = [...track.querySelectorAll('a')];
const events = document.querySelectorAll('.event');
const controls = document.querySelector('.time-controls');
const select = controls.querySelector('select');
const buttons = controls.querySelectorAll('button');

function show() {
  const index = Math.max(0, years.findIndex(link => link.hash === location.hash));
  years.forEach((link, i) => {
    events[i].hidden = i !== index;
    if (i === index) link.setAttribute('aria-current', 'date');
    else link.removeAttribute('aria-current');
  });
  const active = years[index];
  track.scrollLeft = active.offsetLeft - (track.clientWidth - active.offsetWidth) / 2;
  select.selectedIndex = index;
  buttons[0].disabled = index === 0;
  buttons[1].disabled = index === years.length - 1;
}

function go(index) {
  const link = years[index];
  if (!link || link.hash === location.hash) return;
  history.pushState(null, '', link.href);
  show();
}
track.addEventListener('click', event => {
  const a = event.target.closest('a');
  if (!a || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go(years.indexOf(a));
});
for (const button of buttons) button.addEventListener('click', () =>
  go(select.selectedIndex + Number(button.dataset.step)));
select.addEventListener('change', () => go(select.selectedIndex));
window.addEventListener('popstate', show);
controls.hidden = false;
show();
