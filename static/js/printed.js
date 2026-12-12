function byPage(root, frames) {
  const pages = new Map(frames.map(frame => [frame.page, document.createDocumentFragment()]));
  const anchors = new Map();
  const copies = new Map();
  let page = frames[0].page;

  function copyParent(source) {
    if (source === root) return pages.get(page);
    if (!copies.has(source)) copies.set(source, new Map());
    const instances = copies.get(source);
    if (!instances.has(page)) {
      const wrapper = source.cloneNode(false);
      if (source.matches('.review-article')) wrapper.dataset.article = source.id;
      if (instances.size) {
        wrapper.removeAttribute('id');
        wrapper.removeAttribute('aria-labelledby');
      } else if (wrapper.id) {
        anchors.set(wrapper.id, page);
      }
      instances.set(page, wrapper);
      copyParent(source.parentElement).append(wrapper);
    }
    return instances.get(page);
  }

  function visit(parent) {
    for (const source of parent.children) {
      if (source.matches('.page-marker[id]')) {
        const label = Number(source.id.slice(2));
        if (pages.has(label)) page = label;
        anchors.set(source.id, page);
      } else if (source.matches('.review-article, .parallel-text')) {
        visit(source);
      } else if (!source.matches('figure, .printed-page-end')) {
        const clone = source.cloneNode(true);
        if (clone.id) anchors.set(clone.id, page);
        for (const target of clone.querySelectorAll('[id]')) anchors.set(target.id, page);
        copyParent(parent).append(clone);
      }
    }
  }
  visit(root);
  return { pages, anchors };
}

const textMargin = 0.065;
const textStart = 0.048;
const spacing = 0.012;

function floatBands(frame) {
  const toFloat = coordinate => Math.min(1, Math.max(0,
    (coordinate - textMargin) / (1 - 2 * textMargin)));
  const segments = frame.figures.map(({ box: [left, top, right, bottom] }) => ({
    start: Math.max(0, top * frame.ratio - textStart - spacing),
    end: Math.max(0, bottom * frame.ratio - textStart + spacing),
    left: toFloat(left - spacing),
    right: toFloat(right + spacing),
    rightSide: left + right >= 1,
  })).filter(segment => segment.end > segment.start);
  const cutoffs = [...new Set([0, ...segments.flatMap(segment => [segment.start, segment.end])])]
    .sort((a, b) => a - b);
  const elements = [];

  function spacer(side, width, height, clear) {
    const wrap = document.createElement('span');
    wrap.className = 'print-wrap';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.float = side;
    wrap.style.width = `${width * 100}%`;
    wrap.style.height = `${height * 100}cqw`;
    if (clear) wrap.style.clear = 'both';
    elements.push(wrap);
  }

  for (let index = 0; index < cutoffs.length - 1; index++) {
    const top = cutoffs[index];
    const bottom = cutoffs[index + 1];
    const active = segments.filter(segment => segment.start < bottom && segment.end > top);
    const left = Math.max(0, ...active.filter(segment => !segment.rightSide).map(segment => segment.right));
    const right = Math.min(1, ...active.filter(segment => segment.rightSide).map(segment => segment.left));
    const height = bottom - top;
    if (right - left < .19) {
      spacer('left', 1, height, true);
    } else {
      if (left > 0 || right === 1) spacer('left', left, height, true);
      if (right < 1) spacer('right', 1 - right, height, left === 0);
    }
  }
  return elements;
}

function printFigure(figure, ratio) {
  const [left, top, right] = figure.box;
  const link = document.createElement('a');
  link.className = 'print-illustration';
  link.id = figure.id;
  link.href = figure.source;
  link.style.left = `${left * 100}%`;
  link.style.top = `${top * ratio * 100}cqw`;
  link.style.width = `${(right - left) * 100}%`;
  const image = new Image(figure.width, figure.height);
  image.src = figure.web;
  image.alt = figure.alt;
  link.append(image);
  return link;
}

export async function makePrintedReader(host, transcript, controls, original, onPageChange) {
  const response = await fetch(host.dataset.pages);
  if (!response.ok) throw new Error('Facsimile ínaccessibil');
  const frames = await response.json();
  const { pages, anchors } = byPage(transcript, frames);
  const output = host.querySelector('.print-canvas');
  const counter = controls.querySelector('.print-current');
  const previous = controls.querySelector('[data-print-direction="-1"]');
  const next = controls.querySelector('[data-print-direction="1"]');
  const chooser = controls.querySelector('.print-jump');
  let position = 0;
  for (const frame of frames) {
    chooser.add(new Option(String(frame.label ?? frame.page), String(frame.page)));
    for (const figure of frame.figures) anchors.set(figure.id, frame.page);
  }

  function open(label) {
    const index = frames.findIndex(frame => frame.page === label);
    position = index < 0 ? 0 : index;
    const frame = frames[position];
    const sheet = document.createElement('div');
    sheet.className = 'print-sheet';
    sheet.id = `p-${frame.page}`;
    sheet.style.setProperty('--sheet-height', `${frame.ratio * 100}cqw`);
    const flow = document.createElement('div');
    flow.className = 'print-flow';
    flow.append(...floatBands(frame), pages.get(frame.page).cloneNode(true));
    sheet.append(flow, ...frame.figures.map(figure => printFigure(figure, frame.ratio)));
    const printedLabel = frame.label ?? frame.page;
    if (typeof printedLabel === 'number') {
      const folio = document.createElement('p');
      folio.className = 'print-folio';
      folio.textContent = String(printedLabel);
      sheet.append(folio);
    }
    output.replaceChildren(sheet);
    chooser.value = String(frame.page);
    counter.textContent = `${position + 1} / ${frames.length}`;
    previous.disabled = position === 0;
    next.disabled = position === frames.length - 1;
    original.href = frame.source;
    onPageChange();
  }

  function turn(label) {
    history.pushState(null, '', `#p-${label}`);
    open(label);
    host.scrollIntoView({ block: 'start' });
  }

  previous.addEventListener('click', () => turn(frames[position - 1].page));
  next.addEventListener('click', () => turn(frames[position + 1].page));
  chooser.addEventListener('change', () => turn(Number(chooser.value)));

  return {
    openAt(anchor) { open(anchors.get(anchor) ?? frames[position].page); },
  };
}
