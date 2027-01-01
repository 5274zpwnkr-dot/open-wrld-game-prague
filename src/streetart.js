// Painted enamel, joinery and displays. Pixel coordinates here start at the
// top of a 512px canvas. Inset the UVs to avoid sampling neighbouring signs.
import { edges, PLAZAS } from './roads.js';
import { rng } from './lots.js';

export const uv = (x, y, w, h, pad = 1) =>
  [(x+pad)/512, 1-(y+h-pad)/512, (x+w-pad)/512, 1-(y+pad)/512];

const names = [...new Set([...edges.map(e => e.name), ...PLAZAS.map(p => p.n)])];
// A near-physical aspect ratio keeps the diacritics legible on long names.
const columns=4, plateWidth=512/columns;
const plateHeight = Math.floor(512 / Math.ceil(names.length / columns));
export function streetPlate(name) {
  const i = names.indexOf(name);
  return i < 0 ? null : uv(i%columns*plateWidth, Math.floor(i/columns)*plateHeight, plateWidth, plateHeight);
}

function rect(g, colour, x, y, w, h) {
  g.fillStyle = colour; g.fillRect(x,y,w,h);
}
function oval(g, colour, x, y, w, h, a=0) {
  g.fillStyle = colour; g.beginPath(); g.ellipse(x,y,w,h,a,0,Math.PI*2); g.fill();
}
function label(g, colour, text, x, y, w, size, face='Arial, sans-serif') {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold ' + size + 'px ' + face;
  g.fillStyle = colour; g.fillText(text,x,y,w);
}
function enamel(g, colour, text, x, y, w, h) {
  rect(g,colour,x,y,w,h);
  g.lineWidth = h > 32 ? 2 : 1; g.strokeStyle = '#fff6db';
  g.strokeRect(x+4,y+2,w-8,h-4);
  label(g,'#fffdf3',text,x+w/2,y+h*.54,w-20,Math.round(h*.68));
}
function plaques(g,m) {
  rect(m,'#808080',0,0,512,512);
  names.forEach((name,i) => {
    const x = i%columns*plateWidth, y = Math.floor(i/columns)*plateHeight;
    // The painted letters are wider on the canvas than on the wall.
    g.save(); g.translate(x,y); g.scale(1.13,1);
    enamel(g,'#b51c21',name.toUpperCase(),0,0,plateWidth/1.13,plateHeight);
    g.restore();
  });
}

