// Names of the painted surface textures and how many metres one repeat covers.
const L = [
  ['plain', 4], ['asphalt', 9], ['cobble', 3.2], ['mosaic', 3], ['grass', 9], ['sand', 4], ['tiles', 3], ['slate', 3], ['copper', 4], ['gold', 2],
  ['plaster', 7], ['dark', 4], ['quay', 6], ['rustic', 4], ['leaf', 1], ['gothic', 6], ['metal', 2], ['setts', 2.4],
  ['f0', 6.4], ['f1', 6.4], ['f2', 6.4], ['f3', 6.4], ['f4', 6.4], ['f5', 6.4], ['f6', 6.4], ['f7', 6.4], ['f8', 6.4], ['f9', 6.4], ['f10', 6.4], ['f11', 6.4],
  ['shopA', 8.4], ['shopB', 8.4], ['arcade', 8.4], ['castle', 8], ['glass', 3], ['signs', 1], ['tunnel', 6], ['clock', 1], ['paint', 4], ['brick', 3], ['fir', 1], ['rail', 2.25], ['plaques', 1], ['details', 1], ['chevron', 3], ['wayfinding', 1], ['motor', 1],
];
export const LAYERS = L.map(l => l[0]);
export const SIZE = L.map(l => l[1]);
export const T = Object.fromEntries(L.map((l, i) => [l[0], i]));
