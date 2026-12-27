// City houses. Phase 1: simple grey blocks on the final plots.
import { T } from './layers.js';
export function* buildHouses(W, lots) {
  let i = 0; for (const l of lots) {
    const [A, B, C, D] = l.p, b = W.shell((A[0] + C[0]) / 2, (A[1] + C[1]) / 2), h = l.code === 's' ? 7 + l.r * 6 : 13 + l.r * 8, y0 = Math.min(l.yA, l.yB) - 2, y1 = l.y + h, g = 175 + (l.r2 * 40 | 0);
    b.mat(T.plain, g << 16 | g << 8 | g, 0.6, 1); b.wall(B[0], B[1], A[0], A[1], y0, y1); b.wall(C[0], C[1], B[0], B[1], y0, y1); b.wall(D[0], D[1], C[0], C[1], y0, y1); b.wall(A[0], A[1], D[0], D[1], y0, y1); b.cap2([A, B, C, D].reverse(), y1);
    if (++i % 200 === 0) yield i / lots.length;
  }
}