export const STORES = [
  ['KAVÁRNA', 'KÁVA', '#204a42', '#28604e'],
  ['KNIHY', 'KNIHY', '#67272c', '#9c3536'],
  ['KVĚTINY', 'FLORA', '#536848', '#78894f'],
  ['PEKÁRNA', 'CHLÉB', '#263e5a', '#345e78'],
  ['CUKRÁRNA', 'DORTY', '#843f49', '#bc5b55'],
  ['GALERIE', 'UMĚNÍ', '#394655', '#ba772f'],
  ['ANTIKVARIÁT', 'ANTIK', '#372a28', '#98643b'],
  ['LÉKÁRNA', 'LÉKY', '#1d584a', '#307d66']
];
const gold = '#ffe4a0', ivory = '#fff5db';
function bouquet(g, R, x, y, scale) {
  g.save(); g.translate(x,y); g.scale(scale,scale);
  for (let j=0; j<38; j++) {
    const s = R()*2-1;
    oval(g, ['#253b21','#446528','#899549'][j%3], s*14, -R()*9, 2, 6, s);
  }
  for (let j=0; j<21; j++) {
    const u=R()*28-14, v = -5-R()*10;
    oval(g, ['#a71630','#de2c2d','#ff644e','#ffe2d9'][j%4], u,v,2.4,2.1);
    oval(g,'#ffc471',u-.5,v-.4,.7,.7);
  }
  g.restore();
}
function details(g,m) {
  rect(m,'#808080',0,0,512,512);
  const R = rng(381);
  for (let i=0; i<8; i++) {
    const [,name,base,stripe] = STORES[i], x=(i%4)*128, y=(i>>2)*128;
    rect(g,base,x,y,128,96);
    g.lineWidth=2; g.strokeStyle=gold; g.strokeRect(x+5,y+5,118,86);
    g.strokeRect(x+9,y+9,110,78);
    label(g,gold,name,x+64,y+63,99,25,'Georgia, serif');
    if (i===7) {
      rect(g,ivory,x+58,y+16,12,30); rect(g,ivory,x+49,y+25,30,12);
    } else {
      label(g,gold,['☕','❦','✿','❧','♛','✦','❦'][i],x+64,y+31,58,29,'serif');
    }
    for (let j=0; j<8; j++) {
      rect(g,j%2 ? stripe : ivory,x+j*16,y+96,16,32);
      rect(g,'#20171322',x+j*16,y+96,2,32);
    }
    for (let j=0; j<2; j++) {
      const n = i+j*8, a=x, b=256+(n>>2)*44;
      enamel(g,'#b0211f',String(131+n*47),a,b,68,44);
      enamel(g,'#15538a',String(2+n*3),a+68,b,60,44);
    }
  }
  // Flower boxes and a brass entry panel with two columns of doorbells.
  rect(g,'#344221',0,432,256,80);
  for (let i=0;i<11;++i) bouquet(g,R,i*25,481,2.8);
  rect(g,'#853b22',0,486,256,26); rect(g,'#c46c44',0,482,256,8);
  rect(g,'#453a2c',256,432,64,80); rect(g,'#a48857',259,435,58,74);
  for (let j=0;j<6;j++) for (const x of [263,290]) {
    rect(g,'#e6d9bb',x,441+j*11,15,7);
    oval(g,'#33271d',x+19,444+j*11,3,3);
  }
  rect(g,'#3b463f',320,432,88,80); rect(g,'#131d19',329,446,70,10);
  rect(g,'#a4a28d',328,443,72,5); rect(g,ivory,343,466,39,10);
  oval(g,'#ce9e56',364,491,4,4);
  enamel(g,'#1b5299','P',408,432,104,80);
}

function shelf(g,R,id,x,y,w) {
  rect(g,'#996039',x,y,w,6); rect(g,'#efc789',x,y,w,1.7);
  for (let u=x+3; u<x+w-7;) {
    if (id===2) {
      rect(g,'#a65a3b',u+4,y-15,17,15);
      bouquet(g,R,u+12,y-15,.84); u+=27;
    } else if (id===3) {
      oval(g,'#ab5326',u+10,y-6,11,7);
      oval(g,'#e49649',u+10,y-8,10,5);
      for (let j=0;j<3;j++) oval(g,'#ffe395',u+5+j*5,y-9,1,4,.6);
      u+=25;
    } else if (id===1 || id===6) {
      const h=14+R()*17, t=4+R()*5;
      rect(g,['#a34531','#254659','#47706a','#684339','#c29556'][R()*5|0],u,y-h,t,h);
      rect(g,gold,u+1,y-h+4,t-2,1.4); rect(g,gold,u+1,y-4,t-2,1); u+=t+.7;
    } else if (id===5) {
      rect(g,'#e4b26a',u,y-32,29,32); rect(g,ivory,u+2,y-30,25,28);
      rect(g,'#427484',u+5,y-26,19,19); oval(g,'#eb834b',u+12,y-15,7,7);
      u+=35;
    } else if (id===7) {
      const h = 12+R()*12;
      rect(g,ivory,u,y-h,10,h); rect(g,'#307963',u,y-h+3,10,4); u+=12;
    } else {
      const size=id===4?18:12;
      oval(g,ivory,u+10,y-1,size*.74,2);
      if(id===0) oval(g,ivory,u+17,y-5,4,4);
      rect(g,id===4?'#a86444':ivory,u+3,y-10,size,9);
      rect(g,id===4?'#f5d6bd':'#582917',u+3,y-10,size,2);
      if(id===4) oval(g,'#e13f49',u+11,y-13,3,3);
      u+=25;
    }
  }
}

