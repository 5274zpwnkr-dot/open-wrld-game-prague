// Loaded only with ?bench. Use real active animation intervals, independent
// of the physics time limit and the smoothed debug counter.
export class Benchmark {
  constructor(label) {
    this.label = label;
    this.warmup = 3;
    this.seconds = 0;
    this.times = [];
    this.main = this.calls = this.triangles = this.slow = 0;
    this.result = null;
  }

  sample(dt, game) {
    if (this.result || !(dt > 0)) return;
    if (this.warmup > 0) {
      this.warmup -= dt;
      return;
    }
    const {renderer, mainCalls, quality, traffic, finish} = game;
    const {render, memory} = renderer.info;
    this.times.push(dt * 1000);
    this.seconds += dt;
    if (dt > 0.05) this.slow++;
    this.main = Math.max(this.main, mainCalls);
    this.calls = Math.max(this.calls, render.calls);
    this.triangles = Math.max(this.triangles, render.triangles);
    if (this.seconds < 15) return;

    const n = this.times.length;
    this.times.sort((a,b) => a-b);
    const round = x => Math.round(x * 10) / 10;
    // Below 20 frames the 95th percentile is just the longest interval.
    const enough = n >= 20;
    this.result = {
      label: this.label, frames: n, seconds: round(this.seconds),
      fps: enough ? round(n / this.seconds) : null,
      p95ms: enough ? round(this.times[Math.ceil(n * .95) - 1]) : null, over50ms: this.slow,
      peakMain: this.main, peakCalls: this.calls, peakTriangles: this.triangles,
      textures: memory.textures, ratio: quality.ratio, step: quality.step,
      cars: traffic.n, hdr: !!finish.supported && quality.step < 2 && !game.lite,
      width: renderer.domElement.width, height: renderer.domElement.height
    };
  }
}

export function startBenchmark(label) {
  const b = new Benchmark(label);
  const panel = document.createElement('pre');
  panel.id = 'benchmark';
  panel.textContent = 'Warming up…';
  document.body.append(panel);
  let remaining;
  return function measure(dt, game) {
    b.sample(dt, game);
    const r = b.result;
    if (r) {
      game.benchmark = r;
      panel.textContent = [
        r.label + ' · ' + (r.fps === null ? 'Too few frames' : r.fps + ' FPS · p95 ' + r.p95ms + ' ms'),
        'Frames ' + r.frames + ' · Over 50 ms ' + r.over50ms,
        'Peak ' + r.peakMain + ' main / ' + r.peakCalls + ' calls · ' + Math.round(r.peakTriangles/1000) + 'k tris',
        r.width + '×' + r.height + ' · Q' + r.step + ' · ' + (r.hdr ? 'HDR' : 'Direct') + ' · ' + r.cars + ' cars'
      ].join('\n');
      return true;
    }
    const next = Math.ceil(15 - b.seconds);
    if (b.warmup <= 0 && next !== remaining) {
      remaining = next;
      panel.textContent = 'Measuring · ' + remaining + ' s';
    }
    return false;
  };
}
