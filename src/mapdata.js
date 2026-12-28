// The map ships with the game. Both Node tests and Safari decode the same files.
// The original high-speed circuit is kept separate from the surveyed street map.
import { makeTerrain } from './terrain.js';

const node = typeof process !== 'undefined' && process.versions?.node;
const params = new URLSearchParams(globalThis.location?.search);
const circuit = node
  ? process.env.PRAGUE_CIRCUIT === '1' || process.argv[1]?.endsWith('/test-ring.mjs')
  : params.has('circuit') || ['ring', 'tunnel'].includes(params.get('view'));

export async function readMap(file) {
  const url = new URL('../data/' + file + '.bin', import.meta.url);
  const bytes = node ? await (await import('node:fs/promises')).readFile(url) : await fetch(url);
  if (!node && !bytes.ok) throw new Error('Cannot read ' + file);
  const stream = (node ? new Response(bytes) : bytes).body;
  return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).json();
}

const [centre, streetscape] = circuit ? [null, null] : await Promise.all([readMap('centre'), readMap('streetscape')]);
export const city = centre && Object.assign(centre, { streetscape });
export const { ground, riverDistance } = city ? makeTerrain(city) : {};