export function paintStore(g,m,id) {
  const [name,,wood] = STORES[id], R=rng(278+id), ink = id%2 ? ivory : gold;
  rect(g,'#d7c6ae',0,0,256,256); rect(m,'#808080',10,24,236,232);
  rect(g,wood,10,24,236,232);
  rect(g,'#1d0c0a55',18,32,220,43);
  g.strokeStyle=ink; g.lineWidth=1.5; g.strokeRect(21,35,214,37);
  label(g,ink,name,128,55,196,26,'Georgia, serif');
  for(const [x,w,h] of [[22,131,134],[166,68,160]]) {
    const k=g.createLinearGradient(0,84,0,217);
    k.addColorStop(0,'#1e1b1a'); k.addColorStop(.38,'#77462e'); k.addColorStop(1,'#291c1a');
    rect(g,k,x,84,w,h); rect(m,'#595959',x,84,w,h);
    g.save(); g.beginPath(); g.rect(x,84,w,h); g.clip();
    for(let i=0;i<12;i++)
      rect(g,'#120d0b77',x+R()*w,122+R()*16,5+R()*10,88);
    for(let u=x+19; u<x+w; u+=43) {
      const y=100+R()*10, light=g.createRadialGradient(u,y,2,u,y,29);
      light.addColorStop(0,'#ffb947ce'); light.addColorStop(1,'#ff9b2700');
      rect(g,light,u-30,y-30,60,60); rect(g,'#180f0c',u,84,1.5,y-84);
      oval(g,'#fff6c4',u,y,5,6); oval(g,'#d39350',u,y-3,9,3);
    }
    if(x===22) {
      for (const y of [168,208]) shelf(g,R,id,x,y,w);
      rect(g,wood,85,84,5,h);
    } else {
      rect(g,wood,x,198,w,46); rect(g,'#0003',x+7,205,w-14,34);
      rect(g,ivory,x+20,139,32,27); rect(g,wood,x+22,141,28,8);
      for(let j=0;j<3;j++) rect(g,wood,x+25,152+j*4,22,1.5);
      rect(g,ink,172,158,4,24);
    }
    rect(g,wood,x,121,w,6);
    g.fillStyle='#fffbec19'; g.beginPath(); g.moveTo(x,84); g.lineTo(x+w*.8,84);
    g.lineTo(x,185); g.fill(); g.restore();
  }
  for(const x of [11,154,235]) {
    rect(g,'#fff4d42b',x,82,3,174); rect(g,'#130d0a5c',x+7,82,3,174);
  }
  for(const x of [23,88]) {
    rect(g,'#0003',x,226,61,24); rect(g,'#fff4d437',x,249,61,2);
  }
}

function wayfinding(g,m) {
  rect(m,'#808080',0,0,512,512);
  ['17','9','7','26'].forEach((number,i)=>{
    rect(g,'#181d1f',128*i,448,128,64);
    label(g,'#ffc450',number,i*128+64,482,105,56);
  });
  enamel(g,'#194d77','LETENSKÝ TUNEL',0,0,512,96);
  enamel(g,'#154b9d','P   GARÁŽE LETNÁ',0,96,512,96);
  enamel(g,'#007561','↑   VÝJEZD',0,192,384,96);
  enamel(g,'#154b9d','P',384,192,128,128);
  for (let i=0;i<4;i++) enamel(g, i<2 ? '#0a7e89' : '#ce4d20','A'+(i+1),i*128,320,128,128);
}

export const streetPainters = { plaques, details, wayfinding };

