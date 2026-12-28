// Draws the road network to an SVG so the layout can be checked by eye.
import * as R from '../src/roads.js'; import fs from 'fs';
const half = R.WORLD_HALF + 80, s = 0.55, W = 2 * half * s, T = v => ((v + half) * s).toFixed(1); let o = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}"><rect width="100%" height="100%" fill="#dfe6cf"/>`;
o += '<g>'; for (let x = -half; x < half; x += 20) for (let z = -half; z < half; z += 20) { const h = R.terrain(x + 10, z + 10); const c = h < 0 ? '#7fb2d8' : `hsl(${95 - h * 0.7},35%,${88 - h * 0.6}%)`; o += `<rect x="${T(x)}" y="${T(z)}" width="11.2" height="11.2" fill="${c}"/>`; } o += '</g>';
if (R.city) for (const [layer,fill] of [[R.city.parks,'#bddaaa'],[R.city.water,'#7fb2d8']]) {
  for (const polygon of layer) {
    const d = polygon.map(ring => 'M'+ring.map(([x,z])=>T(x)+','+T(z)).join('L')+'Z').join(' ');
    o += `<path d="${d}" fill="${fill}" fill-rule="evenodd"/>`;
  }
}
for (const e of R.edges) { const p = Array.from(e.x, (x, i) => `${T(x)},${T(e.z[i])}`).join(' '); o += `<polyline points="${p}" fill="none" stroke="#999" stroke-width="${2 * e.H * s}"/><polyline points="${p}" fill="none" stroke="${e.bridge ? '#c96' : e.k === 'cobble' ? '#fc8' : '#fff'}" stroke-width="${e.w * s}"/>`; }
for (const p of R.PLAZAS) o += `<polygon points="${p.poly.map(q => T(q[0]) + ',' + T(q[1])).join(' ')}" fill="#f99" opacity=".5"/>`;
if (!R.city) for (const n of R.nodes) o += `<text x="${T(n.x)}" y="${T(n.z)}" font-size="11" fill="#a00">${n.id}</text>`;
fs.writeFileSync(process.argv[2], o + '</svg>');
let len = 0; for (const e of R.edges) { len += e.len; let mg = 0, minR = 1e9; for (let i = 1; i < e.n; i++) mg = Math.max(mg, Math.abs(e.y[i] - e.y[i - 1]) / e.step); for (let i = 1; i < e.n - 1; i++) { const a = Math.acos(Math.min(1, e.tx[i - 1] * e.tx[i + 1] + e.tz[i - 1] * e.tz[i + 1])); minR = Math.min(minR, 2 * e.step / Math.max(1e-4, a)); } if (mg > 0.1 || minR < 22) console.log(e.name, R.nodes[e.a].id, R.nodes[e.b].id, 'len', e.len | 0, 'grade', mg.toFixed(3), 'minR', minR.toFixed(1)); }
console.log('edges', R.edges.length, 'nodes', R.nodes.length, 'total m', len | 0, 'ring', R.RING_LEN | 0); for (const n of R.nodes) if (n.ends.length < 2) console.log('DEAD END', n.id);
