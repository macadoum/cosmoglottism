// Reading preferences are local to this browser. Blocked storage must never block reading.
export function preference(key, value) {
  try {
    const name = 'cosmoglotta-' + key;
    if (value === undefined) return localStorage.getItem(name);
    if (value === null) localStorage.removeItem(name);
    else localStorage.setItem(name, value);
  } catch { /* The controls still work for this visit. */ }
}

export function readingBar(bar, scan, text, current) {
  bar.classList.add('reading-bar');
  bar.setAttribute('aria-label', 'Letura');
  const view = (label, href) => {
    const link = document.createElement('a');
    link.textContent = label;
    link.href = href;
    if (current === label) link.setAttribute('aria-current', 'page');
    bar.append(link);
    return link;
  };
  const facsimile = view('Facsimile', scan);
  const continuous = view('Letura continuat', text);
  const theme = document.createElement('button');
  theme.type = 'button';
  theme.id = 'theme';
  theme.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path class="moon" d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/><g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></g></svg>';
  function apply(dark) {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    theme.title = dark ? 'Mode clar' : 'Mode obscur';
    theme.setAttribute('aria-label', theme.title);
  }
  function sync() {
    const value = preference('tema');
    apply(value === 'dark' || value === 'gabinete' || (!value && matchMedia('(prefers-color-scheme: dark)').matches));
  }
  sync();
  theme.onclick = () => {
    apply(document.documentElement.dataset.theme !== 'dark');
    preference('tema', document.documentElement.dataset.theme);
  };
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
  window.addEventListener('storage', event => { if (event.key === 'cosmoglotta-tema') sync(); });
  bar.append(theme);
  return { facsimile, continuous };
}