// Left half of the road-sign sheet. Keep all the small props on one material.
export function streetFurniture(g) {
  g.save();
  // A summer poster with a cut-paper silhouette of Prague.
  rect(g,'#0e4049',0,0,128,208);
  oval(g,'#ee6d46',64,111,52,52);
  for(let i=0;i<13;i++) {
    const x=i*10, y=131-9*Math.cos(i*2.7), spire=i===4||i===6||i===10;
    rect(g,'#122333',x,y,11,45);
    g.fillStyle='#122333'; g.beginPath(); g.moveTo(x,y);
    g.lineTo(x+5,y-(spire?56:10)); g.lineTo(x+11,y); g.fill();
    rect(g,gold,x+4,y+3,2,6);
  }
  rect(g,'#122333',0,160,128,48);
  for(let i=0;i<15;i++) rect(g,'#7fbdb9',i*9,164+(i%3)*3,8,2);
  label(g,ivory,'PRAHA',64,28,116,32,'Georgia, serif');
  label(g,gold,'LETNÍ FESTIVAL',64,52,110,13);
  label(g,ivory,'ČERVEN – SRPEN',64,191,110,11);
  // Stop timetable, route diagram and interchange points.
  rect(g,'#eee8d8',128,0,128,208); rect(g,'#bd2822',128,0,128,34);
  label(g,ivory,'TRAMVAJE',192,17,110,18);
  for(let i=0;i<8;i++) {
    const x=136+i*16;
    rect(g,'#268587',x,55,17,4); oval(g,'#18445d',x,57,4,4);
    for(let j=0;j<20;j++) rect(g,j%5?'#776957':'#ab312b',x,77+j*6,10,2);
  }
  // Cast cover and a multi-spoke wheel.
  for(const [x,wheel] of [[64,false],[192,true]]) {
    g.save(); g.translate(x,272);
    for(const [r,c] of [[64,'#262425'],[60,'#767474'],[56,'#343334'],[51,wheel?'#121315':'#545253']])
      oval(g,c,0,0,r,r);
    for(let j=0;j<(wheel?10:24);j++) {
      g.rotate(Math.PI*2/(wheel?10:24));
      if(wheel) {
        rect(g,'#8a8e93',-6,10,13,44); rect(g,'#ced0ce',-6,10,5,44);
      } else {
        for(let i=0;i<4;i++) rect(g,'#29282a',-3,24+i*8,6,6);
      }
    }
    oval(g,wheel?'#b8b8b5':'#252323',0,0,18,18);
    if(wheel) {
      oval(g,'#252629',0,0,9,9);
      for(let j=0;j<5;j++) { g.rotate(2*Math.PI/5); oval(g,'#383739',0,14,2.4,2.4); }
    } else label(g,'#d7c7ae','PRAHA',0,1,33,10);
    g.restore();
  }
  ['5A2 1642','8AA 2170','3AC 1948','2AR 7043'].forEach((t,i)=>{
    const x=(i%2)*128, y=336+(i>>1)*32;
    rect(g,'#16171a',x,y,128,32); rect(g,'#f3f1e9',x+3,y+3,122,26);
    rect(g,'#21438b',x+3,y+3,16,26); label(g,'#fff','CZ',x+11,y+20,14,9);
    label(g,'#141417',t,x+72,y+17,98,22);
  });
  rect(g,'#878d84',0,400,128,112);
  g.lineWidth=2; g.strokeStyle='#303737';g.strokeRect(6,406,116,100);
  for(let i=0;i<6;i++) rect(g,'#444a46',15,415+5*i,45,2);
  rect(g,'#fbd348',79,418,23,26); label(g,'#2d2822','⚡',90,431,18,17);
  rect(g,'#282421',16,463,7,16);
  rect(g,'#ad9e89',128,400,128,112);
  g.translate(191,461); g.rotate(-.16);
  g.font='italic 900 48px sans-serif'; g.lineWidth=9;
  g.strokeStyle='#41353d'; g.strokeText('VLT',0,0,104);
  g.fillStyle='#b5d3c7'; g.fillText('VLT',0,0,104);
  g.strokeStyle='#9e4244'; g.lineWidth=4; g.beginPath();
  g.moveTo(-57,23); g.quadraticCurveTo(10,12,52,27); g.stroke();
  g.restore();
}

