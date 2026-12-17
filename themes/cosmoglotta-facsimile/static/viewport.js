// Coordinates are in the composite book plane. Both layers share one transform.
export function viewport(stage, book, selectZone) {
  const scaleLabel = document.querySelector('#scale');
  const pointers = new Map();
  let width, height, fit, zoom, x, y, moved, start, zone;
  function paint() {
    const s = fit * zoom;
    const clamp = (n, extent, visible) => Math.min(visible - 40, Math.max(40 - extent * s, n));
    x = clamp(x, width, stage.clientWidth);
    y = clamp(y, height, stage.clientHeight);
    book.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    scaleLabel.textContent = Math.round(100 * zoom) + '%';
  }
  function resize(reset = false) {
    if (!width || !stage.clientHeight) return;
    const w = stage.clientWidth, h = stage.clientHeight;
    const margin = w < 600 ? 12 : 40;
    const previous = fit * zoom;
    const cx = reset ? width / 2 : (resize.w / 2 - x) / previous;
    const cy = reset ? height / 2 : (resize.h / 2 - y) / previous;
    if (reset) zoom = 1;
    fit = Math.max(.01, Math.min((w - margin) / width, (h - margin) / height));
    x = w / 2 - cx * fit * zoom;
    y = h / 2 - cy * fit * zoom;
    resize.w = w;
    resize.h = h;
    paint();
  }
  new ResizeObserver(() => resize()).observe(stage);
  function magnify(factor, a = stage.clientWidth / 2, b = stage.clientHeight / 2) {
    const old = zoom;
    zoom = Math.min(12, Math.max(.5, zoom * factor));
    x = a - (a - x) * zoom / old;
    y = b - (b - y) * zoom / old;
    paint();
  }
  function pan(dx, dy) { x += dx; y += dy; paint(); }
  function point(e) {
    const r = stage.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    magnify(Math.exp(-e.deltaY * (e.deltaMode ? .055 : .0018)), ...point(e));
  }, { passive: false });
  stage.onpointerdown = e => {
    if (e.button !== 0) return;
    stage.setPointerCapture(e.pointerId);
    start = point(e);
    pointers.set(e.pointerId, start);
    zone = e.target.closest('polygon');
    moved = pointers.size > 1;
    stage.classList.add('drag');
  };
  function gesture() {
    const [a, b] = pointers.values();
    return b ? [(a[0]+b[0])/2, (a[1]+b[1])/2, Math.hypot(a[0]-b[0], a[1]-b[1])] : [...a, 0];
  }
  stage.onpointermove = e => {
    if (!pointers.has(e.pointerId)) return;
    const [a, b, d] = gesture(), p = point(e);
    if (!moved && Math.hypot(start[0]-p[0], start[1]-p[1]) < 5) return;
    moved = true;
    pointers.set(e.pointerId, p);
    const [u, v, distance] = gesture();
    pan(u-a, v-b);
    if (d && distance) magnify(distance / d, u, v);
  };
  stage.onlostpointercapture = stage.onpointercancel = stage.onpointerup = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (!pointers.size) stage.classList.remove('drag');
    if (!moved && zone && e.type === 'pointerup') selectZone(zone);
  };
  return {
    magnify, pan, reset: () => resize(true),
    show(sheets) {
      book.replaceChildren(...sheets);
      width = book.offsetWidth;
      height = book.offsetHeight;
      resize(true);
    }
  };
}
