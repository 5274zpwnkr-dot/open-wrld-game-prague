// Centimetre height samples. Match the diagonal in each visible ground cell,
// including on bridge decks, so the tyres and camera follow the same grade.
export function makeTerrain({ land }) {
  const { x: X, z: Z, step, cover, heights: h } = land;
  const w = 2 * X / step, d = 2 * Z / step, n = w + 1;
  function ground(x, z) {
    const u = Math.max(0, Math.min(w, (x + X) / step)), v = Math.max(0, Math.min(d, (z + Z) / step));
    const i = Math.min(w - 1, Math.floor(u)), j = Math.min(d - 1, Math.floor(v));
    const a = u - i, b = v - j, k = j * n + i;
    return (a + b <= 1
      ? h[k] * (1 - a - b) + h[k + 1] * a + h[k + n] * b
      : h[k + n + 1] * (a + b - 1) + h[k + 1] * (1 - b) + h[k + n] * (1 - a)) / 100;
  }
  // Two sweeps approximate distance to water for reflection culling only.
  const dist = new Float32Array(w * d).fill(1e4);
  for (const dir of [1, -1]) {
    for (let k = dir === 1 ? 0 : dist.length - 1; k >= 0 && k < dist.length; k += dir) {
      if (cover[k] === '2') dist[k] = 0;
      else {
        const a = k - dir, b = k - dir * w;
        if (k % w !== (dir === 1 ? 0 : w - 1)) dist[k] = Math.min(dist[k], dist[a] + step);
        if (b >= 0 && b < dist.length) {
          dist[k] = Math.min(dist[k], dist[b] + step);
          if (k % w > 0) dist[k] = Math.min(dist[k], dist[b - 1] + step * Math.SQRT2);
          if (k % w < w - 1) dist[k] = Math.min(dist[k], dist[b + 1] + step * Math.SQRT2);
        }
      }
    }
  }
  function riverDistance(x, z) {
    if (x < -X || z < -Z || x >= X || z >= Z) return 1e4;
    return dist[Math.floor((z + Z) / step) * w + Math.floor((x + X) / step)];
  }
  return { ground, riverDistance };
}
