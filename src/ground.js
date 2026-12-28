// Sample the actual triangles used by World. Coarse cells span two grid steps.
// The small blend at the pavement edge bridges the skirt underneath the road.
export function terrainHeight(world, x, z) {
  const { H, Hc, Hn, coarse } = world;
  const u = x / Hc + Hn / 2, v = z / Hc + Hn / 2;
  let i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= Hn || j >= Hn) return -5;
  const span = coarse[(j & ~1) * Hn + (i & ~1)] ? 2 : 1;
  if (span === 2) { i &= ~1; j &= ~1; }
  const k = j * (Hn + 1) + i, row = span * (Hn + 1);
  const a = H[k], b = H[k + span], c = H[k + span + row], d = H[k + row];
  const s = (u - i) / span, t = (v - j) / span;
  if (Math.abs(a - c) < Math.abs(b - d))
    return s > t ? a + s * (b - a) + t * (c - b) : a + t * (d - a) + s * (c - d);
  return s + t < 1 ? a + s * (b - a) + t * (d - a) : c + (1 - s) * (d - c) + (1 - t) * (b - c);
}

// Extract ground-level wall edges only from landmark shells. Ignore ceilings,
// spires, roof trim and elevated arch spans. Each quad contributes one base.
export function landmarkWalls(world, starts) {
  for (const b of world.tiles.shell.values()) {
    const p = b.P;
    for (let i = starts.get(b) || 0; i < b.m; i += 3) {
      const a = b.idx[i] * 3, c = b.idx[i+1] * 3, d = b.idx[i+2] * 3;
      const lo = Math.min(p[a+1], p[c+1], p[d+1]), hi = Math.max(p[a+1], p[c+1], p[d+1]);
      if (hi - lo < 0.6) continue;
      const top = p[a+1] === hi ? a : p[c+1] === hi ? c : d;
      const l = top === a ? c : a, r = top === d ? c : d;
      if (Math.abs(p[l+1] - p[r+1]) > 0.15) continue;
      const x = (p[l]+p[r])/2, z = (p[l+2]+p[r+2])/2;
      const ground = world.height(x,z,world.q);
      if (lo > ground + 1.4 || hi < ground + 0.45) continue;
      world.obs.wall(p[l],p[l+2],p[r],p[r+2]);
    }
  }
}
