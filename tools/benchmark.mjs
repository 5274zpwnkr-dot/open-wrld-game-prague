// Run serially so that scenes don't compete for the same GPU.
import { open, ready } from './shot.mjs';

const scenes = new Map([
  ['river', 'at=-86,190,0&hour=12&weather=clear'],
  ['oldtown', 'at=-51,-25,90&hour=12&weather=clear'],
  ['rain', 'at=-86,190,0&hour=23&weather=rain']
]);
const names = process.argv.slice(2);
if (!names.length) names.push(...scenes.keys());
for (const name of names) if (!scenes.has(name)) throw new Error('Unknown scene ' + name);
const browser = await open({touch:true, s:3});
try {
  for (const name of names) {
    const page = await browser.ctx.newPage();
    const query = 'bench=' + name + '&' + scenes.get(name) + (process.env.STILL === '1' ? '&still' : '');
    const log = await ready(page, browser.url + '?' + query);
    if (!await page.evaluate(() => window.game?.ready)) throw new Error(log.join('\n') || 'Startup failed');
    await page.waitForFunction(() => window.game.benchmark, null, {timeout: 90000});
    const result = await page.evaluate(() => {
      window.game.pause(true);
      return window.game.benchmark;
    });
    if (log.some(line => line.includes('error:'))) throw new Error(log.join('\n'));
    console.log(JSON.stringify({query, viewport: page.viewportSize(), ...result}));
    if (process.env.SHOTS) await page.screenshot({timeout: 90000, path: process.env.SHOTS + '/' + name + '.png'});
    await page.close();
  }
} finally {
  await browser.close();
}
