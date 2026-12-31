import { Climate, WEATHER, clockText } from './climate.js';

const $ = id => document.getElementById(id);
const key = 'prague-conditions';
export function conditions(params) {
  let prefs;
  try { prefs = JSON.parse(localStorage.getItem(key)); } catch {}
  const c = new Climate(prefs && typeof prefs==='object' ? prefs : {});
  if (params.has('weather')) c.setWeather(params.get('weather'));
  if (params.has('hour')) { c.cycle=false; c.setHour(Number(params.get('hour'))); }

  const panel=$('conditions'), range=$('clock-hour'), open=$('b-weather');
  const icons = {
    clear:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
    cloudy:'M6 19a4.5 4.5 0 0 1-.7-9A7 7 0 0 1 19 11a4 4 0 0 1-.5 8H6Z',
    rain:'M6 14a4 4 0 0 1 0-8A6 6 0 0 1 17 7a3.5 3.5 0 0 1 1 7H6ZM7 18l-1 2m6-2-2 4m7-4-1 2',
    fog:'M6 10a3 3 0 0 1 0-6 6 6 0 0 1 10 1 3.5 3.5 0 0 1 4 5ZM2 14h13m4 0h3M5 18h16M3 22h8',
    snow:'M12 2v20M3.3 7l17.4 10m0-10L3.3 17M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-.5-.8-4m0 13 .8-4-4-.5M20 10l-4-.5.8-4m0 13-.8-4 4-.5',
  };
  const button = {};
  for (const mode of Object.keys(WEATHER)) {
    const b = document.createElement('button');
    b.dataset.weather=mode;
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[mode]+'"/></svg>'+mode[0].toUpperCase()+mode.slice(1);
    $('skies').append(b);
    b.onclick=()=>{ c.setWeather(mode); sync(); };
    button[mode]=b;
  }
  const exact = h => { c.setHour(h); sync(); };
  for (const b of $('hours').children) b.onclick=()=>exact(Number(b.dataset.hour));
  range.oninput=()=>exact(range.valueAsNumber/60);
  $('clock-cycle').onclick=()=>{ c.cycle=!c.cycle; sync(); };
  function sync() {
    for (const mode in button) button[mode].setAttribute('aria-pressed',mode===c.weather);
    const time=clockText(c.hour);
    $('clock-value').textContent=time;
    range.value=String(Math.floor(c.hour*60));
    range.setAttribute('aria-valuetext',time);
    $('clock-cycle').setAttribute('aria-pressed',c.cycle);
    $('clock-cycle').textContent=c.cycle?'Cycle on':'Time fixed';
    open.replaceChildren(button[c.weather].firstChild.cloneNode(true),time);
    open.setAttribute('aria-label','Time and weather, '+time+', '+c.weather);
  }
  const close=()=>{
    panel.hidden=true;
    $('garage').inert=false;
    try { localStorage.setItem(key,JSON.stringify({weather:c.weather,hour:c.hour,cycle:c.cycle})); } catch {}
    open.focus({preventScroll:true});
  };
  open.onclick=()=>{ sync(); panel.hidden=false; $('garage').inert=true; button[c.weather].focus({preventScroll:true}); };
  $('clock-done').onclick=close;
  panel.onkeydown=e=>{ if(e.key==='Escape') close(); };
  panel.onclick=e=>{ if(e.target===panel) close(); };
  sync();
  return { climate:c, sync };
}
