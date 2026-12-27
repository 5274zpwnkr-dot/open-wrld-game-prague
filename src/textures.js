// Paints every surface texture in code, onto small canvases that are stacked into one texture array.
import * as THREE from 'three';
import { LAYERS, T } from './layers.js';
import { painters } from './paint.js';

export const TEX = 512;
export function* buildLayers(renderer, U) {
  const N = LAYERS.length, data = new Uint8Array(TEX * TEX * 4 * N);
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = TEX; return c.getContext('2d', { willReadFrequently: true }); }, g = mk(), m = mk();
  for (let i = 0; i < N; i++) {
    g.setTransform(1, 0, 0, 1, 0, 0); m.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = m.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#fff'; g.fillRect(0, 0, TEX, TEX); m.fillStyle = '#fff'; m.fillRect(0, 0, TEX, TEX);
    (painters[LAYERS[i]] || painters.plain)(g, m, TEX);
    const a = g.getImageData(0, 0, TEX, TEX).data, b = m.getImageData(0, 0, TEX, TEX).data; for (let k = 3; k < b.length; k += 4) a[k] = b[k - 3];
    // canvas rows run downwards, texture rows upwards
    for (let r = 0; r < TEX; r++) data.set(a.subarray(r * TEX * 4, (r + 1) * TEX * 4), (i * TEX + TEX - 1 - r) * TEX * 4); yield (i + 1) / N;
  }
  const t = new THREE.DataArrayTexture(data, TEX, TEX, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; U.uLayers.value = t; renderer.initTexture(t); return t;
}
/** Tileable noise: normal-like slopes for the water (rg) */
export function waterNoise() {
  const n = 256, h = new Float32Array(n * n); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 46; k++) { const kx = Math.round((R() - 0.5) * 22), kz = Math.round((R() - 0.5) * 22), l = Math.hypot(kx, kz); if (l < 1.5) continue; const a = 1 / Math.pow(l, 0.9), ph = R() * 6.28; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] += a * Math.sin((i * kx + j * kz) / n * 6.28318 + ph); }
  const d = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, gx = h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n], gz = h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]; d[k] = Math.max(0, Math.min(255, 128 + gx * 190)); d[k + 1] = Math.max(0, Math.min(255, 128 + gz * 190)); d[k + 2] = 128; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** Evening clouds, baked once. r = cover, g = how much sun they catch */
export function* cloudTexture() {
  const w = 1024, h = 256, d = new Uint8Array(w * h * 4), P = 64, tab = new Float32Array(P * P); let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < tab.length; i++) tab[i] = R();
  const ns = (x, y, px) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), g = (a, b) => tab[(((b % P) + P) % P) * P + (((a % px) + px) % px)]; return (g(X, Y) * (1 - u) + g(X + 1, Y) * u) * (1 - v) + (g(X, Y + 1) * (1 - u) + g(X + 1, Y + 1) * u) * v; };
  const fbm = (x, y) => { let a = 0, k = 0.5, f = 1; for (let o = 0; o < 6; o++) { a += k * ns(x * f + o * 0, y * f + o * 13.1, 8 * f > P ? P : 8 * f); k *= 0.52; f *= 2; } return a; };
  for (let j = 0; j < h; j++) {
    const el = (j + 0.5) / h, y = 1.35 / (el * el * 1.0 + 0.16);
    for (let i = 0; i < w; i++) {
      const x = i / w * 8, warp = fbm(x + 0.0, y * 0.9 + 40) * 0.9, c = fbm(x, y * 1.5 + warp), c2 = fbm(x, y * 1.5 + warp + 0.13), k = (j * w + i) * 4;
      const cov = Math.max(0, Math.min(1, (c - 0.50) / 0.20)); d[k] = 255 * cov * cov * (3 - 2 * cov); d[k + 1] = Math.max(0, Math.min(255, 150 + (c2 - c) * 1500 + (0.62 - c) * 260)); d[k + 3] = 255;
    } if (j % 32 === 0) yield j / h;
  }
  const t = new THREE.DataTexture(d, w, h); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
