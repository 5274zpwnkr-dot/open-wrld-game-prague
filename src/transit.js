// Service paths on the compressed city map. Distances are in metres.
// Each boat turns back before the next weir or bridge. The bends have
// constant radius so even the longest launch can keep up a steady speed.
export const cruises = [
  // centre X/Z, course, straight half-length, radius, speed, phase in metres
  { x:-176, z:49,   h:0,         l:23, r:31, speed:3.1, phase:0,   paint:0xc43e31 },
  { x:-136, z:536,  h:-.22,     l:39, r:29, speed:3.7, phase:110, paint:0x245d92 },
  { x:375,  z:-433, h:Math.PI/2,l:65, r:30, speed:4.3, phase:54,  paint:0x237060 },
  { x:-85,  z:893,  h:-.08,     l:45, r:32, speed:4,   phase:81,  paint:0xac3328 },
];

export function cruisePose(route, time, out) {
  const {x,z,h,l,r,speed,phase} = route, half = 2*l + Math.PI*r;
  const d = ((time*speed + phase) % (2*half) + 2*half) % (2*half);
  const sign = d < half ? 1 : -1, u = d % half;
  const turn = Math.max(0, u-2*l)/r, c = Math.cos(h), s = Math.sin(h);
  const dx = sign*r*Math.cos(turn);
  const dz = sign*(u < 2*l ? l-u : -l-r*Math.sin(turn));
  out.x = x + c*dx - s*dz;
  out.z = z + s*dx + c*dz;
  out.c = sign*Math.cos(h-turn);
  out.s = sign*Math.sin(h-turn);
  return out;
}

export const rail = { west:-284, east:128, z:1015, y:17 };
export function trainPose(time, out) {
  // 36 s to cover the line, 7 s to unload at each terminus. A symmetric
  // train can reverse its lamps when stopped by swapping the two cabs.
  const t = (time + 18) % 86, eastbound = t < 43;
  const k = Math.min(1, (t % 43) / 36);
  const f = k*k*(3-2*k);
  out.x = rail.west + (rail.east-rail.west)*(eastbound ? f : 1-f);
  out.z = rail.z;
  out.c = eastbound ? 1 : -1;
  out.s = 0;
  return out;
}

export const BUS = { hx:1.26, hz:5.95, mass:12500 };
