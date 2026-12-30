const menu = document.querySelector('.publications');
if (menu) {
  // Le jeu en Elm est distribué séparément du catalogue Cecil.
  const list = menu.querySelector('div');
  if (list && !list.querySelector('a[href="/games/victor/"]')) {
    const link = document.createElement('a');
    link.href = '/games/victor/';
    link.append('Li aventures de Victor ');
    const badge = document.createElement('small');
    badge.textContent = 'Lude · Demo';
    link.append(badge);
    list.append(link);
  }
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (menu.open && event.key === 'Escape') {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
}
