// Fragments never reach the server. Keep old shared archive links usable.
if (location.pathname === '/') {
  const followArchive = () => {
    const params = new URLSearchParams(location.search);
    const anchor = /^#annu-(\d{4})$/.exec(location.hash);
    if (!document.querySelector('[data-start]')) return;
    if (!anchor && location.hash !== '#numeros' && !['page','annu','serie'].some(k => params.has(k))) return;
    const year = anchor?.[1] || params.get('annu');
    if (year || params.get('page') || params.get('serie')) {
      const first = Number(document.querySelector('[data-start]').dataset.start);
      const n = Math.max(1, parseInt(params.get('page'),10) || 1);
      const target = /^\d{4}$/.test(year) ? year : Math.min(1950, (params.get('serie') === 'B' ? 1935 : first) + 3*(n-1));
      const query = new URLSearchParams({vista:'facsimiles'});
      if (/^[AB]$/.test(params.get('serie'))) query.set('serie',params.get('serie'));
      location.replace('/annus/?'+query+'#annu-'+target);
    } else location.replace('/cosmoglotta/');
  };
  window.addEventListener('hashchange', followArchive);
  followArchive();
  const resume = () => {
    try {
      const {path,title} = JSON.parse(localStorage.getItem('cosmoglottism-lectura'));
      const link = document.querySelector('.resume a');
      if (new URL(path,location.origin).origin !== location.origin) return;
      link.href = path;
      link.textContent = 'Continuar li letura · '+title+' →';
      link.parentElement.hidden = false;
    } catch { /* No previous reading, or storage disabled. */ }
  };
  window.addEventListener('pageshow',resume);
}