// Spare rows either side of the Orloj dials, for ornaments and inscriptions.
export function ornaments(g) {
  g.save();
  g.translate(64,64);
  for(const [r,c] of [[63,'#7c6236'],[59,gold],[55,'#1d2831'],[39,'#9b7944'],[37,'#27313e']])
    oval(g,c,0,0,r,r);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    label(g,gold,['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i],
      Math.sin(a)*47,-Math.cos(a)*47,22,12,'Georgia, serif');
  }
  for(const [angle,len] of [[-.94,27],[1.04,41]]) {
    g.save(); g.rotate(angle); rect(g,gold,-2,-len,4,len+6);
    oval(g,gold,0,-len*.8,4,7); g.restore();
  }
  oval(g,gold,0,0,6,6); g.restore();
  // Carved doors in deep brown and verdigris, patterned brass hinge bands.
  for(const x of [128,256]) {
    const base=x===128?'#502c20':'#325357';
    rect(g,'#1a1510',x,0,128,128);
    for(const a of [x+6,x+66]) {
      rect(g,base,a,6,56,120);
      for(const y of [11,72]) {
        rect(g,'#180d0acc',a+5,y,46,48); rect(g,base,a+9,y+4,38,40);
        rect(g,'#ffe9a448',a+9,y+4,38,2);
        oval(g,'#c38f47',a+28,y+25,6,8); oval(g,'#4e3318',a+28,y+25,4,6);
      }
      rect(g,'#cca366',a,62,56,5);
    }
  }
  // An enamel shield and three crenellated towers.
  rect(g,'#593e30',384,0,128,128);
  for(const [inset,c] of [[0,gold],[6,'#ac2724']]) {
    g.beginPath(); g.moveTo(395+inset,6+inset); g.lineTo(501-inset,6+inset);
    g.quadraticCurveTo(504-inset,96,448,122-inset);
    g.quadraticCurveTo(392+inset,96,395+inset,6+inset); g.fillStyle=c; g.fill();
  }
  for(const x of [421,440,459]) {
    const y=x===440?22:34;
    rect(g,gold,x,y,16,79-y); rect(g,'#682322',x+6,y+6,5,11);
    for(let i=0;i<3;i++) rect(g,ivory,x+i*6,y-5,4,6);
  }
  rect(g,'#cc9540',416,69,64,16); rect(g,'#302224',439,73,18,18);
  for(const [y,title] of [[384,'NÁRODNÍ DIVADLO'],[448,'NÁRODNÍ MUZEUM']]) {
    rect(g,'#473422',0,y,384,64);
    rect(g,'#e4b85e',0,y+3,384,3); rect(g,'#e4b85e',0,y+58,384,3);
    label(g,gold,title,192,y+34,369,36,'Georgia, serif');
  }
  rect(g,'#183b40',384,384,128,128);
  for(const [r,c] of [[60,gold],[55,'#175560'],[47,'#173952']]) oval(g,c,448,448,r,r);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    oval(g,i%2?gold:'#cd7152',448+Math.sin(a)*28,448-Math.cos(a)*28,6,17,a);
  }
  oval(g,gold,448,448,12,12);
}

