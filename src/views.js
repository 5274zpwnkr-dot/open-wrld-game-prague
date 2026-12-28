// Fixed camera positions for ?view=NAME. [camera x, y, z, target x, y, z, field of view]
import { city, terrain } from './roads.js';

function view(x,z,h,u,v,rise,fov) {
  return [x,terrain(x,z)+h,z,u,terrain(u,v)+rise,v,fov];
}
export const VIEWS = city ? {
  rudolfinum: view(335,-663,2.4,389,-761,11,39),
  synagogue: view(597,-768,1.9,616,-787,7,64),
  loggia: view(224,177,2.6,251,198,13,72),
  museum: view(1445,365,2.2,1498,455,20,56),
  nerudova: view(-597,-620,2.1,-691,-615,5,62),
  celetna: view(941,-469,2,1145,-468,14,66),
  parizska: view(682,-683,2,612,-855,13,58),
  vitus: view(-670,-827,2.6,-680,-870,22,87),
  orloj: view(779,-418,2,766,-443,10,57),
  houses: view(598,-755,2.1,606,-771,6,66),
  towers: view(171,-371,2.3,258,-353,18,53),
  golden: view(-440,-997,1.8,-382,-1014,3.8,66),
  bridge: view(82,-390.6,2.4,-221,-454,16,58),
  castle: [178,15,-503,-649,108,-854,31],
  square: view(753,-510,2.5,909,-524,27,57),
  clock: view(790,-436,2.5,764,-449,19,80),
  powder: view(1330,-461,2.5,1271,-472,20,61),
  dancing: view(246,802,2.7,298,844,13,51),
  theatre: view(201,182,3.7,254,233,17,59),
  wenceslas: view(1308,264,2.5,1498,455,21,49),
  malastrana: view(-487,-522,2.6,-469,-554,23,88),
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
