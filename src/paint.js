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
  g.fillStyle = '#5b5a5c'; g.fillRect(0, 0, S, S); blotch(g, S, 26, 110, 'rgba(30,28,30,0.16)', 'rgba(150,145,140,0.10)', 5);
  speckle(g, S, 5200, 0.5, 1.5, ['rgba(190,185,180,0.35)', 'rgba(30,30,32,0.4)', 'rgba(130,126,122,0.4)'], 6);
  const R = rng(9); g.strokeStyle = 'rgba(28,27,29,0.5)'; for (let i = 0; i < 4; i++) { let x = R() * S, y = R() * S; g.lineWidth = 1 + R(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += (R() - 0.5) * 34; y += (R() - 0.35) * 30; g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = 'rgba(38,37,40,0.35)'; g.fillRect(S * 0.12, S * 0.55, S * 0.13, S * 0.2);
};
painters.cobble = (g, m, S) => { // small granite setts laid in overlapping arcs
  g.fillStyle = '#4e4843'; g.fillRect(0, 0, S, S); const R = rng(21), rows = 26, cell = S / rows;
  for (let j = -1; j <= rows; j++) for (let i = -1; i <= rows; i++) {
    const bow = Math.sin((i + 0.5) / rows * Math.PI * 4) * cell * 0.9, r2 = rng((((i + rows) % rows) * 73 + ((j + rows) % rows) * 911) + 5), x = (i + (j & 1) * 0.5) * cell, y = j * cell + bow, l = 44 + r2() * 26, w = cell * (0.84 + r2() * 0.1), h = cell * (0.82 + r2() * 0.1), hue = 24 + r2() * 16;
    for (const ox of [0, S, -S]) for (const oy of [0, S, -S]) { if (x + ox > S || x + ox + w < 0 || y + oy > S || y + oy + h < 0) continue; g.fillStyle = hsl(hue, 8 + r2() * 5, l); g.beginPath(); g.roundRect(x + ox + 1, y + oy + 1, w - 1, h - 1, 4.5); g.fill(); g.fillStyle = hsl(hue, 10, l + 9, 0.6); g.beginPath(); g.roundRect(x + ox + 3, y + oy + 2.5, w - 6, h * 0.42, 3); g.fill(); }
  }
};
painters.setts = (g, m, S) => { g.fillStyle = '#57504a'; g.fillRect(0, 0, S, S); const R = rng(4), n = 10, c = S / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const l = 50 + R() * 20, x = (i + (j & 1) * 0.5) * c, w = c - 3; for (const o of [0, -S]) { g.fillStyle = hsl(28 + R() * 8, 10, l); g.beginPath(); g.roundRect(x + o + 1.5, j * c + 1.5, w, c - 3, 6); g.fill(); g.fillStyle = hsl(32, 12, l + 8, 0.5); g.beginPath(); g.roundRect(x + o + 6, j * c + 5, w - 12, c * 0.4, 5); g.fill(); } } };
painters.mosaic = (g, m, S) => { // the black-and-white mosaic pavement of Prague
  g.fillStyle = '#8d857c'; g.fillRect(0, 0, S, S); const n = 32, c = S / n, R = rng(31);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const d = ((i % 16) + 16) % 16, e = ((j % 16) + 16) % 16, dia = Math.abs(d - 8) + Math.abs(e - 8), dark = dia === 7 || dia === 6 || (dia < 2), l = dark ? 44 + R() * 8 : 76 + R() * 14; g.fillStyle = hsl(30 + R() * 12, dark ? 5 : 12, l); g.fillRect(i * c + 0.8, j * c + 0.8, c - 1.6, c - 1.6); }
};
painters.grass = (g, m, S) => { g.fillStyle = '#e2e6cf'; g.fillRect(0, 0, S, S); blotch(g, S, 40, 90, 'rgba(120,130,70,0.22)', 'rgba(255,250,200,0.25)', 8); speckle(g, S, 6000, 0.6, 2.4, ['rgba(110,130,60,0.35)', 'rgba(250,245,190,0.4)', 'rgba(80,100,50,0.3)'], 12); };
painters.paint = (g, m, S) => { g.fillStyle = '#efece4'; g.fillRect(0, 0, S, S); speckle(g, S, 1500, 0.6, 3.2, ['rgba(95,92,92,0.75)', 'rgba(120,116,112,0.6)', 'rgba(200,196,190,0.5)'], 15); };
painters.metal = (g, m, S) => { g.fillStyle = '#8b8783'; g.fillRect(0, 0, S, S); const R = rng(2); for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '255,250,240' : '30,28,28'},0.08)`; g.fillRect(R() * S, 0, 1 + R() * 3, S); } };
