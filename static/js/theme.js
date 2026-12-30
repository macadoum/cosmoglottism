// Apply the saved palette before the document paints, even on pages without a reader.
(() => {
  const root = document.documentElement;
  const key = 'cosmoglotta-tema';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const modes = new Map([
    ['light', 'Clar'], ['dark', 'Obscur'], ['solarized', 'Solarized'],
    ['dracula', 'Dracula'], ['sepia', 'Sepia']
  ]);
  let choice;
  function apply(value) {
    choice = modes.has(value) ? value : null;
    const mode = choice || (system.matches ? 'dark' : 'light');
    root.dataset.theme = mode;
    root.dataset.scheme = ['light', 'sepia'].includes(mode) ? 'light' : 'dark';
    document.querySelectorAll('theme-picker').forEach(picker => picker.refresh());
  }
  function save(mode) {
    apply(mode);
    try { localStorage.setItem(key, mode); } catch { /* Private reading. */ }
  }
  function sync() {
    let saved = choice;
    try { saved = localStorage.getItem(key); } catch { /* Keep this page's choice. */ }
    apply(saved === 'gabinete' ? 'dark' : saved);
  }
  sync();
  system.addEventListener('change', () => { if (!choice) sync(); });
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });
  window.addEventListener('storage', event => { if (!event.key || event.key === key) sync(); });

  customElements.define('theme-picker', class extends HTMLElement {
    connectedCallback() {
      this.innerHTML = `
        <button id="theme" type="button">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path class="moon" d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/>
            <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></g>
          </svg>
        </button>
        <select id="palette" aria-label="Tema" title="Tema"></select>`;
      this.toggle = this.querySelector('button');
      this.menu = this.querySelector('select');
      for (const [mode, label] of modes) this.menu.add(new Option(label, mode));
      this.toggle.onclick = () => save(root.dataset.scheme === 'dark' ? 'light' : 'dark');
      this.menu.onchange = () => save(this.menu.value);
      this.refresh();
    }
    refresh() {
      this.menu.value = root.dataset.theme;
      this.toggle.title = root.dataset.scheme === 'dark' ? 'Mode clar' : 'Mode obscur';
      this.toggle.setAttribute('aria-label', this.toggle.title);
    }
  });
})();

// The standalone scan reader and Cecil editions share this script.
if (/^\/(?:lectura|numeros|facsimile|biblioteca|salute-jonathan|cosmoglotta-modern|cosmoglotta-1951|cosmoglotta-comunite|helvetia|ie-munde)\/[^/]/.test(location.pathname)) {
  const remember = () => {
    try {
      const path = location.pathname + location.hash;
      localStorage.setItem('cosmoglottism-lectura', JSON.stringify({path,title:document.title}));
    } catch { /* Private reading. */ }
  };
  window.addEventListener('pageshow',remember);
  window.addEventListener('hashchange',remember);
  window.addEventListener('pagehide',remember);
}
