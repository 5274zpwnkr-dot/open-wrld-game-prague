// Fixed camera positions for ?view=NAME. [camera x, y, z, target x, y, z, field of view]
import { city, terrain } from './roads.js';

function view(x,z,h,u,v,rise,fov) {
  return [x,terrain(x,z)+h,z,u,terrain(u,v)+rise,v,fov];
}
export const VIEWS = city ? {
  bridge: view(82,-390.6,2.4,-221,-454,16,58),
  castle: [178,15,-503,-649,108,-854,31],
  square: view(753,-510,2.5,909,-524,27,57),
  clock: view(799,-425,2.5,764,-449,20,71),
  powder: view(1330,-461,2.5,1271,-472,20,61),
  dancing: view(246,802,2.7,298,844,13,51),
  theatre: view(201,182,3.7,254,233,17,59),
  wenceslas: view(1308,264,2.5,1498,455,21,49),
  malastrana: view(-452,-521,2.6,-485,-550,26,78),
  embankment: view(251,-138,3,173,-380,15,53),
  river: [88,5,-205,-605,86,-822,42],
  josefov: view(665,-732,2,608,-851,11,57),
  charles: view(722,1003,2,738,898,10,57),
  hradcany: view(-941,-713,2.6,-675,-874,40,58),
} : {
  bridge: [-108, 11.6, -33.5, -260, 22, -60, 62],
  castle: [-792, 82, -148, -420, 45, -188, 60],
  square: [200, 9.2, -57, 226, 19, -115, 65],
  dancing: [-44, 9, 632, 12, 17, 668, 56],
  theatre: [-90, 10.6, 341, -30, 18.5, 317, 58],
  wenceslas: [542, 21.8, 372, 612, 36, 460, 58],
  malastrana: [-318, 11, -54, -452, 36, -128, 60],
  embankment: [-93, 8.6, 130, -196, 26, -150, 54],
  river: [-150, 4.5, 120, -540, 58, -224, 36],
  ring: [1121.5, 16.4, -196, 1098, 25, -100, 62],
  tunnel: [-380, 12, -1136, 0, 11, -1133, 62],
};
