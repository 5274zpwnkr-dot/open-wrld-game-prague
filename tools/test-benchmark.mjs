import assert from 'node:assert/strict';
import { Benchmark } from '../src/benchmark.js';

const b = new Benchmark('mixed');
const render = {calls: 80, triangles: 220000};
const game = {
  renderer: {info: {render, memory: {textures: 17}}, domElement: {width:852, height:393}},
  mainCalls: 60, quality: {ratio:1, step:2}, traffic: {n:12}, finish: {supported:true}
};
b.sample(3, game); // warmup
b.sample(0, game);
render.calls = 124;
b.sample(.125, game);
render.calls = 70;
for (let i=0; i<49; i++) b.sample(.125, game);
for (let i=0; i<279; i++) b.sample(.03125, game);
assert.equal(b.result, null);
b.sample(.03125, game);
assert.deepEqual(b.result, {
  label:'mixed', frames:330, seconds:15, fps:22, p95ms:125, over50ms:50,
  peakMain:60, peakCalls:124, peakTriangles:220000, textures:17,
  ratio:1, step:2, cars:12, hdr:false, width:852, height:393
});
b.sample(1, game);
assert.equal(b.result.frames, 330);
const stalled = new Benchmark('stalled');
stalled.sample(3, game);
stalled.sample(24, game);
assert.equal(stalled.result.fps, null);
assert.equal(stalled.result.p95ms, null);
assert.equal(stalled.result.peakCalls, 70);
console.log('Benchmark warmup, timing, frame distribution and peak counts passed');
