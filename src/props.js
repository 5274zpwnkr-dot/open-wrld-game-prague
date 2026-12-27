// Things that line the streets. Phase 1: plain railings, hedges and walls.
import { T } from './layers.js';
import { surf } from './roads.js';
export function* buildFrontage(W) {
  for (const bl of W.blocks) for (let i = 0; i < bl.pts.length; i++) {
    const a = bl.pts[i], c = bl.pts[(i + 1) % bl.pts.length], code = bl.seg[i].code; if (code === 'b' || code === 's' || code === 'B') continue;
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(L / 12)), nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L;
    for (let k = 0; k < n; k++) { const p = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n], q = [a[0] + (c[0] - a[0]) * (k + 1) / n, a[1] + (c[1] - a[1]) * (k + 1) / n], y0 = surf(p[0] - nx, p[1] - nz), y1 = surf(q[0] - nx, q[1] - nz), b = W.shell(p[0], p[1]); fence(b, p, q, nx, nz, y0, y1, code); }
  } yield 1;
}
function fence(b, p, q, nx, nz, y0, y1, code) {
  const h = code === 't' ? 1.3 : code === 'g' ? 0.9 : 1.05, w = code === 't' ? 1 : 0.35, d = code === 'q' ? -7.5 : -0.8;
  b.mat(T.plain, code === 't' ? 0x7f9a58 : 0xc8c0b4, 0.7, 1); const P = [p[0] + nx * w, p[1] + nz * w], Q = [q[0] + nx * w, q[1] + nz * w];
  b.quad(q[0], y1 - 0.2, q[1], p[0], y0 - 0.2, p[1], p[0], y0 + h, p[1], q[0], y1 + h, q[1]); b.quad(P[0], y0 + d, P[1], Q[0], y1 + d, Q[1], Q[0], y1 + h, Q[1], P[0], y0 + h, P[1]); b.quad(q[0], y1 + h, q[1], p[0], y0 + h, p[1], P[0], y0 + h, P[1], Q[0], y1 + h, Q[1]);
}
export function* buildProps(W) { yield 1; }
