// The overview and the rotating minimap use the same path in world coordinates.
import { gps, distanceLabel } from './navigation.js';

export function traceRoute(g,route,scale,cursor,mini=false) {
  const {points,goal}=route;
  const start=cursor || points[0];
  g.save();
  g.lineJoin=g.lineCap='round';
  g.beginPath();
  g.moveTo(start.x,start.z);
  for (let i=cursor ? cursor.i : 1; i<points.length; i++) {
    g.lineTo(points[i].x,points[i].z);
    // No need to stroke kilometres of distant road in the tiny HUD circle.
    if (mini && points[i].s-start.s>100/scale) break;
  }
  g.strokeStyle='#102236'; g.lineWidth=7/scale; g.stroke();
  g.strokeStyle='#64f7e0'; g.lineWidth=3.8/scale; g.stroke();
  g.translate(goal.x,goal.z);
  g.beginPath(); g.arc(0,0,(mini ? 5 : 8)/scale,0,Math.PI*2);
  g.fillStyle='#ff6969'; g.fill();
  g.strokeStyle='#fff5e0'; g.lineWidth=2/scale; g.stroke();
  g.restore();
}

const icons={
  'Turn left':'M18 21v-9a4 4 0 0 0-4-4H3m6-6L3 8l6 6',
  'Turn right':'M6 21v-9a4 4 0 0 1 4-4h11m-6-6 6 6-6 6',
  'Bear left':'M18 21v-4L5 4m0 9V4h9',
  'Bear right':'M6 21v-4L19 4m0 9V4h-9',
  'Turn around':'M19 21V9a6 6 0 0 0-12 0v8m-5-5 5 5 5-5',
  'Join route':'M4 20l5-5h6l6-9m-8 0h8v8',
  Straight:'M12 21V3m-7 7 7-7 7 7',
  Arrive:'M5 21V3h14l-3 5 3 5H5',
  Arrived:'M3 13l6 6L21 5',
};

export function createGuidance() {
  const panel=document.createElement('div');
  panel.id='guidance';
  panel.hidden=true;
  panel.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg><div><b></b><small></small></div>';
  document.getElementById('hud').appendChild(panel);
  const arrow=panel.querySelector('path'), instruction=panel.querySelector('b'), street=panel.querySelector('small');
  let action, metres, name;
  return (dt,car)=>{
    gps.update(dt,car);
    const hidden=!gps.route && !gps.arrived;
    if (panel.hidden!==hidden) panel.hidden=hidden;
    if (hidden) return;
    if (action!==gps.action || metres!==Math.round(gps.distance)) {
      action=gps.action;
      metres=Math.round(gps.distance);
      arrow.setAttribute('d',icons[action]);
      instruction.textContent=action+(metres>0 ? ' · '+distanceLabel(metres) : '');
    }
    if (name!==gps.name) street.textContent=name=gps.name;
  };
}
