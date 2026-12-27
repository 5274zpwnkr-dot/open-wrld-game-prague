// The river bridges. Phase 1: simple decks, piers and parapets.
import { T } from './layers.js';
import { edges, edgeAt } from './roads.js';
export function buildBridges(W) {
  const o = {}; for (const e of edges) if (e.bridge) { const n = Math.round(e.len / 13); let p = null;
    for (let i = 0; i <= n; i++) { edgeAt(e, e.len * i / n, o); const c = { x: o.x, z: o.z, y: o.y, rx: -o.tz, rz: o.tx }, b = W.shell(c.x, c.z); b.mat(T.plain, 0xd8bf98);
      if (p) for (const s of [-1, 1]) { const H = e.H, A = [p.x + p.rx * H * s, p.z + p.rz * H * s], B = [c.x + c.rx * H * s, c.z + c.rz * H * s]; const f = (a, ya, d, yd, y0, y1) => b.quad(a[0], ya + y0, a[1], d[0], yd + y0, d[1], d[0], yd + y1, d[1], a[0], ya + y1, a[1]); s > 0 ? (f(A, p.y, B, c.y, -2, 1), f(B, c.y, A, p.y, 0, 1)) : (f(B, c.y, A, p.y, -2, 1), f(A, p.y, B, c.y, 0, 1)); }
      if (i && i < n && i % 2 === 0) { b.push(c.x, 0, c.z, Math.atan2(-c.rz, -c.rx) + Math.PI / 2); b.box(0, -3, 0, 3, c.y + 1, e.H * 2, 'nsew'); b.pop(); } p = c; } }
}
