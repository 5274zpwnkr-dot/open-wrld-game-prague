// Screenshots from a local copy: node tools/shot.mjs OUTDIR name=query [name=query ...]   (options: W=852 H=393 S=1)
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path';
const require = createRequire('/'), { chromium } = require('playwright'), root = path.resolve(import.meta.dirname, '..'), three = process.env.THREE_DIR || '/tmp/claude-0/s/329370297606/scratchpad/three/package';
export function serve() { const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.webmanifest': 'application/manifest+json' };
  return new Promise(r => { const s = http.createServer((q, a) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0].replace(/^\/game/, ''))); const f = p.endsWith('/') || p === root ? path.join(p, 'index.html') : p; fs.readFile(f, (e, d) => { if (e) { a.writeHead(404); a.end(); } else { a.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain' }); a.end(d); } }); }).listen(0, () => r(s)); }); }
export async function open(opts = {}) {
  const s = await serve(), b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: +(process.env.W || opts.w || 852), height: +(process.env.H || opts.h || 393) }, deviceScaleFactor: +(process.env.S || opts.s || 1), hasTouch: !!opts.touch, isMobile: !!opts.touch });
  await ctx.route('https://cdn.jsdelivr.net/**', r => { const f = path.join(three, new URL(r.request().url()).pathname.replace(/^\/npm\/three@0\.187\.0/, '')); r.fulfill({ path: f, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  return { s, b, ctx, url: `http://localhost:${s.address().port}/game/`, async close() { await b.close(); s.close(); } };
}
export async function ready(page, url) { const log = []; page.on('console', m => { if (['error', 'warning'].includes(m.type())) /ReadPixels/.test(m.text()) || log.push(m.type() + ': ' + m.text().slice(0, 1500)); }); page.on('pageerror', e => log.push('pageerror: ' + e.message + '\n' + e.stack)); await page.goto(url); try { const t0 = Date.now(); while (!await page.evaluate(() => !!(window.game && window.game.ready))) { if (log.some(l => l.startsWith('pageerror') || /error:/.test(l))) break; if (Date.now() - t0 > 50000) { log.push('TIMEOUT'); break; } await page.waitForTimeout(150); } } catch (e) { log.push('TIMEOUT'); } return log; }
if (process.argv[1] === import.meta.filename) {
  const [out, ...jobs] = process.argv.slice(2); const o = await open(); fs.mkdirSync(out, { recursive: true });
  const work = async () => { for (let j; (j = jobs.shift());) { const i = j.indexOf('='), name = j.slice(0, i), query = j.slice(i + 1), page = await o.ctx.newPage(), t = Date.now(), log = await ready(page, o.url + '?' + query); await page.waitForTimeout(900);
    const info = await page.evaluate(() => { const g = window.game; if (!g) return null; g.pause && g.pause(true); g.draw(0.016); const r = g.renderer.info; return { calls: r.render.calls, tris: r.render.triangles, geo: r.memory.geometries, tex: r.memory.textures }; }).catch(e => String(e));
    await page.screenshot({ path: path.join(out, name + '.png') }); console.log(name, ((Date.now() - t) / 1000).toFixed(1) + 's', JSON.stringify(info), log.join('\n').slice(0, 260)); await page.close(); } };
  await Promise.all(Array.from({ length: +(process.env.N || 3) }, work)); await o.close();
}
