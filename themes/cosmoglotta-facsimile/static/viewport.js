// All images and SVGs share a book plane. Zoom is relative to the fit scale.
export function viewport(stage, book, selectZone, onPage) {
  const scaleLabel = document.querySelector('#scale');
  const pointers = new Map();
  let width, height, fit, zoom, x, y, moved, start, zone, strip;
  let leaves = [], w, h, frame, lastPage;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const nearest = () => {
    const center = (w/2-x)/(fit*zoom);
    return leaves.reduce((a,b) => Math.abs(center-a.mid)<=Math.abs(center-b.mid) ? a : b);
  };
  function update() {
    frame = null;
    const current = nearest();
    const s = fit*zoom;
    for (const leaf of leaves) {
      const {img, mid, size, index} = leaf;
      const visible = Math.abs(x+mid*s-w/2) < (w+size*s)/2 + 60;
      const large = !strip || (visible && Math.abs(index-current.index)<=2 && size*s*devicePixelRatio>300);
      const url = large ? img.dataset.scan : img.dataset.preview;
      if (img.getAttribute('src') !== url) img.src = url;
    }
    if (strip && lastPage !== current.index) {
      lastPage = current.index;
      onPage(lastPage);
    }
  }
  function paint() {
    const s = fit * zoom;
    if (strip) {
      x = clamp(x,w/2-leaves.at(-1).mid*s,w/2-leaves[0].mid*s);
    } else x = clamp(x,40-width*s,w-40);
    y = clamp(y,40-height*s,h-40);
    book.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    scaleLabel.textContent = Math.round(100 * zoom) + '%';
    if (!frame) frame = requestAnimationFrame(update);
  }
  function snapshot() {
    if (!leaves.length) return;
    return {zoom, cx:(w/2-x)/(fit*zoom), cy:(h/2-y)/(fit*zoom)};
  }
  function layout(index, saved) {
    w=stage.clientWidth; h=stage.clientHeight;
    const margin=w<600 ? 12 : 40;
    fit=Math.max(.01, Math.min(strip ? Infinity : (w-margin)/width,(h-margin)/height));
    zoom=saved?.zoom ?? 1;
    const cx=saved?.cx ?? (strip ? leaves[index].mid : width/2);
    x=w/2-cx*fit*zoom;
    y=h/2-(saved?.cy ?? height/2)*fit*zoom;
    paint();
  }
  new ResizeObserver(() => {
    if (leaves.length && (stage.clientWidth!==w || stage.clientHeight!==h)) layout(0,snapshot());
  }).observe(stage);
  function magnify(factor, a = w/2, b = h/2) {
    const old = zoom;
    zoom = clamp(zoom*factor,strip ? Math.min(.5,(w-12)/width/fit) : .5,12);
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
    if (strip && !e.ctrlKey && (e.shiftKey || e.deltaX)) {
      const unit=e.deltaMode ? 22 : 1;
      pan(-(e.deltaX || e.deltaY)*unit,e.deltaX ? -e.deltaY*unit : 0);
    } else magnify(Math.exp(-e.deltaY*(e.deltaMode ? .055 : .0018)),...point(e));
  }, {passive:false});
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
    magnify, pan, snapshot,
    reset: () => layout(nearest().index),
    overview() {
      zoom=Math.min(1,(w-12)/width/fit);
      x=(w-width*zoom*fit)/2; y=(h-height*zoom*fit)/2;
      paint();
    },
    jump(index) {
      if (zoom<.5) zoom=1;
      x=w/2-leaves[index].mid*zoom*fit;
      y=(h-height*zoom*fit)/2;
      paint();
    },
    show(sheets, continuous, index, saved) {
      strip=continuous;
      lastPage=index;
      book.replaceChildren(...sheets);
      width=book.offsetWidth;
      height=book.offsetHeight;
      leaves=sheets.map((el,i)=>({index:i,img:el.querySelector('img'),
        mid:el.offsetLeft+el.offsetWidth/2,size:el.offsetWidth}));
      layout(index,saved);
      cancelAnimationFrame(frame);
      update();
    }
  };
}