// Paint the dials at the same scale as their stone surrounds. The astronomical
// dial has a blue sky, day/night boundary, eccentric zodiac ring and solar hand.
export function orloj(g,m) {
  rect(m,'#808080',0,0,512,512); rect(g,'#78614a',0,0,512,512);
  const brass='#e6ac47', ink='#142132', gold='#ffe293', turn=Math.PI/6;
  function circle(x,y,r,colour,t) {
    g.strokeStyle=colour; g.lineWidth=t; g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.stroke();
  }
  function rays(n,r,length,width,colour) {
    g.save();
    for(let i=0;i<n;++i) {
      rect(g,colour,-width/2,-r,width,length); g.rotate(2*Math.PI/n);
    }
    g.restore();
  }
  g.save(); g.translate(128,256);
  oval(g,'#11191e',0,0,124,124);
  circle(0,0,121,brass,2); circle(0,0,100,brass,2); rays(96,120,4,1,gold);
  for(let i=0;i<24;i++) {
    const a=turn*i/2;
    label(g,gold,['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i%12],
      Math.sin(a)*108,-Math.cos(a)*108,19,12,'Georgia, serif');
  }
  g.save();
  g.beginPath(); g.arc(0,0,99,0,Math.PI*2); g.clip();
  const sky=g.createLinearGradient(0,-95,0,42);
  sky.addColorStop(0,'#1d4e85'); sky.addColorStop(1,'#5892a9');
  rect(g,sky,-100,-100,200,200);
  oval(g,'#b95630',0,117,127,116); oval(g,'#141623',0,122,102,100);
  circle(0,117,120,brass,2); circle(0,122,101,gold,1);
  for(const s of [-1,1]) for(let i=1;i<=5;i++) {
    g.beginPath(); g.moveTo(s*i*17,-100); g.quadraticCurveTo(s*i*5,-17,s*i*22,49);
    g.strokeStyle='#e7ae54aa'; g.lineWidth=1.6; g.stroke();
  }
  for(const r of [47,67,86]) circle(0,0,r,brass,1.4);
  rays(48,98,6,1,brass);
  g.restore();
  g.save(); g.translate(-13,19); g.rotate(-.25);
  circle(0,0,63,ink,13); circle(0,0,70,gold,2); circle(0,0,56,brass,2);
  for(let i=0;i<12;i++) {
    label(g,gold,'♈♉♊♋♌♍♎♏♐♑♒♓'[i],0,-63,13,12,'serif');
    g.rotate(turn/2); rect(g,brass,-.7,-69,1.4,13); g.rotate(turn/2);
  }
  g.restore();
  oval(g,'#244673',0,0,19,19); circle(0,0,19,gold,2);
  for(const a of [-.9,1.16]) {
    g.save(); g.rotate(a); rect(g,brass,-2,-112,4,138);
    g.translate(0,-79);
    if(a<0) { rays(12,18,8,2,gold); oval(g,gold,0,0,12,12); oval(g,brass,1,0,8,8); }
    else { oval(g,gold,0,0,10,10); oval(g,ink,4,-2,8,8); }
    g.restore();
  }
  oval(g,gold,0,0,7,7);
  g.translate(256,0);
  oval(g,'#ecd096',0,0,123,123); circle(0,0,119,'#976834',4);
  rays(180,116,9,1,'#75462c'); circle(0,0,101,ink,2);
  oval(g,'#b57e30',0,0,97,97);
  const R=rng(8783);
  for(let i=0;i<12;i++) {
    const a=turn*i, x=Math.sin(a)*75, y=-Math.cos(a)*75;
    // Small landscapes and portraits around the calendar.
    g.save(); g.translate(x,y);
    circle(0,0,19,ink,2); circle(0,0,17,gold,2);
    g.beginPath(); g.arc(0,0,16,0,2*Math.PI); g.clip();
    rect(g,'#628b9f',-16,-16,32,32); oval(g,'#a9965a',0,14,22,14);
    oval(g,['#74402a','#293c52','#6f3325'][i%3],0,15,12,14);
    oval(g,'#e3b57f',0,-2,5,7); oval(g,'#432f27',-1,-7,7,3+R()*3);
    rect(g,gold,-1,4,2,12); g.restore();
    const u=Math.sin(a+turn/2)*45,v=-Math.cos(a+turn/2)*45;
    oval(g,ink,u,v,10,10); circle(u,v,10,gold,1.5);
    label(g,ivory,'♈♉♊♋♌♍♎♏♐♑♒♓'[i],u,v,13,11,'serif');
  }
  oval(g,'#235470',0,0,31,31); circle(0,0,30,gold,3);
  for(const x of [-14,0,14]) {
    rect(g,gold,x-5,-9,10,24); rect(g,ink,x-2,-3,4,8);
    oval(g,'#bd3c20',x,-9,6,5);
  }
  rect(g,brass,-18,8,36,8); rect(g,ink,-4,9,8,7);
  g.restore();
  ornaments(g);
}
