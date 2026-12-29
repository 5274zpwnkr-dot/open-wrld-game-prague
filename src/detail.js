// One draw per tile, but only submit nearby buildings and props. Keep each
// object intact so the parts of a balcony, car or street lamp change together.
export function prepareDetail(g, starts, nearOnly) {
  if (!starts || starts.length < 2 || (!nearOnly && g.index.count < 3000)) return null;
  const p = g.attributes.position.array, source = g.index.array.slice(), groups = [];
  for (let j = 0; j < starts.length; ++j) {
    const start = starts[j], end = starts[j + 1] ?? source.length;
    if (start === end) continue;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = start; i < end; i++) {
      const k = source[i] * 3;
      x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]);
      z0 = Math.min(z0, p[k + 2]); z1 = Math.max(z1, p[k + 2]);
    }
    groups.push({ x0, x1, z0, z1, indices: source.subarray(start, end), close: nearOnly?.has(start), active: true });
  }
  // Vertex buffers are still released on upload. Only the index list changes.
  g.index.onUpload(() => {});
  return { groups, x: Infinity, z: Infinity, range: 0 };
}

export function updateDetail(g, state, x, z, range) {
  if ((state.x-x)**2 + (state.z-z)**2 < 9 && Math.abs(state.range-range) < 3) return;
  state.x = x; state.z = z; state.range = range;
  let changed = false;
  for (const item of state.groups) {
    const dx = Math.max(0, item.x0-x, x-item.x1), dz = Math.max(0, item.z0-z, z-item.z1);
    const limit = item.close ? Math.min(42,range*.58) : range;
    const active = dx*dx + dz*dz < (limit + (item.active ? 4 : 0))**2;
    if (item.active !== active) { changed = true; item.active = active; }
  }
  if (!changed) return;
  let count = 0;
  for (const item of state.groups) if (item.active) {
    g.index.array.set(item.indices, count);
    count += item.indices.length;
  }
  g.setDrawRange(0, count);
  if (count) {
    g.index.clearUpdateRanges();
    g.index.addUpdateRange(0, count);
    g.index.needsUpdate = true;
  }
}
