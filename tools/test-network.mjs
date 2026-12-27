import * as Ph from '../src/physics.js'; import * as R from '../src/roads.js'; import { robotTest } from './robot.js';
const world = { query: (x, z, q) => R.query(x, z, q), height: (x, z, q) => R.query(x, z, q).y }; const r = robotTest(Ph, R, world); console.log(JSON.stringify(r, null, 1));
