// Light, haze and sky shared by every material, so the whole city sits in the same summer light.
import * as THREE from 'three';
import { T } from './layers.js';

const AZ = 247 * Math.PI / 180, EL = 61 * Math.PI / 180;
export const SUN = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL));
export const SUN_TAN = Math.tan(EL), SUN_H = [Math.sin(AZ), -Math.cos(AZ)];
export const FIELD_SIZE = 2640;

export const U = {
  uSun: { value: SUN }, uField: { value: null }, uBlur: { value: null }, uLayers: { value: null }, uTime: { value: 0 }, uTunnel: { value: 0 },
  uSurfaces: { value: null }, uMist: { value: null },
  uCam: { value: new THREE.Vector3() },
};

export const COMMON = /* glsl */`
uniform sampler2D uMist; uniform vec3 uSun; uniform sampler2D uField; uniform sampler2D uBlur; uniform float uTime; uniform float uTunnel; uniform vec3 uCam;
// Colour of the clear midday sky in a direction. Also used for haze, window glass and water.
vec3 skyBase( vec3 d ) {
  float h = max( d.y, 0.0 ), s = max( dot( d, uSun ), 0.0 );
  vec2 hd = normalize( d.xz + 1e-5 ), hs = normalize( uSun.xz ); float az = dot( hd, hs ) * 0.5 + 0.5; az *= az;
  vec3 zen = vec3( 0.045, 0.20, 0.59 ), mid = mix( vec3( 0.145, 0.41, 0.88 ), vec3( 0.29, 0.56, 0.98 ), az );
  vec3 hor = mix( vec3( 0.63, 0.81, 1.06 ), vec3( 1.02, 1.06, 1.16 ), az );
  vec3 c = mix( hor, mid, smoothstep( 0.0, 0.30, h ) ); c = mix( c, zen, smoothstep( 0.16, 0.85, h ) );
  float s2 = s * s, s8 = s2 * s2; s8 *= s8;
  c += vec3( 1.0, 0.92, 0.75 ) * ( 0.30 * s8 + 0.55 * pow( s, 48.0 ) );
  return c;
}
// Integrate sunlight and extinction along the viewing ray. Four strata
// sample the 3D density field and the baked shadow heights. The nearest
// strata are shorter so sunlight changes across alleys remain visible.
vec3 haze( vec3 col, vec3 wp ) {
  vec3 ray = wp - uCam;
  float dist = length(ray);
  if (dist < 5.0 || uTunnel > .998) return col;
  vec3 dir = ray / dist;
  float lengthInAir = min(dist, 2600.);
  float depth = 0., light = 0.;
  for(int i=0; i<4; i++) {
    float a = float(i)*.25, b = a+.25;
    float segment = b*b-a*a;
    vec3 pos = uCam + dir * (lengthInAir * .5 * (a*a+b*b));
    float whorl = textureLod(uMist, (pos.xz+pos.y*vec2(.31,-.23))*.0014 +
                            vec2(-.0009,.00032)*uTime, 2.).r;
    float height = max(0., pos.y-2.);
    float density = .00024 + exp(-height*.034)*(.00017+.00036*whorl);
    float shadow = textureLod(uField,pos.xz/${FIELD_SIZE.toFixed(1)}+.5,0.).r;
    float sun = smoothstep(-3.,3.,pos.y-shadow);
    float tau = density*segment;
    depth += tau;
    light += tau*sun;
  }
  float lit = light/max(.00001,depth);
  float forward = max(0.,dot(dir,uSun));
  float opacity = 1.-exp(-depth*max(0.,lengthInAir-5.));
  vec3 scatter = mix(vec3(.32,.44,.60),vec3(.54,.68,.85),lit);
  scatter += vec3(1.,.865,.62)*lit*(.24*forward*forward+1.35*pow(forward,12.));
  return mix(col,scatter,opacity*(1.-uTunnel));
}
// Sun visibility from the baked city-wide shadow map (hills and buildings).
float fieldSun( vec3 wp, vec3 n, float bias ) {
  vec2 p = wp.xz + n.xz * 1.7; float s = texture2D( uField, p / ${FIELD_SIZE.toFixed(1)} + 0.5 ).r;
  return smoothstep( - 0.55, 0.65, wp.y + 0.35 + bias - s );
}
float fieldAO( vec3 wp, vec3 n ) {
  float b = texture2D( uBlur, ( wp.xz + n.xz * 5.0 ) / ${FIELD_SIZE.toFixed(1)} + 0.5 ).r;
  return 1.0 - 0.50 * smoothstep( 1.0, 19.0, b - wp.y );
}
vec3 ambientLight( vec3 n, vec3 wp, float ao ) {
  float up = n.y * 0.5 + 0.5, w = max( dot( n.xz, normalize( uSun.xz ) ), 0.0 );
  vec3 sky = vec3( 0.62, 0.76, 0.99 ), gr = vec3( 0.45, 0.41, 0.37 ), warm = vec3( 0.35, 0.32, 0.28 );
  vec3 a = mix( gr, sky, up ) + warm * w * 0.55 + vec3( 0.16, 0.10, 0.09 ) * ( 1.0 - w );
  // the tunnel has its own warm lamps
  float tun = step( abs( wp.x ), 455.0 ) * step( abs( wp.z + 1130.0 ), 15.0 ) * step( wp.y, 23.0 ); if ( tun > 0.5 ) { float k = 0.72 + 0.28 * cos( ( wp.x + 450.0 ) * 0.5236 ); return vec3( 2.5, 1.85, 1.2 ) * ao * ( 0.62 + 0.38 * n.y * n.y ) * mix( 1.0, k, 0.55 ) + vec3( 2.2, 1.7, 1.2 ) * exp( - ( 456.0 - abs( wp.x ) ) * 0.05 ); }
  // Warm pools under the tunnel strips and cool white fluorescent garage bays.
  if ( wp.z < -558.0 && wp.z > -776.0 && abs(wp.x-500.0) < 7.3 && wp.y < 15.0 - (wp.z+558.0)*0.096 )
    return vec3(2.4,1.95,1.4) * ao * (0.87-0.18*cos((wp.z+558.0)*0.57644));
  if ( abs(wp.x) < 25.1 && abs(wp.z+832.0) < 52.1 && wp.y < 47.5 )
    return vec3(1.7,1.95,2.1) * ao * (0.87-0.18*cos((wp.z+832.0)*0.5236));
  float f = fieldAO( wp, n ) * ao; return a * f * 2.05 * ( vec3( 1.0 ) + ( 1.0 - f ) * vec3( 0.10, 0.0, - 0.06 ) );
}
`;

