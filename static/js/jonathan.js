import {preference} from './reading.js';
import {findMatches, markMatch, matchPattern} from './matches.js';

const number = Number(document.querySelector('.novel').dataset.chapter);
const theme = document.querySelector('#theme');
function apply(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  theme.textContent = dark ? 'Mode clar' : 'Mode obscur';
}
function sync() {
  const saved = preference('tema');
  apply(saved === 'dark' || saved === 'gabinete' || (!saved && matchMedia('(prefers-color-scheme: dark)').matches));
}
sync();
theme.hidden = false;
theme.onclick = () => {
  apply(document.documentElement.dataset.theme !== 'dark');
  preference('tema',document.documentElement.dataset.theme);
};
window.addEventListener('pageshow',sync);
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
