// North-up overview. Reuse the minimap artwork and draw only when opened.
import { WORLD_HALF, edges } from './roads.js';

const starts = [
  ['Čechův most','Across the river to the metronome',254,-380,0],
  ['Štefánikův most','Uphill through Letenský tunel',500,-410,0],
  ['Garáže Letná','Down the ramp to the parking bays',0,-695,0],
  ['Palackého most','West into Smíchov',-42,780,-Math.PI/2],
];

function paint(canvas,base,car) {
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
  starts.forEach(([, ,x,z],i)=>{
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
  function hide() {
    dialog.hidden=true;
    setOpen(false);
    open.focus({preventScroll:true});
  }
  open.onclick=()=>{
    paint(el('overview'),base,car);
    setOpen(true);
    dialog.hidden=false;
    close.focus({preventScroll:true});
  };
  close.onclick=hide;
  dialog.onkeydown=e=>{ if(e.key==='Escape') hide(); };
  starts.forEach(([name,subtitle,x,z,h],i)=>{
    const button=document.createElement('button');
    button.innerHTML='<b>'+(i+1)+'</b><span>'+name+'<small>'+subtitle+'</small></span><i>›</i>';
    button.onclick=()=>{ drive(x,z,h); hide(); };
    el('city-starts').appendChild(button);
  });
}