const V_PARS = 'varying vec3 vWP;\n', V_MAIN = `
vec4 wpos4 = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  wpos4 = instanceMatrix * wpos4;
#endif
vWP = ( modelMatrix * wpos4 ).xyz;
`;
function lightsChunk(ao, bias) {
  return THREE.ShaderChunk.lights_fragment_begin
    .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= fieldSun( vWP, wN, ${bias} );`)
    .replace('vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', `vec3 irradiance = ambientLight( wN, vWP, ${ao} );`);
}
/** Give any built-in Three.js material the shared light, haze and shadows. */
export function patch(mat, { ao = '1.0', bias = '0.0', vert = '', vertMain = '', frag = '', pre = '', post = '', key = '' } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + V_PARS + vert).replace('#include <project_vertex>', vertMain + '\n#include <project_vertex>' + V_MAIN);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + V_PARS + COMMON + frag)
      .replace('#include <lights_fragment_begin>', 'vec3 wN = inverseTransformDirection( normal, viewMatrix );\n' + pre + lightsChunk(ao, bias))
      .replace('#include <opaque_fragment>', post + '\noutgoingLight = haze( outgoingLight, vWP );\n#include <opaque_fragment>');
    if (mat.userData.tweak) mat.userData.tweak(sh);
  };
  mat.customProgramCacheKey = () => 'prague' + key; return mat;
}

const LV = `attribute vec4 aC; attribute vec4 aL; varying vec4 vC; varying vec2 vT; flat varying vec3 vL; uniform float uTime;`;
const LVM = `vC = aC; vT = uv; vL = vec3( aL.x, aL.z / 255.0, aL.w / 255.0 );
if ( aL.y > 0.0 ) { float w = aL.y / 255.0; float ph = position.x * 0.13 + position.z * 0.17; transformed.x += w * 0.16 * sin( uTime * 1.3 + ph ); transformed.z += w * 0.12 * sin( uTime * 1.7 + ph * 1.7 ); transformed.y += w * 0.05 * sin( uTime * 3.1 + ph * 9.0 ); }`;
const LF = `
#define RAIL ${T.rail}
uniform highp sampler2DArray uLayers; varying vec4 vC; varying vec2 vT; flat varying vec3 vL;`;

export function worldMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff });
  m.userData.tweak = sh => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = surface.b;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = surface.a;')
      .replace('#include <normal_fragment_maps>', `
        // Cotangent basis from the UV gradients. Constant UVs stay flat.
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
        vec2 du = dFdx(vT), dv = dFdy(vT);
        vec3 p = cross(py,normal), q = cross(normal,px);
        vec3 tangent = p*du.x + q*dv.x, bitangent = p*du.y + q*dv.y;
        float k = inversesqrt(max(1.e-16,max(dot(tangent,tangent),dot(bitangent,bitangent))));
        vec2 xy = surface.rg*2.0-1.0;
        normal = normalize(normal*sqrt(max(.05,1.-dot(xy,xy))) + k*(tangent*xy.x+bitangent*xy.y));
      `);
    // alpha of the painted textures: 1 = takes the building colour, 0.5 = keeps its own colour, 0 = window glass
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec4 surface = texture(uSurfaces,vec3(vT,vL.x));
      vec4 tx = texture( uLayers, vec3( vT, vL.x ) ); vec3 tint = vC.rgb * vC.rgb;
      diffuseColor.rgb = tx.rgb * mix( vec3( 1.0 ), tint, clamp( tx.a * 2.0 - 1.0, 0.0, 1.0 ) ); float glassy = clamp( 1.0 - tx.a * 2.0, 0.0, 1.0 );`);
  };
  return patch(m, {
    key: 'world', ao: 'vC.a', bias: 'vL.z * 6.0', vert: LV, vertMain: LVM, frag: LF+' uniform highp sampler2DArray uSurfaces;',
    post: `if (metalnessFactor > .01) {
        vec3 refl = reflect(normalize(vWP-uCam),wN);
        vec3 env = mix(vec3(.25,.195,.16),skyBase(refl),smoothstep(-.25,.36,refl.y));
        outgoingLight += diffuseColor.rgb*metalnessFactor*env*vC.a*(1.-.55*roughnessFactor);
      }
      if ( glassy > 0.02 ) {
        vec3 vd = normalize( vWP - uCam ), rf = reflect( vd, normalize( wN + vec3( 0.02 * sin( vWP.x * 3.1 + vWP.y * 2.0 ), 0.02, 0.02 * sin( vWP.z * 2.7 ) ) ) );
        float fr = 0.052 + 0.51 * pow( 1.0 - max( dot( - vd, wN ), 0.0 ), 4.0 ), vis = fieldSun( vWP, wN, 0.0 );
        vec3 rc = skyBase( vec3( rf.x, abs( rf.y ), rf.z ) ) * mix( 0.35, 1.0, clamp( rf.y * 5.0 + 0.45, 0.0, 1.0 ) );
        rc += vec3( 9.0, 8.0, 6.5 ) * pow( max( dot( rf, uSun ), 0.0 ), 90.0 ) * vis; rc += vec3( 0.9, 0.87, 0.79 ) * pow( max( dot( rf, uSun ), 0.0 ), 6.0 ) * vis;
        outgoingLight = mix( outgoingLight, rc, fr * glassy ) ; outgoingLight += rc * 0.052 * glassy; }
      outgoingLight += diffuseColor.rgb * vL.y * vec3( 6.9, 5.2, 3.3 );`,
  });
}
export function foliageMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, alphaTest: 0.5 });
  m.userData.tweak = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `vec4 tx = texture( uLayers, vec3( vT, vL.x ) ); diffuseColor.rgb = tx.rgb * vC.rgb * vC.rgb * vec3( 0.80, 0.90, 1.05 ); diffuseColor.a = clamp( ( tx.a - 0.5 ) * 2.2 + 0.5, 0.0, 1.0 );`)
      // leaves are lit by their rounded normals from both sides
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
  };
  return patch(m, {
    key: 'leaf', ao: 'vC.a', bias: '0.45', vert: LV, vertMain: LVM, frag: LF,
    post: `{ vec3 vd = normalize( vWP - uCam ); float back = pow( max( dot( vd, uSun ), 0.0 ), 3.0 ); outgoingLight += diffuseColor.rgb * vec3( 0.95, 0.72, 0.28 ) * back * vC.a * fieldSun( vWP, vec3( 0.0 ), 2.0 ) * ( vL.x > float( RAIL ) - 0.5 && vL.x < float( RAIL ) + 0.5 ? 0.0 : 0.45 ); }`,
  });
}
export function leafDepthMaterial() {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aL; varying vec2 vT; flat varying float vLy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = uv; vLy = aL.x;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uLayers; varying vec2 vT; flat varying float vLy;').replace('#include <map_fragment>', 'if ( texture( uLayers, vec3( vT, vLy ) ).a < 0.5 ) discard;'); };
  m.customProgramCacheKey = () => 'leafdepth'; return m;
}

