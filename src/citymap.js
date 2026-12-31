// North-up overview. Reuse the minimap artwork and draw only when opened.
import { WORLD_HALF, edges } from './roads.js';
import { SITES } from './landmarks.js';
import { parking } from './districts.js';
import { gps, distanceLabel, roadPoint, planRoute } from './navigation.js';
import { traceRoute } from './routeview.js';

const starts = [
  ['Čechův most','Across the river to the metronome',254,-380,0],
  ['Štefánikův most','Uphill through Letenský tunel',500,-410,0],
  ['Garáže Letná','Down the ramp to the parking bays',0,-695,0],
  ['Palackého most','West into Smíchov',-42,780,-Math.PI/2],
];

// The last button on each page cycles through the other sights. This fits
// even when Safari's address bar is open, without scrolling over the game.
const places=['castle','bridge','hall','museum','dancing',
  'vitus','nicholas','petrin','theatre','tyn',
  'powder','horse','tower','vysehrad','garage'].map(id=>{
    if (id==='garage') return [parking.x,parking.z,'Garáže Letná'];
    const [x,z,,name]=SITES[id];
    return [x,z,name];
  });

function paint(canvas,base,car,quick,route) {
  const g=canvas.getContext('2d'), k=160/WORLD_HALF;
  g.setTransform(3,0,0,3,480,480);
  g.drawImage(base,-160,-160,320,320);
  g.lineJoin=g.lineCap='round';
  g.strokeStyle='#ff9d4a';
  g.lineWidth=3.5;
  for (const e of edges) {
    if (!e.road.garage && !e.road.bore && !starts.some(s=>s[0]===e.name)) continue;
    g.beginPath();
    for(let i=0;i<e.n;i++) g.lineTo(e.x[i]*k,e.z[i]*k);
    g.stroke();
  }
  g.textAlign='center'; g.textBaseline='middle';
  g.strokeStyle='#302229'; g.lineWidth=3;
  g.font='bold 11px system-ui';
  for (const [label,x,z] of [['Dejvice',-704,-773],['Holešovice',684,-914],
    ['Hradčany',-650,-300],['Staré Město',350,-35],['Smíchov',-583,710],['Nové Město',415,595]]) {
    g.strokeText(label,k*x,k*z);
    g.fillStyle='#ffefda'; g.fillText(label,k*x,k*z);
  }
  if (route && !quick) {
    g.save(); g.scale(k,k);
    traceRoute(g,route,k,route===gps.route ? gps.cursor : null);
    g.restore();
  }
  if (quick) starts.forEach(([, ,x,z],i)=>{
    g.beginPath(); g.arc(k*x,k*z,10,0,2*Math.PI);
    g.fillStyle='#ff9d4a'; g.fill(); g.stroke();
    g.fillStyle='#302229'; g.fillText(i+1,k*x,k*z+.5);
  });
  g.translate(car.x*k,car.z*k); g.rotate(car.h);
  g.beginPath(); g.moveTo(0,-9); g.lineTo(6,7); g.lineTo(0,4); g.lineTo(-6,7); g.closePath();
  g.stroke(); g.fillStyle='#fff'; g.fill();
}

export function initCityMap(base,car,setOpen,drive) {
  const el=id=>document.getElementById(id);
  const dialog=el('city-map'), close=el('city-close'), open=el('map-open');
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=new URL('../navigation.css',import.meta.url).href;
  document.head.appendChild(css);

  const pane=el('city-starts'), canvas=el('overview');
  const title=el('city-title');
  title.textContent='Prague city map';
  title.hidden=true;
  const tabs=document.createElement('div');
  tabs.id='map-tabs';
  tabs.innerHTML='<button>GPS</button><button>Quick start</button>';
  close.before(tabs);
  const [navTab,quickTab]=tabs.children;
  const choices=document.createElement('div');
  choices.id='map-places';
  const actions=document.createElement('div');
  actions.id='map-actions';
  actions.innerHTML='<span>Choose a place or tap a road on the map</span>'+
    '<button id="map-go"><span></span><i>›</i></button><button id="map-end">End route</button>';
  pane.append(choices,actions);
  const go=el('map-go'), end=el('map-end');
  const instant=[];
  let quick=false, page=0, preview=null;

  function hide() {
    dialog.hidden=true;
    setOpen(false);
    open.focus({preventScroll:true});
  }
  function show() {
    paint(canvas,base,car,quick,preview);
    actions.firstElementChild.hidden=!!preview;
    go.hidden=!preview;
    end.hidden=!gps.route;
    if (preview) {
      const current=preview===gps.route;
      const label=current ? 'Resume' : 'Navigate';
      const metres=distanceLabel(current ? gps.remaining : preview.length);
      go.firstElementChild.textContent=label+' · '+metres;
      const small=document.createElement('small');
      small.textContent=preview.goal.name;
      go.firstElementChild.appendChild(small);
    }
    for (const button of choices.querySelectorAll('[data-place]')) {
      button.setAttribute('aria-pressed',button.dataset.place===preview?.goal.name);
    }
  }
  function choose(x,z,name) {
    preview=planRoute(roadPoint(car.x,car.z),roadPoint(x,z,name));
    show();
  }
  function list() {
    choices.replaceChildren();
    for (const [x,z,name] of places.slice(page*5,page*5+5)) {
      const button=document.createElement('button');
      button.dataset.place=name;
      button.textContent=name;
      button.onclick=()=>choose(x,z,name);
      choices.appendChild(button);
    }
    const more=document.createElement('button');
    more.id='map-more';
    more.innerHTML='More · '+(page+1)+'/3<i>›</i>';
    more.onclick=()=>{
      page=(page+1)%3;
      list();
      show();
      el('map-more').focus({preventScroll:true});
    };
    choices.appendChild(more);
  }
  function tab(startsOnly) {
    quick=startsOnly;
    navTab.setAttribute('aria-pressed',!quick);
    quickTab.setAttribute('aria-pressed',quick);
    choices.hidden=actions.hidden=quick;
    for (const button of instant) button.hidden=!quick;
    canvas.setAttribute('aria-label',quick ? 'Prague roads and the four numbered starts' : 'Tap a road to preview directions');
    show();
  }
  navTab.onclick=()=>tab(false);
  quickTab.onclick=()=>tab(true);
  // The touch handler ignores quick consecutive taps outside buttons. A map
  // is also a selection surface, and should accept each tap independently.
  canvas.classList.add('scroll');
  canvas.onclick=e=>{
    if (quick) return;
    const r=canvas.getBoundingClientRect();
    choose(((e.clientX-r.left)/r.width*2-1)*WORLD_HALF,((e.clientY-r.top)/r.height*2-1)*WORLD_HALF);
  };
  go.onclick=()=>{
    if (preview && preview!==gps.route) gps.start(preview,car);
    hide();
  };
  end.onclick=()=>{
    gps.clear();
    preview=null;
    show();
    navTab.focus({preventScroll:true});
  };
  open.onclick=()=>{
    preview=gps.route;
    list();
    tab(false);
    setOpen(true);
    dialog.hidden=false;
    close.focus({preventScroll:true});
  };
  close.onclick=hide;
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if (e.key==='Escape') hide();
  };
  starts.forEach(([name,subtitle,x,z,h],i)=>{
    const button=document.createElement('button');
    button.innerHTML='<b>'+(i+1)+'</b><span>'+name+'<small>'+subtitle+'</small></span><i>›</i>';
    button.onclick=()=>{ gps.clear(); drive(x,z,h); hide(); };
    instant.push(button);
    pane.appendChild(button);
  });
}
