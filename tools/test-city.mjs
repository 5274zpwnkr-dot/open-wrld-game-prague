// Optional full obstacle sweep in Node. Set THREE_DIR to the three package
// directory, or install three@0.187.0 locally. No GPU or browser needed.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { robotTest } from './robot.js';
import * as R from '../src/roads.js';
import * as physics from '../src/physics.js';

if (process.env.THREE_DIR) {
  const url=pathToFileURL(resolve(process.env.THREE_DIR,'build/three.module.js')).href;
  registerHooks({ resolve(name,context,next) {
    return name==='three' ? {shortCircuit:true,url} : next(name,context);
  } });
}
const { World }=await import('../src/world.js');
const { buildCentre }=await import('../src/centre.js');
const { skyline }=await import('../src/stream.js');
const { buildLandmarks }=await import('../src/landmarks.js');
const { buildBridges }=await import('../src/bridges.js');

const world=new World();
for (const build of [buildCentre,skyline,buildLandmarks]) {
  world.keep=build===buildLandmarks;
  for (const _ of build(world)) { /* finish the generator */ }
}
buildBridges(world);
const report=robotTest(physics,R,world);
console.log(world.obs.all.length,'static obstacles',report);
assert.equal(report.edges,2*R.edges.length);
assert.deepEqual(report.stuck,[]);
assert.equal(report.nan+report.outside,0);
for (const k of ['stuck','nan','jitter','outside','jump']) assert.equal(report.crash[k],0,k);