// Shared display transform. The scene and its reflections stay linear
// until the last pass. The direct low-power path uses the same grade.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = max(color,vec3(0.))*toneMappingExposure;
  float y = dot(c, vec3(.2126,.7152,.0722));
  // Cool open shade, sunlit honey stone and separation in the red roofs.
  c *= mix(vec3(.94,1.005,1.095),vec3(1.058,1.007,.945),smoothstep(.055,.62,y));
  c = max(vec3(0.),mix(vec3(y),c,1.115));
  vec3 x = c*.72;
  x = clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
  float peak = max(x.r,max(x.g,x.b));
  x = mix(x,vec3(peak),.22*smoothstep(.72,1.,peak));
  return mix(x,x*x*(3.-2.*x),.145) + vec3(.003,.004,.006)*(1.-peak);
}`);

export function skyMaterial(clouds) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, tClouds: { value: clouds } }, side: THREE.BackSide, depthWrite: false, depthTest: true,
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1.0 ); gl_Position = p.xyww; }',
    fragmentShader: `#include <common>\n varying vec3 vD; uniform sampler2D tClouds; ${COMMON}
    void main() {
      vec3 d = normalize( vD ), c = skyBase( vec3( d.x, max( d.y, 0.0 ), d.z ) ); float s = max( dot( d, uSun ), 0.0 );
      if ( d.y > 0.0 ) {
        vec2 q = vec2( atan( d.z, d.x ) / 6.2831853 + 0.5, sqrt( clamp( d.y, 0.0, 1.0 ) ) ); vec2 dx = dFdx( q ), dy = dFdy( q ); if ( abs( dx.x ) > 0.5 ) dx.x = 0.0; if ( abs( dy.x ) > 0.5 ) dy.x = 0.0;
        vec4 cl = textureGrad( tClouds, q, dx, dy ); float a = cl.r * smoothstep( 0.0, 0.10, d.y );
        vec3 lit = mix( vec3( 1.54, 1.61, 1.78 ), vec3( 2.1, 2.08, 2.02 ), pow( s, 3.0 ) ), sh = mix( vec3( 0.52, 0.64, 0.83 ), vec3( 0.86, 0.89, 0.94 ), s * s );
        c = mix( c, mix( sh, lit, cl.g ), a * 0.88 ); }
      c += vec3( 30.0, 21.0, 11.0 ) * smoothstep( 0.99965, 0.99982, s );
      c += vec3( 1.6, 0.95, 0.42 ) * pow( s, 420.0 );
      gl_FragColor = vec4( c, 1.0 ); gl_FragColor.rgb += ( fract( sin( dot( gl_FragCoord.xy, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) / 200.0;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}

export function waterMaterial(noise, refl, mat) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, tN: { value: noise }, tR: { value: refl }, uRM: { value: mat } }, transparent: false,
    vertexShader: 'varying vec3 vWP; varying vec4 vR; uniform mat4 uRM; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vWP = w.xyz; vR = uRM * w; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `#include <common>\n varying vec3 vWP; varying vec4 vR; uniform sampler2D tN; uniform sampler2D tR; ${COMMON}
    void main() {
      vec3 v = vWP - uCam; float dist = length( v ); v /= dist; float t = uTime;
      vec2 p = vWP.xz; vec2 a = texture2D( tN, p * 0.021 + vec2( 0.006, -0.011 ) * t ).rg - 0.5, b = texture2D( tN, p * 0.057 + vec2( -0.013, -0.018 ) * t ).rg - 0.5, c = texture2D( tN, p.yx * 0.19 + vec2( 0.03, 0.02 ) * t ).rg - 0.5;
      float near = exp( - dist * 0.012 ); vec2 w = a * 0.55 + b * 0.75 + c * 0.7 * near; vec3 n = normalize( vec3( w.x * 0.19, 1.0, w.y * 0.19 ) );
      float fr = 0.03 + 0.97 * pow( 1.0 - max( dot( - v, n ), 0.0 ), 4.6 ); fr = clamp( fr * 1.05 + 0.10, 0.0, 0.94 );
      vec2 ruv = vR.xy / vR.w; float k = clamp( 40.0 / dist, 0.12, 1.0 ); vec2 off = vec2( w.x * 0.034, w.y * 0.076 ) * mix( 0.45, 1.0, k );
      vec3 r = texture2D( tR, clamp( ruv + off, 0.002, 0.998 ) ).rgb * 0.62 + texture2D( tR, clamp( ruv + off * 1.9 + vec2( 0.0, 0.005 ), 0.002, 0.998 ) ).rgb * 0.38;
      // At the edge of the mirror frustum, blend to sky instead of
      // stretching a single row of buildings across the waves.
      vec2 edge = min(ruv,1.-ruv);
      float valid = smoothstep(-.05,-.005,min(edge.x,edge.y))*step(.001,vR.w);
      r = mix(skyBase(reflect(v,n))*.80,r,valid);
      float sun = fieldSun( vWP, vec3( 0.0 ), 0.0 );
      vec3 deep = mix( vec3( 0.020, 0.050, 0.055 ), vec3( 0.018, 0.088, 0.103 ), sun ) * 1.5;
      vec3 col = mix( deep, r, fr ); vec3 rf = reflect( v, normalize( vec3( w.x * 0.42, 1.0, w.y * 0.42 ) ) ); float gl = pow( max( dot( rf, uSun ), 0.0 ), 220.0 );
      col += vec3( 12.0, 11.2, 9.6 ) * gl * sun;
      gl_FragColor = vec4( haze( col, vWP ), 1.0 );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
