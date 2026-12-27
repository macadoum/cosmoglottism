export function sheet(page, annotations, title, fail) {
  const leaf = document.createElement('div');
  leaf.className = 'leaf';
  leaf.dataset.page = page.id;
  leaf.style.width = Math.round(1600 * page.width / page.height) + 'px';
  const scan = new Image();
  scan.alt = page.label;
  scan.onerror = fail;
  scan.draggable = false;
  scan.dataset.scan = page.scan;
  scan.dataset.preview = page.preview;
  scan.decoding = 'async';
  const svg = name => document.createElementNS('http://www.w3.org/2000/svg', name);
  const overlay = svg('svg');
  overlay.setAttribute('viewBox', '0 0 1000 1000');
  overlay.setAttribute('preserveAspectRatio', 'none');
  for (const z of annotations.filter(z => z.page === page.id)) {
    const polygon = svg('polygon');
    polygon.dataset.article = z.article;
    if (z.anchor) polygon.dataset.anchor = z.anchor;
    polygon.setAttribute('points', z.points.map(pair => pair.join(',')).join(' '));
    polygon.setAttribute('role', 'button');
    polygon.setAttribute('aria-label', title(z.article));
    polygon.setAttribute('tabindex', '0');
    polygon.setAttribute('vector-effect','non-scaling-stroke');
    overlay.append(polygon);
  }
  leaf.append(scan, overlay);
  return leaf;
}
