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

  return { facsimile, continuous };
}
