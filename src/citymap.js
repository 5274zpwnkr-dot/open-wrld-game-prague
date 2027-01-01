// North-up overview. Reuse the minimap artwork and draw only when opened.
import { WORLD_HALF, edges, edgeAt } from './roads.js';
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

const city={x:0,z:0,half:WORLD_HALF}, centre={x:174,z:-48,half:430};
// Place names over their actual tangents. Use one label per street, even
// where several short stretches of it meet in the centre.
const labels=[
  ['Karlova',52,-25],['Kaprova',71,-161],['Široká',104,-215],
  ['Pařížská',218,-270],['Dlouhá',396,-226],['Celetná',384,-87],
  ['Jilská',135,31],['Konviktská',14,136],['Národní',153,192],
  ['Na Příkopě',402,23],['Křižovnická',-51,-108],['Rytířská',265,72],
  ['Karlův most',-150,-34,12]
].map(([name,x,z,offset=0])=>{
  const {edge,s}=roadPoint(x,z);
  const p=edgeAt(edge,s,{});
  let angle=Math.atan2(p.tz,p.tx);
  if(angle>Math.PI/2) angle-=Math.PI;
  if(angle< -Math.PI/2) angle+=Math.PI;
  return {name,x:p.x,z:p.z,angle,offset};
});
function streetLabels(g,k) {
  g.font='bold 10px system-ui'; g.lineWidth=3.5;
  for(const {name,x,z,angle,offset} of labels) {
    g.save(); g.translate(k*x,k*z+offset); g.rotate(angle);
    g.strokeStyle='#302229'; g.fillStyle='#ffefd5';
    g.strokeText(name,0,0); g.fillText(name,0,0);
    g.restore();
  }
  g.font='bold 11px system-ui';
  for(const id of ['hall','powder','theatre']) {
    const [x,z,,name]=SITES[id];
    g.strokeStyle='#302229'; g.fillStyle='#ffb36b';
    g.strokeText(name,k*x,k*z-16);g.fillText(name,k*x,k*z-16);
    g.beginPath(); g.arc(k*x,k*z,3,0,Math.PI*2);g.stroke();g.fill();
  }
}

function paint(canvas,base,car,quick,route,view) {
  const g=canvas.getContext('2d'), k=160/view.half, extent=k*WORLD_HALF;
  g.setTransform(3,0,0,3,480,480);
  g.translate(-view.x*k,-view.z*k);
  g.drawImage(base,-extent,-extent,2*extent,2*extent);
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
  if(view===centre) streetLabels(g,k);
  else for (const [label,x,z] of [['Dejvice',-704,-773],['Holešovice',684,-914],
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
  const zoom=el('map-zoom');
  let quick=false, page=0, preview=null, view=city;
  zoom.onclick=()=>{
    view=view===city ? centre : city;
    show();
  };

  function hide() {
    dialog.hidden=true;
    setOpen(false);
    open.focus({preventScroll:true});
  }
  function show() {
    zoom.hidden=quick;
    zoom.textContent=view===city ? '＋ Old Town' : '− Whole city';
    zoom.setAttribute('aria-pressed',view===centre);
    paint(canvas,base,car,quick,preview,view);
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
    if (quick) view=city;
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
    choose(view.x+((e.clientX-r.left)/r.width*2-1)*view.half,
      view.z+((e.clientY-r.top)/r.height*2-1)*view.half);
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
    view=city;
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
