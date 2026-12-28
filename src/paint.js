// The painters: one small function per surface. g = colour canvas, m = mask canvas
// (white: takes the building's colour, grey: keeps its own colour, black: window glass).
import { rng } from './lots.js';
export const painters = {};
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function speckle(g, S, n, r0, r1, cols, seed = 1) {
  const R = rng(seed); for (let i = 0; i < n; i++) { const x = R() * S, y = R() * S, r = r0 + (r1 - r0) * R(); g.fillStyle = cols[(R() * cols.length) | 0]; for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { if (x + ox < -r || x + ox > S + r || y + oy < -r || y + oy > S + r) continue; g.beginPath(); g.ellipse(x + ox, y + oy, r, r * (0.5 + 0.5 * R()), R() * 3, 0, 7); g.fill(); } }
}
function blotch(g, S, n, r, dark, light, seed = 3) { // soft stains that wrap round the edges
  const R = rng(seed); for (let i = 0; i < n; i++) { const x = R() * S, y = R() * S, q = r * (0.4 + R()), c = R() < 0.5 ? dark : light; for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { if (x + ox < -q || x + ox > S + q || y + oy < -q || y + oy > S + q) continue; const k = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); k.addColorStop(0, c); k.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = k; g.fillRect(x + ox - q, y + oy - q, 2 * q, 2 * q); } }
}
painters.plain = (g, m, S) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, S, S); blotch(g, S, 20, 120, 'rgba(0,0,0,0.05)', 'rgba(255,255,255,0.2)'); };
painters.asphalt = (g, m, S) => {
  g.fillStyle = '#5a5e60'; g.fillRect(0, 0, S, S); blotch(g, S, 26, 110, 'rgba(30,30,30,0.14)', 'rgba(150,145,140,0.10)', 5);
  speckle(g, S, 5200, 0.5, 1.5, ['rgba(190,185,180,0.35)', 'rgba(30,30,32,0.4)', 'rgba(130,126,122,0.4)'], 6);
  const R = rng(9); g.strokeStyle = 'rgba(28,27,29,0.5)'; for (let i = 0; i < 4; i++) { let x = R() * S, y = R() * S; g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += (R() - 0.5) * 34; y += (R() - 0.35) * 30; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(38,38,40,0.16)'; g.fillRect(S * 0.12, S * 0.55, S * 0.13, S * 0.2);
};
painters.cobble = (g, m, S) => { // small granite setts laid in overlapping arcs
  g.fillStyle = '#4e4843'; g.fillRect(0, 0, S, S); const R = rng(21), rows = 22, cell = S / rows;
  for (let j = -1; j <= rows; j++) for (let i = -1; i <= rows; i++) {
    const bow = (1-Math.sqrt(1-(((i+22)%11-5)/6)**2))*cell*3.1, r2 = rng((((i + rows) % rows) * 73 + ((j + rows) % rows) * 911) + 5), x = (i + (j & 1) * 0.5) * cell, y = j * cell + bow, l = 44 + r2() * 26, w = cell * (0.84 + r2() * 0.1), h = cell * (0.82 + r2() * 0.1), hue = 24 + r2() * 16;
    for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { if (x + ox > S || x + ox + w < 0 || y + oy > S || y + oy + h < 0) continue; g.fillStyle = hsl(hue, 8 + r2() * 5, l); g.beginPath(); g.roundRect(x + ox + 1, y + oy + 1, w - 1, h - 1, 4.5); g.fill(); g.fillStyle = hsl(hue, 10, l + 9, 0.6); g.beginPath(); g.roundRect(x + ox + 3, y + oy + 2.5, w - 6, h * 0.42, 3); g.fill(); }
  }
};
painters.setts = (g, m, S) => { g.fillStyle = '#57504a'; g.fillRect(0, 0, S, S); const R = rng(4), n = 10, c = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const l = 50 + R() * 20, x = (i + (j & 1) * 0.5) * c, w = c - 3; for (const o of [0, -S]) { g.fillStyle = hsl(28 + R() * 8, 10, l); g.beginPath(); g.roundRect(x + o + 1.5, j * c + 1.5, w, c - 3, 6); g.fill(); g.fillStyle = hsl(32, 12, l + 8, 0.5); g.beginPath(); g.roundRect(x + o + 6, j * c + 5, w - 12, c * 0.4, 5); g.fill(); } } };
painters.mosaic = (g, m, S) => { // the black-and-white mosaic pavement of Prague
  g.fillStyle = '#8d857c'; g.fillRect(0, 0, S, S); const n = 48, c = S / n, R = rng(31);
  for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
    const u=Math.abs(i%24-11.5),v=Math.abs(j%24-11.5),d=u+v;
    // Interlocking two-colour diamonds with five-stone rosettes.
    const dark=d===9 || d===10 || d===14 || d===15 || d<3 || d>21 ||
      (u<1 && v>4 && v<8) || (v<1 && u>4 && u<8);
    const l=dark?24+R()*14:73+R()*18;
    g.fillStyle=hsl(dark?218:34,dark?5:12,l);
    g.fillRect(i*c+.42,j*c+.42,c-.84,c-.84);
    g.fillStyle='rgba(255,255,255,.19)';
    g.fillRect(i*c+.75,j*c+.62,c-1.6,.9);
  }
};
painters.grass = (g, m, S) => { g.fillStyle = '#e2e6cf'; g.fillRect(0, 0, S, S); blotch(g, S, 40, 90, 'rgba(120,130,70,0.22)', 'rgba(255,250,200,0.25)', 8); speckle(g, S, 6000, 0.6, 2.4, ['rgba(110,130,60,0.35)', 'rgba(250,245,190,0.4)', 'rgba(80,100,50,0.3)'], 12); };
painters.paint = (g, m, S) => { g.fillStyle = '#efece4'; g.fillRect(0, 0, S, S); speckle(g, S, 1500, 0.6, 3.2, ['rgba(95,92,92,0.75)', 'rgba(120,116,112,0.6)', 'rgba(200,196,190,0.5)'], 15); };
painters.metal = (g, m, S) => { g.fillStyle = '#8b8783'; g.fillRect(0, 0, S, S); const R = rng(2); for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,250,240' : '30,28,28'},0.08)`; g.fillRect(R() * S, 0, 1 + R() * 3, S); } };

// ---------------------------------------------------------------- walls and roofs
const box = (g, m, x, y, w, h, c, k = 255) => { g.fillStyle = c; g.fillRect(x, y, w, h); m.fillStyle = `rgb(${k},${k},${k})`; m.fillRect(x, y, w, h); };
const both = (g, m, c, k, f) => { g.fillStyle = c; g.beginPath(); f(g); g.fill(); m.fillStyle = `rgb(${k},${k},${k})`; m.beginPath(); f(m); m.fill(); };
const shade = (g, x, y, w, h, a0, a1, vert = true, col = '30,18,14') => { const k = vert ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0); k.addColorStop(0, `rgba(${col},${a0})`); k.addColorStop(1, `rgba(${col},${a1})`); g.fillStyle = k; g.fillRect(x, y, w, h); };
function plaster(g, S, base = '#f3ece0', seed = 1, dirt = 1) { g.fillStyle = base; g.fillRect(0, 0, S, S); blotch(g, S, 34, 100, `rgba(120,96,70,${0.07 * dirt})`, 'rgba(255,255,255,0.14)', seed); speckle(g, S, 1400, 0.5, 1.6, [`rgba(110,90,70,${0.13 * dirt})`, 'rgba(255,255,255,0.16)'], seed + 1); const R = rng(seed + 2); for (let i = 0; i < 26 * dirt; i++) { const x = R() * S, y = R() * S, l = 30 + R() * 90; g.fillStyle = `rgba(90,70,54,${0.02 + R() * 0.035})`; g.fillRect(x, y, 1 + R() * 4, l); if (y + l > S) g.fillRect(x, y - S, 2, l); } }
function blocks(g, S, rows, cols, base, vary, seed, mortar = 'rgba(60,46,36,0.45)', lw = 2) {
  const R = rng(seed), h = S / rows, w = S / cols; g.lineWidth = lw;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const x = (i + (j & 1) * 0.5) * w, l = base[2] + (R() - 0.5) * vary, hh = base[0] + (R() - 0.5) * 10, s = base[1] + (R() - 0.5) * 6; for (const o of [0, -S]) { g.fillStyle = hsl(hh, s, l); g.fillRect(x + o, j * h, w, h); g.fillStyle = 'rgba(255,240,215,0.16)'; g.fillRect(x + o + 2, j * h + 2, w - 4, 3); g.fillStyle = 'rgba(40,26,18,0.16)'; g.fillRect(x + o + 2, (j + 1) * h - 5, w - 4, 3); g.strokeStyle = mortar; g.strokeRect(x + o, j * h, w, h); } }
}
painters.sand = (g, m, S) => { blocks(g, S, 9, 6, [36, 22, 82], 12, 41, 'rgba(96,74,54,0.40)'); blotch(g, S, 30, 80, 'rgba(70,50,34,0.16)', 'rgba(255,236,200,0.16)', 42); speckle(g, S, 1800, 0.6, 2, ['rgba(70,52,38,0.2)', 'rgba(255,240,214,0.2)'], 43); };
painters.dark = (g, m, S) => { blocks(g, S, 9, 6, [34, 11, 66], 24, 51, 'rgba(40,32,28,0.45)'); blotch(g, S, 36, 60, 'rgba(30,24,22,0.12)', 'rgba(240,220,190,0.10)', 52); };
painters.quay = (g, m, S) => { blocks(g, S, 8, 5, [33, 14, 70], 16, 61, 'rgba(40,30,24,0.55)', 3); shade(g, 0, S * 0.62, S, S * 0.38, 0, 0.34, true, '24,34,22'); };
painters.brick = (g, m, S) => { blocks(g, S, 24, 9, [14, 34, 62], 14, 71, 'rgba(225,205,180,0.55)', 2); };
painters.plaster = (g, m, S) => plaster(g, S, '#f0e9dd', 81, 1.5);
painters.rustic = (g, m, S) => { plaster(g, S, '#efe7da', 91); const n = 8, h = S / n; for (let j = 0; j < n; j++) { g.fillStyle = 'rgba(70,52,40,0.42)'; g.fillRect(0, j * h, S, 5); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, j * h + 5, S, 4); for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(70,52,40,0.34)'; g.fillRect(((i + (j & 1) * 0.5) * S / 5) % S, j * h, 4, h); } } };
painters.tiles = (g, m, S) => { // beaver-tail clay tiles
  g.fillStyle = '#8a4a30'; g.fillRect(0, 0, S, S); const R = rng(101), n = 16, h = S / 14, w = S / n;
  for (let j = 0; j < 15; j++) for (let i = 0; i <= n; i++) { const jj = j % 14, r = rng((i % n) * 131 + jj * 977 + 3), x = (i + (j & 1) * 0.5) * w - w / 2, y = j * h - 6, l = 58 + r() * 22; g.fillStyle = hsl(13 + r() * 9, 46 + r() * 14, l); g.beginPath(); g.roundRect(x + 1, y - h * 0.4, w - 2, h * 1.42, [0, 0, w * 0.48, w * 0.48]); g.fill(); g.strokeStyle = 'rgba(50,16,8,0.5)'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(255,220,180,0.16)'; g.fillRect(x + 4, y + h * 0.45, w * 0.3, h * 0.4); }
  blotch(g, S, 22, 90, 'rgba(50,24,16,0.24)', 'rgba(255,190,140,0.14)', 102); speckle(g, S, 60, 3, 9, ['rgba(120,124,70,0.16)', 'rgba(60,34,26,0.22)'], 103);
};
painters.slate = (g, m, S) => { blocks(g, S, 18, 12, [222, 8, 70], 18, 111, 'rgba(26,26,34,0.5)', 2); };
painters.copper = (g, m, S) => { g.fillStyle = '#bfe0cd'; g.fillRect(0, 0, S, S); blotch(g, S, 40, 90, 'rgba(50,96,80,0.26)', 'rgba(236,255,240,0.24)', 121); const R = rng(122); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '60,84,66' : '240,255,240'},${0.05 + R() * 0.12})`; g.fillRect(R() * S, R() * S, 1 + R() * 5, 60 + R() * 180); } for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(40,74,62,0.5)'; g.fillRect(i * S / 8, 0, 3, S); g.fillStyle = 'rgba(240,255,246,0.4)'; g.fillRect(i * S / 8 + 3, 0, 3, S); } };
painters.gold = (g, m, S) => { g.fillStyle = '#ffd873'; g.fillRect(0, 0, S, S); blotch(g, S, 26, 90, 'rgba(150,84,10,0.24)', 'rgba(255,250,200,0.4)', 131); };
painters.tunnel = (g, m, S) => { g.fillStyle = '#ece6da'; g.fillRect(0, 0, S, S); for (let j = 0; j < 12; j++) for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(90,84,76,0.35)'; g.lineWidth = 2; g.strokeRect(i * S / 8, j * S / 12, S / 8, S / 12); } g.fillStyle = '#e07a34'; g.fillRect(0, S * 0.58, S, S * 0.07); m.fillStyle = 'rgb(128,128,128)'; m.fillRect(0, S * 0.58, S, S * 0.07); };
painters.glass = (g, m, S) => { m.fillStyle = '#000'; m.fillRect(0, 0, S, S); const k = g.createLinearGradient(0, 0, S, S); k.addColorStop(0, '#5f7f90'); k.addColorStop(1, '#2f4654'); g.fillStyle = k; g.fillRect(0, 0, S, S); for (let i = 0; i < 4; i++) { box(g, m, i * S / 4 - 5, 0, 10, S, '#cfd6d4', 128); box(g, m, 0, i * S / 4 - 6, S, 12, '#cfd6d4', 128); } };
painters.rail = (g, m, S) => { // cast-iron railing panel, 2.25 m wide and 0.75 m high (three rows fit the texture)
  g.fillStyle = '#4c4845'; g.fillRect(0, 0, S, S); m.fillStyle = '#000'; m.fillRect(0, 0, S, S); m.strokeStyle = m.fillStyle = '#fff'; const h = S / 3;
  for (let k = 0; k < 3; k++) { const y = k * h, bar = (x, w) => m.fillRect(x - w / 2, y, w, h); m.fillRect(0, y, S, 12); m.fillRect(0, y + h - 11, S, 11); m.fillRect(0, y + h * 0.2, S, 7); m.fillRect(0, y + h * 0.78, S, 7);
    for (let i = 0; i < 3; i++) { const c = (i + 0.5) * S / 3; bar(i * S / 3, 13); bar((i + 1) * S / 3, 13); for (const d of [-0.3, 0.3]) bar(c + d * S / 3, 8); m.lineWidth = 8; m.beginPath(); m.arc(c, y + h * 0.49, h * 0.2, 0, 7); m.stroke(); m.beginPath(); m.moveTo(c - S * 0.1, y + h * 0.22); m.lineTo(c + S * 0.1, y + h * 0.78); m.moveTo(c + S * 0.1, y + h * 0.22); m.lineTo(c - S * 0.1, y + h * 0.78); m.stroke(); } }
};

// ---------------------------------------------------------------- leaves
function leafCluster(g, m, S, hue, sat, l0, seed, fir) {
  g.fillStyle = hsl(hue, sat, l0); g.fillRect(0, 0, S, S); m.fillStyle = '#000'; m.fillRect(0, 0, S, S); const R = rng(seed), C = S / 2;
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 760; i++) {
    const a = R() * 6.283, q = Math.sqrt(R()) * (0.985 - pass * 0.08), lob = 0.74 + 0.17 * Math.sin(a * 4 + seed) + 0.09 * Math.sin(a * 9 + 2), r = q * C * 0.96 * lob, x = C + Math.cos(a) * r, y = C + Math.sin(a) * r * 0.98, w = 7 + R() * 8, ang = R() * 3.14, top = 1 - y / S;
    g.fillStyle = hsl(hue + (R() - 0.5) * 22 - pass * 3, sat + R() * 14, l0 - 14 + pass * 8 + top * 16 + R() * 9); g.beginPath(); g.ellipse(x, y, w, w * 0.52, ang, 0, 7); g.fill(); if (q > 0.5 && R() < 0.55) continue; m.fillStyle = '#fff'; m.beginPath(); m.ellipse(x, y, w, w * 0.52, ang, 0, 7); m.fill();
  }
}
painters.leaf = (g, m, S) => leafCluster(g, m, S, 92, 24, 38, 7);
painters.fir = (g, m, S) => leafCluster(g, m, S, 122, 18, 33, 19);

// ---------------------------------------------------------------- windows and facades
function glassFill(g, x, y, w, h, R) {
  const k = g.createLinearGradient(x, y, x + w * 0.4, y + h), t = R(); k.addColorStop(0, hsl(205, 20, 46 - t * 8)); k.addColorStop(0.5, hsl(212, 24, 31)); k.addColorStop(1, hsl(218, 22, 24)); g.fillStyle = k; g.fillRect(x, y, w, h);
  if (R() < 0.75) { g.fillStyle = `rgba(240,228,205,${0.24 + R() * 0.3})`; const c = w * (0.13 + R() * 0.15); g.fillRect(x, y, c, h); g.fillRect(x + w - c, y, c, h); } if (R() < 0.35) { g.fillStyle = 'rgba(244,232,206,0.38)'; g.fillRect(x, y, w, h * (0.2 + R() * 0.35)); }
}
/** x,y = top left of the opening */
function win(g, m, x, y, w, h, o, R) {
  const { frame = '#f7f1e6', arch = 0, bars = 1, cross = 0.34 } = o, path = c => { if (arch === 1) { c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); } else if (arch) { c.moveTo(x, y + h); c.lineTo(x, y + h * arch); c.quadraticCurveTo(x + w / 2, y - h * arch, x + w, y + h * arch); c.lineTo(x + w, y + h); } else c.rect(x, y, w, h); };
  g.save(); m.save(); g.beginPath(); path(g); g.clip(); m.beginPath(); path(m); m.clip(); glassFill(g, x, y, w, h, R); m.fillStyle = '#000'; m.fillRect(x, y, w, h);
  const F = (a, b, c, d) => box(g, m, a, b, c, d, frame, 128), t = 7; F(x, y, t, h); F(x + w - t, y, t, h); F(x, y + h - t, w, t); if (!arch) F(x, y, w, t); for (let i = 1; i <= bars; i++) F(x + w * i / (bars + 1) - t / 2, y, t, h); if (cross) F(x, y + h * cross - t / 2, w, t);
  g.strokeStyle = frame; g.lineWidth = 13; if (arch) { g.beginPath(); path(g); g.stroke(); }
  shade(g, x, y, w, h * 0.16, 0.62, 0); shade(g, x, y, w * 0.12, h, 0.4, 0, false); g.restore(); m.restore();
}
const LITE = 200; // mostly keeps its pale colour, takes a hint of the wall tint
function facade(seed, o) {
  return (g, m, S) => {
    plaster(g, S, o.base || '#f4eddf', seed, o.dirt ?? 1); const R = rng(seed * 17 + 3), B = S / 2, w = o.w || 92, h = o.h || 150, top = o.top || 58;
    o.wall && o.wall(g, m, S, R);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = i * B + (B - w) / 2, y = j * B + top; o.around && o.around(g, m, x, y, w, h, i, j, R); win(g, m, x, y, w, h, o, R); box(g, m, x - 12, y + h, w + 24, 9, o.trim || '#fbf5ea', LITE); shade(g, x - 12, y + h + 9, w + 24, 14, 0.34, 0); }
    if (o.course !== 0) for (let j = 0; j < 2; j++) { box(g, m, 0, j * B + B - 13, S, 9, o.trim || '#fbf5ea', LITE); shade(g, 0, j * B + B - 4, S, 12, 0.3, 0); shade(g, 0, j * B, S, 8, 0.12, 0); }
  };
}
const band = (g, m, x, y, w, h, t, c = '#fdf7ec') => { shade(g, x - t - 3, y - t + 4, w + 2 * t + 8, h + t + 8, 0.16, 0.26); box(g, m, x - t, y - t, w + 2 * t, h + t, c, LITE); g.strokeStyle = 'rgba(90,66,46,0.28)'; g.lineWidth = 2; g.strokeRect(x - t, y - t, w + 2 * t, h + t); g.strokeRect(x - t + 6, y - t + 6, w + 2 * t - 12, h + t); };
const lintel = (g, m, x, y, w, over = 20, c = '#fdf7ec') => { box(g, m, x - over, y - 34, w + 2 * over, 13, c, LITE); shade(g, x - over, y - 21, w + 2 * over, 13, 0.42, 0); };
const tri = (g, m, x, y, w, c = '#fdf7ec') => { both(g, m, c, LITE, p => { p.moveTo(x - 22, y - 28); p.lineTo(x + w / 2, y - 54); p.lineTo(x + w + 22, y - 28); }); g.fillStyle = 'rgba(100,70,50,0.28)'; g.beginPath(); g.moveTo(x - 4, y - 31); g.lineTo(x + w / 2, y - 46); g.lineTo(x + w + 4, y - 31); g.fill(); shade(g, x - 20, y - 28, w + 40, 13, 0.42, 0); };
const seg = (g, m, x, y, w, c = '#fdf7ec') => { both(g, m, c, LITE, p => { p.moveTo(x - 20, y - 26); p.quadraticCurveTo(x + w / 2, y - 66, x + w + 20, y - 26); }); shade(g, x - 18, y - 26, w + 36, 13, 0.42, 0); };

painters.f0 = facade(1, { around: (g, m, x, y, w, h, i, j) => { band(g, m, x, y, w, h, 13); (i + j) & 1 ? seg(g, m, x, y, w) : tri(g, m, x, y, w); }, wall: (g, m, S) => { for (const x of [0, S / 2]) { box(g, m, x - 12, 0, 24, S, '#fff9ee', LITE); shade(g, x + 12, 0, 8, S, 0.2, 0, false); } box(g, m, S - 12, 0, 12, S, '#fff9ee', LITE); } });
painters.f1 = facade(2, { base: '#e9dfcb', w: 84, h: 138, top: 66, trim: '#f3ead8', around: (g, m, x, y, w, h) => { band(g, m, x, y, w, h, 12, '#efe5d2'); lintel(g, m, x, y, w); }, wall: (g, m, S) => { const n = 16, c = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * c, y = j * c; g.fillStyle = 'rgba(74,62,58,0.62)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + c, y + c); g.lineTo(x, y + c); g.fill(); g.fillStyle = 'rgba(74,62,58,0.26)'; g.beginPath(); g.moveTo(x, y + c); g.lineTo(x + c / 2, y + c / 2); g.lineTo(x + c, y + c); g.fill(); g.strokeStyle = 'rgba(250,240,220,0.8)'; g.lineWidth = 3; g.strokeRect(x, y, c, c); } } });
painters.f2 = facade(3, { wall: (g, m, S) => { for (let j = 0; j < 16; j++) { g.fillStyle = 'rgba(80,58,40,0.24)'; g.fillRect(0, j * S / 16, S, 4); g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(0, j * S / 16 + 4, S, 3); } }, around: (g, m, x, y, w, h, i, j) => { band(g, m, x, y, w, h, 15); j ? tri(g, m, x, y, w) : lintel(g, m, x, y, w, 24); box(g, m, x - 15, y + h + 9, w + 30, 26, '#f6eede', LITE); } });
painters.f3 = facade(4, { frame: '#5d7f6c', arch: 0.14, w: 104, h: 156, top: 54, bars: 2, cross: 0.3, trim: '#fffaf0', around: (g, m, x, y, w, h, i, j) => { band(g, m, x, y + 10, w, h - 10, 11); both(g, m, '#e2c06a', 128, p => p.arc(x + w / 2, y - 22, 13, 0, 7)); g.strokeStyle = 'rgba(120,150,110,0.8)'; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + w / 2 + s * 13, y - 20); g.quadraticCurveTo(x + w / 2 + s * 50, y - 48, x + w / 2 + s * 66, y - 12); g.stroke(); } box(g, m, x + 4, y + h + 14, w - 8, 20, '#dfead6', 150); }, wall: (g, m, S) => { for (let i = 0; i < 4; i++) { const x = (i & 1 ? 16 : -16) + (i >> 1) * S / 2 + (i & 1 ? 0 : 0); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect((x + S) % S, 0, 5, S); } } });
painters.f4 = facade(5, { dirt: 1.8, w: 88, h: 140, top: 64, around: (g, m, x, y, w, h) => band(g, m, x, y, w, h, 9), course: 0 });
painters.f5 = facade(6, { arch: 0.10, w: 90, h: 150, around: (g, m, x, y, w, h, i, j, R) => { band(g, m, x, y + 8, w, h - 8, 12); const c = ['#6f8f78', '#7a5a44'][j]; for (const s of [-1, 1]) { const X = s < 0 ? x - 46 : x + w + 12; box(g, m, X, y + 10, 34, h - 10, c, 128); for (let k = 0; k < 13; k++) { g.fillStyle = k & 1 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.12)'; g.fillRect(X + 4, y + 18 + k * 10, 26, 5); } } } });
painters.f6 = facade(7, { w: 86, h: 146, wall: (g, m, S) => { for (let i = 0; i < 3; i++) { const x = i * S / 2 - 17; box(g, m, x, 0, 34, S, '#fffaf0', LITE); shade(g, x + 34, 0, 9, S, 0.24, 0, false); g.fillStyle = 'rgba(110,80,56,0.2)'; for (const d of [8, 16, 24]) g.fillRect(x + d, 0, 3, S); for (let j = 0; j < 2; j++) { box(g, m, x - 6, j * S / 2 + 4, 46, 22, '#fff6e2', LITE); shade(g, x - 6, j * S / 2 + 26, 46, 8, 0.3, 0); } } }, around: (g, m, x, y, w, h, i, j) => { band(g, m, x, y, w, h, 10); j ? lintel(g, m, x, y, w, 16) : seg(g, m, x, y, w); } });
painters.f7 = facade(8, { w: 90, h: 146, arch: 0.16, trim: '#f0e2c8', wall: (g, m, S) => { blocks(g, S, 40, 14, [16, 38, 70], 12, 72, 'rgba(236,220,196,0.5)', 1.5); }, around: (g, m, x, y, w, h) => { for (let k = 0; k < 8; k++) box(g, m, x - (k & 1 ? 24 : 15), y + k * h / 8, w + (k & 1 ? 48 : 30), h / 8 + 1, '#f2e6cf', 150); lintel(g, m, x, y, w, 16, '#f2e6cf'); } });
painters.f8 = facade(9, { base: '#f1ece2', w: 168, h: 118, top: 78, bars: 3, cross: 0, frame: '#3d3a3a', course: 0, dirt: 0.8, wall: (g, m, S) => { for (let j = 0; j < 32; j++) { g.fillStyle = 'rgba(100,80,60,0.10)'; g.fillRect(0, j * S / 32, S, 2); } for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(100,80,60,0.08)'; g.fillRect(i * S / 16, 0, 2, S); } }, around: (g, m, x, y, w, h) => { box(g, m, x - 16, y - 9, w + 32, h + 18, '#dcd2c2', 170); } });
painters.f9 = facade(10, { w: 88, h: 146, wall: (g, m, S) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const x = i * S / 2, y = j * S / 2, c = S / 2; const f = (a, p) => { g.fillStyle = a; g.beginPath(); p.forEach((q, k) => k ? g.lineTo(x + q[0] * c, y + q[1] * c) : g.moveTo(x + q[0] * c, y + q[1] * c)); g.fill(); }; f('rgba(255,250,236,0.55)', [[0, 0], [0.5, 0], [0.3, 0.2], [0.3, 0.8], [0, 1]]); f('rgba(90,62,44,0.24)', [[1, 0], [0.5, 0], [0.7, 0.2], [0.7, 0.8], [1, 1]]); f('rgba(90,62,44,0.13)', [[0, 1], [0.5, 0.88], [1, 1]]); } }, around: (g, m, x, y, w, h) => { both(g, m, '#fbf3e3', LITE, p => { p.moveTo(x - 14, y + h); p.lineTo(x - 14, y - 8); p.lineTo(x + w / 2, y - 36); p.lineTo(x + w + 14, y - 8); p.lineTo(x + w + 14, y + h); }); } });
painters.f10 = facade(11, { dirt: 2.6, w: 70, h: 104, top: 92, cross: 0.45, course: 0, wall: (g, m, S, R) => { for (let k = 0; k < 9; k++) { const x = R() * S * 0.85, y = R() * S * 0.9; for (let i = 0; i < 7; i++) { g.fillStyle = hsl(32, 16, 56 + R() * 16); g.beginPath(); g.roundRect(x + R() * 54, y + R() * 32, 20 + R() * 16, 11 + R() * 6, 4); g.fill(); } } }, around: (g, m, x, y, w, h) => { box(g, m, x - 13, y - 13, w + 26, h + 20, '#d8c6a6', 128); g.strokeStyle = 'rgba(70,50,34,0.4)'; g.lineWidth = 2; g.strokeRect(x - 13, y - 13, w + 26, h + 20); } });
painters.f11 = facade(12, { w: 116, h: 146, bars: 3, top: 60, around: (g, m, x, y, w, h, i, j) => { band(g, m, x, y, w, h, 11); lintel(g, m, x, y, w, 18); box(g, m, x - 11, y + h + 9, w + 22, 24, '#f2e8d6', LITE); both(g, m, '#e4d6bb', LITE, p => p.ellipse(x + w / 2, y + h + 21, 26, 8, 0, 0, 7)); both(g, m, '#fdf6e8', LITE, p => p.ellipse(x + w / 2, y - 36, 13, 15, 0, 0, 7)); } });

// ---------------------------------------------------------------- ground floors: four bays per texture (3.2 x 4.2 m each)
function cell(g, m, S, i, f) { const c = S / 2; g.save(); m.save(); g.translate((i & 1) * c, (i >> 1) * c); m.translate((i & 1) * c, (i >> 1) * c); for (const k of [g, m]) { k.beginPath(); k.rect(0, 0, c, c); k.clip(); } f(c); g.restore(); m.restore(); }
function rust(g, m, c) { g.fillStyle = '#efe6d8'; g.fillRect(0, 0, c, c); for (let j = 0; j < 7; j++) { g.fillStyle = 'rgba(80,60,44,0.30)'; g.fillRect(0, 12 + j * c / 7, c, 4); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(0, 16 + j * c / 7, c, 3); } }
function top(g, m, c) { box(g, m, 0, 0, c, 13, '#fbf4e7', LITE); shade(g, 0, 13, c, 16, 0.38, 0); shade(g, 0, c * 0.86, c, c * 0.14, 0, 0.36); }
function shop(g, m, c, wood, text, ink, R, awn) {
  g.fillStyle = '#e9dfd0'; g.fillRect(0, 0, c, c); box(g, m, 14, 34, c - 28, c - 34, wood, 128); box(g, m, 22, 42, c - 44, 34, 'rgba(0,0,0,0.22)', 128); g.fillStyle = ink; g.font = '600 25px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c / 2, 60, c - 56);
  const y = 88, h = c - y - 34; for (const [x, w, d] of [[26, 122, 0], [160, 68, 1]]) { const H = d ? c - y - 6 : h; glassFill(g, x, y, w, H, R); m.fillStyle = '#000'; m.fillRect(x, y, w, H); const k = g.createLinearGradient(0, y, 0, y + H); k.addColorStop(0, 'rgba(255,206,130,0.52)'); k.addColorStop(1, 'rgba(220,140,70,0.16)'); g.fillStyle = k; g.fillRect(x + 6, y + 6, w - 12, H - 10); for (let i = 0; i < 9; i++) { g.fillStyle = hsl(R() * 60 + 10, 40, 30 + R() * 40, 0.7); g.fillRect(x + 8 + R() * (w - 26), y + H * (0.45 + R() * 0.4), 7 + R() * 9, 10 + R() * 14); } g.strokeStyle = wood; g.lineWidth = 8; g.strokeRect(x, y, w, H); if (d) box(g, m, x + 8, y + H * 0.7, w - 16, H * 0.28, wood, 128); }
  if (awn) { for (let i = 0; i < 12; i++) box(g, m, 10 + i * (c - 20) / 12, 78, (c - 20) / 12 + 1, 34, i & 1 ? '#f4ead8' : awn, 128); shade(g, 10, 112, c - 20, 24, 0.5, 0); } top(g, m, c);
}
function portal(g, m, c, door, R) { rust(g, m, c); both(g, m, '#e4d6bd', 170, p => { p.moveTo(58, c); p.lineTo(58, 112); p.arc(c / 2, 112, 70, Math.PI, 0); p.lineTo(198, c); }); both(g, m, door, 128, p => { p.moveTo(76, c); p.lineTo(76, 114); p.arc(c / 2, 114, 52, Math.PI, 0); p.lineTo(180, c); }); g.save(); g.beginPath(); g.moveTo(76, 114); g.arc(c / 2, 114, 52, Math.PI, 0); g.clip(); g.fillStyle = '#36424e'; g.fillRect(70, 50, 120, 64); g.strokeStyle = '#1c1512'; g.lineWidth = 4; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(c / 2, 114); g.lineTo(c / 2 + Math.cos(-i * 0.52) * 60, 114 + Math.sin(-i * 0.52) * 60); g.stroke(); } g.restore(); for (const x of [84, 132]) for (const [y, h] of [[124, 48], [180, 60]]) { g.fillStyle = 'rgba(255,220,170,0.16)'; g.fillRect(x, y, 40, h); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 3; g.strokeRect(x, y, 40, h); } g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(c / 2 - 2, 114, 4, c); g.fillStyle = '#e6c25a'; g.fillRect(136, 176, 7, 9); top(g, m, c); }
function archWin(g, m, c, R, col = '#5a4032') { rust(g, m, c); both(g, m, '#ece0ca', 170, p => { p.moveTo(46, c - 38); p.lineTo(46, 112); p.arc(c / 2, 112, 82, Math.PI, 0); p.lineTo(210, c - 38); }); win(g, m, 60, 44, 136, c - 88, { arch: 1, frame: col, bars: 2, cross: 0.4 }, R); box(g, m, 42, c - 44, 172, 12, '#f2e7d2', LITE); top(g, m, c); }
function passage(g, m, c) { rust(g, m, c); both(g, m, '#dccdb2', 170, p => { p.moveTo(20, c); p.lineTo(20, 122); p.arc(c / 2, 122, 108, Math.PI, 0); p.lineTo(236, c); }); both(g, m, '#1d1614', 128, p => { p.moveTo(38, c); p.lineTo(38, 124); p.arc(c / 2, 124, 90, Math.PI, 0); p.lineTo(218, c); }); const k = g.createRadialGradient(c / 2, 170, 8, c / 2, 170, 100); k.addColorStop(0, 'rgba(255,180,90,0.62)'); k.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = k; g.beginPath(); g.moveTo(38, c); g.lineTo(38, 124); g.arc(c / 2, 124, 90, Math.PI, 0); g.lineTo(218, c); g.fill(); top(g, m, c); }
painters.shopA = (g, m, S) => { const R = rng(201); cell(g, m, S, 0, c => shop(g, m, c, '#2f4a3c', 'KAVÁRNA', '#f3d48a', R)); cell(g, m, S, 1, c => shop(g, m, c, '#5a2c26', 'KNIHY', '#f3dfb4', R, '#a63c30')); cell(g, m, S, 2, c => portal(g, m, c, '#5b3a24', R)); cell(g, m, S, 3, c => archWin(g, m, c, R)); };
painters.shopB = (g, m, S) => { const R = rng(211); cell(g, m, S, 0, c => shop(g, m, c, '#46301f', 'CUKRÁRNA', '#f1cf7c', R)); cell(g, m, S, 1, c => shop(g, m, c, '#34506a', 'PEKÁRNA', '#fff0cf', R, '#3d6a8c')); cell(g, m, S, 2, c => passage(g, m, c)); cell(g, m, S, 3, c => { rust(g, m, c); band(g, m, 76, 62, 104, 136, 13); win(g, m, 76, 62, 104, 136, { bars: 1, cross: 0.36 }, R); g.strokeStyle = 'rgba(24,20,20,0.85)'; g.lineWidth = 3; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(76 + i * 17, 66); g.lineTo(76 + i * 17, 196); g.stroke(); } top(g, m, c); }); };
painters.arcade = (g, m, S) => { const R = rng(221); for (const i of [0, 1]) cell(g, m, S, i, c => passage(g, m, c)); cell(g, m, S, 2, c => shop(g, m, c, '#2a2a30', 'ANTIKVARIÁT', '#e8d8b4', R)); cell(g, m, S, 3, c => shop(g, m, c, '#275545', 'LÉKÁRNA', '#eaf3e0', R, '#2f7a5c')); };
painters.castle = facade(30, { base: '#f6efe0', dirt: 0.8, w: 78, h: 128, top: 66, around: (g, m, x, y, w, h, i, j) => { band(g, m, x, y, w, h, 10); j ? lintel(g, m, x, y, w, 14) : tri(g, m, x, y, w); }, wall: (g, m, S) => { for (let i = 0; i < 3; i++) box(g, m, i * S / 2 - 8, 0, 16, S, '#ece2cf', LITE); } });
painters.gothic = (g, m, S) => {
  blocks(g, S, 14, 9, [32, 14, 66], 18, 231, 'rgba(36,26,20,0.42)'); blotch(g, S, 24, 90, 'rgba(24,18,14,0.28)', 'rgba(240,214,176,0.12)', 232);
  for (const x of [S * 0.25, S * 0.75]) { const w = 118, y0 = 96, y1 = S - 34, p = (c, k) => { c.moveTo(x - w / 2 + k, y1); c.lineTo(x - w / 2 + k, y0 + 90); c.quadraticCurveTo(x - w / 2 + k, y0 + 20, x, y0 - 34 + k * 1.6); c.quadraticCurveTo(x + w / 2 - k, y0 + 20, x + w / 2 - k, y0 + 90); c.lineTo(x + w / 2 - k, y1); }; both(g, m, '#d9c7a8', 160, c => p(c, -14)); both(g, m, '#7d6a54', 150, c => p(c, -4)); both(g, m, '#26313c', 0, c => p(c, 4)); g.save(); g.beginPath(); p(g, 4); g.clip(); const R = rng(233); for (let i = 0; i < 60; i++) { g.fillStyle = hsl([210, 20, 350, 45][i & 3], 40, 34 + R() * 16, 0.5); g.fillRect(x - w / 2 + R() * w, y0 + R() * 340, 14, 18); } g.restore(); for (const d of [-0.17, 0.17]) box(g, m, x + d * w - 4, y0 + 70, 8, y1 - y0 - 70, '#cdbb9c', 128); g.strokeStyle = '#cdbb9c'; g.lineWidth = 7; g.beginPath(); g.arc(x, y0 + 46, 26, 0, 7); g.stroke(); m.strokeStyle = 'rgb(128,128,128)'; m.lineWidth = 7; m.beginPath(); m.arc(x, y0 + 46, 26, 0, 7); m.stroke(); }
};
painters.clock = (g, m, S) => { // the astronomical dial above, the calendar plate below, side by side in one texture (left / right half)
  m.fillStyle = 'rgb(128,128,128)'; m.fillRect(0, 0, S, S); g.fillStyle = '#6d5a48'; g.fillRect(0, 0, S, S); const C = (cx, f) => { g.save(); g.translate(cx, S / 2); f(); g.restore(); }, r = S / 4 - 6, ci = (q, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, q, 0, 7); g.fill(); };
  C(S / 4, () => { ci(r, '#c79a3e'); ci(r * 0.95, '#23242c'); g.fillStyle = '#e8bd5c'; g.font = '700 17px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; g.fillText(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][i % 12], Math.sin(a) * r * 0.84, -Math.cos(a) * r * 0.84); } ci(r * 0.72, '#c79a3e'); ci(r * 0.70, '#3f73a8'); g.save(); g.beginPath(); g.arc(0, 0, r * 0.70, 0, 7); g.clip(); g.fillStyle = '#c8683a'; g.beginPath(); g.arc(0, r * 0.95, r * 0.85, 0, 7); g.fill(); g.fillStyle = '#17171d'; g.beginPath(); g.arc(0, r * 1.02, r * 0.66, 0, 7); g.fill(); g.restore(); g.strokeStyle = '#efcb6e'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r * 0.35, 0, 7); g.stroke(); g.lineWidth = 9; g.strokeStyle = '#d9a945'; g.beginPath(); g.arc(-r * 0.1, r * 0.16, r * 0.44, 0, 7); g.stroke(); g.lineWidth = 6; for (const a of [0.7, 2.4]) { g.beginPath(); g.moveTo(-Math.sin(a) * r * 0.2, Math.cos(a) * r * 0.2); g.lineTo(Math.sin(a) * r * 0.76, -Math.cos(a) * r * 0.76); g.stroke(); } ci(9, '#fff0c0'); });
  C(S * 0.75, () => { ci(r, '#c79a3e'); ci(r * 0.94, '#e6d3a4'); g.strokeStyle = '#8a6a3a'; g.lineWidth = 1.5; for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36; g.beginPath(); g.moveTo(Math.sin(a) * r * 0.84, Math.cos(a) * r * 0.84); g.lineTo(Math.sin(a) * r * 0.94, Math.cos(a) * r * 0.94); g.stroke(); } ci(r * 0.82, '#d2a64c'); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillStyle = ['#7a9cb4', '#9cae6c', '#c88a5c'][i % 3]; g.beginPath(); g.arc(Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.62, r * 0.145, 0, 7); g.fill(); } ci(r * 0.4, '#c79a3e'); ci(r * 0.36, '#5b7fa4'); ci(r * 0.2, '#e4c26a'); });
};
// ---------------------------------------------------------------- street names and road signs
export const PLATES = ['Karlova', 'Celetná', 'Pařížská', 'Národní', 'Husova', 'Dlouhá', 'Nerudova', 'Mostecká', 'Karmelitská', 'Na Příkopě', 'Václavské nám.', 'Smetanovo nábř.', 'Resslova', 'Vodičkova', 'Kaprova', 'Spálená'];
painters.signs = (g, m, S) => { // left half: 16 street plates. right half: a few road signs
  m.fillStyle = 'rgb(128,128,128)'; m.fillRect(0, 0, S, S); g.fillStyle = '#888'; g.fillRect(0, 0, S, S); const h = S / 16; g.textAlign = 'center'; g.textBaseline = 'middle';
  PLATES.forEach((t, i) => { g.fillStyle = '#a4231d'; g.fillRect(0, i * h, S / 2, h); g.strokeStyle = '#f6efe2'; g.lineWidth = 2; g.strokeRect(4, i * h + 3, S / 2 - 8, h - 6); g.fillStyle = '#fffaf0'; g.font = '600 19px "Helvetica Neue", Arial, sans-serif'; g.fillText(t, S / 4, (i + 0.54) * h, S / 2 - 24); });
  const q = S / 4, at = (i, f) => { g.save(); g.translate(S / 2 + (i & 1) * q, (i >> 1) * q); g.beginPath(); g.rect(0, 0, q, q); g.clip(); f(); g.restore(); };
  at(0, () => { g.fillStyle = '#1f5fa8'; g.fillRect(0, 0, q, q); g.fillStyle = '#fff'; g.font = '700 92px Arial'; g.fillText('P', q / 2, q / 2 + 6); });
  at(1, () => { g.fillStyle = '#1f5fa8'; g.fillRect(0, 0, q, q); g.fillStyle = '#fff'; g.font = '700 30px Arial'; g.fillText('TRAM', q / 2, 34); g.font = '700 48px Arial'; g.fillText('17 22', q / 2, 86, q - 16); });
  at(2, () => { g.fillStyle = '#d92f25'; g.fillRect(0, 0, q, q); g.fillStyle = '#fff'; g.beginPath(); g.arc(q / 2, q / 2, q * 0.37, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = '700 58px Arial'; g.fillText('30', q / 2, q / 2 + 4); });
  at(3, () => { g.fillStyle = '#ffd21e'; g.fillRect(0, 0, q, q); g.fillStyle = '#1a1a1a'; for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 36, q); g.lineTo(i * 36 + 18, q); g.lineTo(i * 36 + 18 + q / 2, 0); g.lineTo(i * 36 + q / 2, 0); g.fill(); } });
  for (const [i, t, u] of [[4, 'CENTRUM', '↙  Staré Město'], [6, 'LETIŠTĚ', '↑  Plzeň  D5']]) { g.save(); g.translate(S / 2, (i >> 1) * q); g.fillStyle = i === 4 ? '#1f5fa8' : '#1b7a48'; g.fillRect(0, 0, S / 2, q); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(7, 7, S / 2 - 14, q - 14); g.fillStyle = '#fff'; g.font = '700 38px Arial'; g.fillText(t, S / 4, 46); g.font = '600 25px Arial'; g.fillText(u, S / 4, 92); g.restore(); }
};

// Additional street-facing bays. Leave the frames and glass masks intact.
painters.trades = (g,m,S) => {
  const R=rng(731);
  const fronts=[['#293541','KNIHKUPECTVÍ'],['#773941','KVĚTINY'],['#425643','POTRAVINY'],['#563d30','HODINY']];
  fronts.forEach(([wood,text],i)=>cell(g,m,S,i,c=>shop(g,m,c,wood,text,'#ffe9bd',R)));
};

// White enamel letters on tintable backgrounds. The lower half is shared
// by tram stop markers and the Czech pedestrian crossing pictogram.
painters.enamel = (g,m,S) => {
  g.save(); m.save();
  g.textAlign='center'; g.textBaseline='middle'; g.font='bold 49px Georgia, serif';
  m.textAlign='center'; m.textBaseline='middle'; m.font=g.font;
  for (let i=0;i<36;i++) {
    m.fillStyle='#808080';
    m.fillText(i.toString(36),(i%10+.5)*S/10,(Math.floor(i/10)+.51)*S/8);
  }
  g.fillStyle='#bd111c'; g.fillRect(308,192,204,64);
  g.fillStyle='#fff'; g.font='bold 49px sans-serif'; g.fillText('STOP',410,226);
  g.translate(0,256);
  const rect=(c,...a)=>{ g.fillStyle=c; g.fillRect(...a); };
  rect('#b91b26',0,0,256,256); rect('#fff',15,15,226,226);
  rect('#172535',68,67,120,105); rect('#fff',79,81,98,51);
  rect('#fff',81,144,14,12); rect('#fff',161,144,14,12);
  g.lineWidth=10; g.strokeStyle='#172535';
  g.beginPath(); g.moveTo(117,67); g.lineTo(95,40); g.lineTo(167,40); g.lineTo(137,67);
  g.moveTo(101,173); g.lineTo(70,212); g.moveTo(155,173); g.lineTo(186,212); g.stroke();
  g.translate(256,0);
  rect('#174997',0,0,256,256); g.fillStyle='#fff';
  g.beginPath(); g.moveTo(128,18); g.lineTo(239,227); g.lineTo(17,227); g.fill();
  rect('#222',119,103,21,49);
  g.fillStyle='#222'; g.beginPath(); g.arc(135,85,13,0,Math.PI*2); g.fill();
  g.strokeStyle='#222'; g.lineWidth=12;
  g.beginPath(); g.moveTo(93,187); g.lineTo(128,145); g.lineTo(168,187);
  g.moveTo(96,144); g.lineTo(126,110); g.lineTo(166,140); g.stroke();
  for (let i=0;i<5;i++) rect('#222',52+32*i,200,21,12);
  g.restore(); m.restore();
};

painters.cottages=(g,m,S)=>{
  const R=rng(431);
  for (let i=0;i<4;i++) cell(g,m,S,i,c=>{
    plaster(g,c,'#fff6ee',i+11,1.8);
    const wood=['#66362b','#263c41','#3b4838','#5f3522'][i], x=i%2?34:148;
    box(g,m,0,222,c,34,'#725b4f',171);
    box(g,m,x-7,107,77,149,'#ead2ac',151);
    box(g,m,x,113,63,143,wood,128);
    for(let k=0;k<6;k++) shade(g,x+k*10,115,3,140,.48,0,false);
    box(g,m,x+48,185,10,5,'#c79855',128);
    const h=i%2?135:30;
    box(g,m,h-9,105,95,84,'#e8dbc4',157);
    win(g,m,h,112,77,71,{frame:wood},R);
    shade(g,0,0,c,31,.38,0);
    if (i===2) for(const n of [0,1,2,3]) box(g,m,0,n*17,c,7,wood,128);
  });
};
