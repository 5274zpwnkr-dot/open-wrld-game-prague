// Light, haze and sky shared by every material, so the whole city sits in the same summer light.
import * as THREE from 'three';
import { T } from './layers.js';

const AZ = 247 * Math.PI / 180, EL = 61 * Math.PI / 180;
export const SUN = new THREE.Vector3(Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL));
export const SUN_TAN = Math.tan(EL), SUN_H = [Math.sin(AZ), -Math.cos(AZ)];
export const FIELD_SIZE = 2640;

export const U = {
  uSun: { value: SUN }, uField: { value: null }, uBlur: { value: null }, uLayers: { value: null }, uTime: { value: 0 }, uTunnel: { value: 0 },
  uCam: { value: new THREE.Vector3() },
};

export const COMMON = /* glsl */`
uniform vec3 uSun; uniform sampler2D uField; uniform sampler2D uBlur; uniform float uTime; uniform float uTunnel; uniform vec3 uCam;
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
vec3 haze( vec3 col, vec3 wp ) {
  vec3 v = wp - uCam; float dist = length( v ); vec3 d = v / max( dist, 0.01 );
  float low = exp( - max( 0.0, 0.5 * ( wp.y + uCam.y ) - 10.0 ) * 0.011 );
  float f = 1.0 - exp( - pow( dist * 0.00062, 1.25 ) * mix( 0.45, 1.0, low ) );
  float sd = max( dot( d, uSun ), 0.0 );
  vec3 hz = skyBase( normalize( vec3( d.x, max( d.y, 0.015 ) + 0.05, d.z ) ) ) * 0.86;
  f *= mix( 0.82, 1.0, sd ) * ( 1.0 - uTunnel );
  return mix( col, hz, clamp( f, 0.0, 0.97 ) );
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
  float f = fieldAO( wp, n ) * ao; return a * f * 2.35 * ( vec3( 1.0 ) + ( 1.0 - f ) * vec3( 0.10, 0.0, - 0.06 ) );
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
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.userData.tweak = sh => {
    // alpha of the painted textures: 1 = takes the building colour, 0.5 = keeps its own colour, 0 = window glass
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
      vec4 tx = texture( uLayers, vec3( vT, vL.x ) ); vec3 tint = vC.rgb * vC.rgb;
      diffuseColor.rgb = tx.rgb * mix( vec3( 1.0 ), tint, clamp( tx.a * 2.0 - 1.0, 0.0, 1.0 ) ); float glassy = clamp( 1.0 - tx.a * 2.0, 0.0, 1.0 );`);
  };
  return patch(m, {
    key: 'world', ao: 'vC.a', bias: 'vL.z * 6.0', vert: LV, vertMain: LVM, frag: LF,
    post: `if ( glassy > 0.02 ) {
        vec3 vd = normalize( vWP - uCam ), rf = reflect( vd, normalize( wN + vec3( 0.02 * sin( vWP.x * 3.1 + vWP.y * 2.0 ), 0.02, 0.02 * sin( vWP.z * 2.7 ) ) ) );
        float fr = 0.052 + 0.51 * pow( 1.0 - max( dot( - vd, wN ), 0.0 ), 4.0 ), vis = fieldSun( vWP, wN, 0.0 );
        vec3 rc = skyBase( vec3( rf.x, abs( rf.y ), rf.z ) ) * mix( 0.35, 1.0, clamp( rf.y * 5.0 + 0.45, 0.0, 1.0 ) );
        rc += vec3( 9.0, 8.0, 6.5 ) * pow( max( dot( rf, uSun ), 0.0 ), 90.0 ) * vis; rc += vec3( 0.9, 0.87, 0.79 ) * pow( max( dot( rf, uSun ), 0.0 ), 6.0 ) * vis;
        outgoingLight = mix( outgoingLight, rc, fr * glassy ) ; outgoingLight += rc * 0.052 * glassy; }
      outgoingLight += diffuseColor.rgb * vL.y * vec3( 3.4, 2.5, 1.5 );`,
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

// Filmic curve with a slightly warm, saturated postcard grade
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure; float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = max( vec3( 0.0 ), mix( vec3( l ), color, 1.13 ) );
  vec3 x = color * 0.82; x = ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 );
  x = clamp( x, 0.0, 1.0 ); float hi = max( x.r, max( x.g, x.b ) ); x = mix( x, vec3( hi ), 0.26 * smoothstep( 0.70, 1.0, hi ) ); // very bright colours fade towards white, as on film
  return mix( x, x * x * ( 3.0 - 2.0 * x ), 0.12 ) * vec3( 1.015, 1.0, 0.975 );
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
      vec2 ruv = vR.xy / vR.w; float k = clamp( 40.0 / dist, 0.12, 1.0 ); vec2 off = vec2( w.x * 0.055, w.y * 0.11 ) * mix( 0.45, 1.0, k );
      vec3 r = texture2D( tR, clamp( ruv + off, 0.002, 0.998 ) ).rgb * 0.62 + texture2D( tR, clamp( ruv + off * 1.9 + vec2( 0.0, 0.012 ), 0.002, 0.998 ) ).rgb * 0.38;
      float sun = fieldSun( vWP, vec3( 0.0 ), 0.0 );
      vec3 deep = mix( vec3( 0.020, 0.050, 0.055 ), vec3( 0.032, 0.114, 0.125 ), sun ) * 1.5;
      vec3 col = mix( deep, r, fr ); vec3 rf = reflect( v, normalize( vec3( w.x * 0.42, 1.0, w.y * 0.42 ) ) ); float gl = pow( max( dot( rf, uSun ), 0.0 ), 220.0 );
      col += vec3( 12.0, 11.2, 9.6 ) * gl * sun;
      gl_FragColor = vec4( haze( col, vWP ), 1.0 );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
}
