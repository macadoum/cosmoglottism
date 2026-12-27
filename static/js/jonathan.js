import {preference} from './reading.js';
import {findMatches, markMatch, matchPattern} from './matches.js';

const number = Number(document.querySelector('.novel').dataset.chapter);
function gallery(dialog) {
  const triggers = [...document.querySelectorAll('#images .illustration')];
  const picture = dialog.querySelector('.picture');
  const caption = dialog.querySelector('.caption');
  const previous = dialog.querySelector('.previous');
  const next = dialog.querySelector('.next');
  previous.hidden = next.hidden = triggers.length < 2;
  let index = 0;
  function show(position) {
    index = (position + triggers.length) % triggers.length;
    const trigger = triggers[index];
    const image = trigger.querySelector('img').cloneNode();
    image.removeAttribute('srcset');
    image.removeAttribute('sizes');
    image.loading = 'eager';
    picture.replaceChildren(image);
    const legend = trigger.nextElementSibling;
    caption.replaceChildren(...legend.cloneNode(true).childNodes);
    caption.scrollTop = 0;
    dialog.querySelector('output').textContent = (index + 1) + ' / ' + triggers.length;
  }
  triggers.forEach((trigger, i) => {
    trigger.onclick = () => {
      show(i);
      dialog.showModal();
    };
  });
  dialog.querySelector('.dismiss').onclick = () => dialog.close();
  function outside(target) {
    return target === dialog || target === picture;
  }
  dialog.onclick = event => {
    if (outside(event.target)) dialog.close();
  };
  previous.onclick = () => show(index - 1);
  next.onclick = () => show(index + 1);
  dialog.onkeydown = event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(index + (event.key === 'ArrowLeft' ? -1 : 1));
  };
  let start;
  dialog.ontouchstart = event => { start = event.touches.length === 1 ? event.touches[0] : null; };
  dialog.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - start.clientX;
    const dy = end.clientY - start.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy))) {
      event.preventDefault();
      show(index + (dx < 0 ? 1 : -1));
    } else if (outside(event.target) && Math.hypot(dx, dy) < 10) {
      // A browser can suppress the click immediately following a swipe.
      event.preventDefault();
      dialog.close();
    }
    start = null;
  }, {passive:false});
}

const viewer = document.getElementById('gallery');
if (viewer) gallery(viewer);
const params = new URLSearchParams(location.search);
const query = params.get('q') || '';
if (number) {
  const player = document.querySelector('audio');
  const speed = document.querySelector('#speed');
  speed.parentNode.hidden = false;
  const key = 'jonathan-audio-' + number;
  const rate = preference('jonathan-rate');
  if (Array.from(speed.options).some(o=>o.value===rate)) speed.value = rate;
  function setRate() { player.defaultPlaybackRate = player.playbackRate = Number(speed.value); }
  setRate();
  speed.onchange = () => { setRate(); preference('jonathan-rate',speed.value); };
  let ready = false;
  function restore() {
    const time = Number(preference(key));
    if (time > 0 && time < player.duration-1) player.currentTime = time;
    setRate();
    ready = true;
  }
  if (player.readyState) restore();
  else player.addEventListener('loadedmetadata',restore,{once:true});
  function save() {
    if (ready && !player.seeking) preference(key,player.ended ? null : String(player.currentTime));
  }
  for (const event of ['timeupdate','seeked','pause','ended']) player.addEventListener(event,save);
  window.addEventListener('pagehide',save);
  const remember = () => preference('jonathan-last',String(number));
  remember();
  window.addEventListener('pageshow',remember);
  player.addEventListener('play',remember);
  if (query) {
    const hits = findMatches(document.querySelector('.reading-grid article'),query);
    // Mark from the end, preserving text offsets across inline emphasis.
    for (let i=hits.length-1;i>=0;i--) markMatch(hits[i],'hit-'+i);
    document.getElementById('hit-0')?.scrollIntoView({block:'center'});
  }
} else {
  const chapters = [...document.querySelectorAll('.chapters li')];
  const ranges = document.querySelector('.ranges');
  const form = document.getElementById('book-search');
  const field = form.elements.q;
  const state = document.getElementById('book-status');
  const resume = document.getElementById('resume');
  const list = chapters.map(li => {
    const link = li.querySelector('a');
    const label = link.querySelector('.incipit');
    return {li,link,label,excerpt:label.textContent,path:link.pathname};
  });
  function previous() {
    const last = Number(preference('jonathan-last'));
    if (!list[last-1]) return;
    resume.href = list[last-1].path;
    resume.textContent = 'Continuar · Capitul ' + last + ' →';
    resume.hidden = false;
  }
  previous();
  window.addEventListener('pageshow',previous);
  form.hidden = false;
  let index;
  let sequence = 0;
  async function filter(q) {
    const id = ++sequence;
    const pattern = matchPattern(q);
    if (pattern && !index) {
      state.textContent = 'Sercha…';
      try {
        const response = await fetch('/jonathan/search.json');
        if (!response.ok) throw Error();
        index = await response.json();
      } catch {
        if (sequence===id) state.textContent = 'Sercha índisponibil. Ples reprovar.';
        return;
      }
    }
    if (id!==sequence) return;
    ranges.hidden = Boolean(pattern);
    let count = 0;
    list.forEach(({li,link,label,excerpt,path},i) => {
      link.href = path;
      label.textContent = excerpt;
      li.hidden = false;
      if (!pattern) return;
      pattern.lastIndex = 0;
      const match = pattern.exec(index[i]);
      if (!match) { li.hidden = true; return; }
      count++;
      link.href = path+'?q='+encodeURIComponent(q);
      const start = match.index;
      const end = start+match[0].length;
      const mark = document.createElement('mark');
      mark.textContent = match[0];
      label.replaceChildren('…'+index[i].slice(Math.max(0,start-32),start),mark,index[i].slice(end,end+64)+'…');
    });
    state.textContent = pattern ? (count===1 ? '1 capitul' : count+' capitules') : '';
  }
  function search() {
    const text=field.value.trim();
    history.replaceState(null,'',location.pathname+(text?'?q='+encodeURIComponent(text):''));
    filter(text);
  }
  form.onsubmit = e => { e.preventDefault(); search(); };
  field.oninput = () => { if (!field.value) search(); };
  field.value = query;
  if (query) filter(query);
}
