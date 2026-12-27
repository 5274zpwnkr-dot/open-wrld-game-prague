// The sights of Prague, where they stand and how they look. Phase 1: rough shapes in the right places.
import { T } from './layers.js';
import { terrain } from './roads.js';
const PI = Math.PI;
// id: [x, z, heading, Czech name for the map]
export const SITES = {
  vitus: [-600, -318, 0.12, 'Katedrála sv. Víta'], castle: [-590, -292, 0.12, 'Pražský hrad'], nicholas: [-452, -130, 0.1, 'Sv. Mikuláš'], petrin: [-738, 126, 0, 'Petřínská rozhledna'],
  theatre: [-34, 324, -0.32, 'Národní divadlo'], dancing: [10, 668, 0, 'Tančící dům'], tyn: [336, -119, 0.05, 'Týnský chrám'], hall: [184, -106, -0.12, 'Orloj'],
  powder: [456, -83, 0, 'Prašná brána'], museum: [627, 479, 0, 'Národní muzeum'], horse: [572, 409, 0, 'Sv. Václav'], tower: [884, 172, 0, 'Žižkovská věž'],
};
// plots kept free of ordinary houses: [x, z, half x, half z, heading]
export const RESERVED = [
  [-452, -130, 26, 17, 0.1], [-34, 324, 30, 22, -0.32], [10, 670, 17, 16, 0.05], [336, -119, 26, 16, 0.05], [160, -108, 18, 15, -0.12], [627, 479, 24, 48, 0.9], [884, 172, 24, 24, 0], [456, -83, 7, 14, 0],
];
export function* buildLandmarks(W) {
  const S = (id, h, r, c = 0xb0a898) => { const [x, z, a] = SITES[id], y = terrain(x, z), b = W.shell(x, z); b.frame(x, y - 1, z, a); b.mat(T.plain, c, 0.7, 1); return b; };
  let b = S('castle'); b.box(0, 0, 0, 330, 20, 24); b.color(0xb06040).hip(0, 20, 0, 330, 24, 7);
  b = S('vitus'); b.box(-4, 0, 0, 76, 34, 26); b.color(0x606870).gable(-4, 34, 0, 76, 26, 16); for (const z of [-7, 7]) { b.color(0x807868).box(-40, 0, z, 9, 52, 9); b.color(0x505860).spire(-40, 52, z, 6, 30, 8); } b.color(0x908468).box(4, 0, 18, 13, 60, 13); b.color(0x70a088).lathe(4, 18, [[7, 60], [8, 66], [4, 74], [4, 80], [0, 96]], 10);
  b = S('nicholas'); b.box(0, 0, 0, 44, 26, 26); b.color(0x70a088).lathe(8, 0, [[10, 26], [10, 40], [9, 48], [5, 54], [2, 57], [2, 62], [0, 66]], 14); b.color(0xe0d4b0).box(20, 0, 14, 9, 50, 9); b.color(0x70a088).spire(20, 50, 14, 7, 14);
  b = S('petrin'); b.color(0x907868).lathe(0, 0, [[9, 0], [4, 24], [3, 48], [4.5, 49], [4.5, 53], [1, 57], [0, 64]], 8, true);
  b = S('theatre'); b.color(0xd8c8a4).box(0, 0, 0, 52, 22, 36); b.color(0x58708c).lathe(0, 0, [[20, 22], [18, 30], [8, 36], [0, 37]], 4, true, PI / 4, PI / 4 + PI * 2);
  b = S('dancing'); b.color(0xd0ccc4).box(6, 0, 8, 14, 26, 24); b.lathe(-6, -4, [[6, 0], [6, 28], [5, 32], [0, 34]], 14); b.color(0x88a8b8).lathe(6, -10, [[6, 0], [3.4, 12], [5, 28]], 12);
  b = S('tyn'); b.color(0x9a9080).box(4, 0, 0, 40, 26, 22); b.color(0x806050).gable(4, 26, 0, 40, 22, 12); for (const z of [-9, 9]) { b.color(0x8a8070).box(-18, 0, z, 9, 46, 9); b.color(0x40444c).spire(-18, 46, z, 7, 30, 8); }
  b = S('hall'); b.color(0xa89880).box(0, 0, 0, 9, 44, 9); b.color(0x505860).spire(0, 44, 0, 6.8, 18);
  b = S('powder'); for (const z of [-7, 7]) b.color(0x6c6054).box(0, 0, z, 11, 11, 4); b.box(0, 11, 0, 11, 26, 18); b.color(0x484c54).spire(0, 37, 0, 11, 20);
  b = S('museum'); b.frame(627, 20, 479, Math.atan2(0.62, -0.785)); b.color(0xc0b498).box(0, 0, 0, 92, 24, 34); b.color(0x607068).lathe(0, 0, [[11, 24], [11, 34], [9, 42], [4, 47], [0, 50]], 8, true);
  b = S('horse'); b.color(0x605850).box(0, 0, 0, 3, 5, 5); b.box(0, 5, 0, 1.4, 4, 4); W.obs.circle(SITES.horse[0], SITES.horse[1], 3.4);
  b = S('tower'); for (const [x, z] of [[0, -5], [-5, 4], [5, 4]]) b.color(0xc8ccd0).lathe(x, z, [[3, 0], [3, 100], [2, 104], [0.6, 105], [0.3, 134]], 10); b.box(0, 60, 0, 18, 8, 14); b.box(0, 82, 0, 18, 8, 14);
  W.obs.box(SITES.hall[0], SITES.hall[1], 5, 5, SITES.hall[2]); for (const z of [-7, 7]) W.obs.box(SITES.powder[0], SITES.powder[1] + z, 5.5, 2, 0);
  yield 1;
}
