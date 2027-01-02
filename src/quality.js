// Feed active frame intervals in seconds. No DOM or renderer needed for replay.
export class AdaptiveQuality {
  constructor(dpr) {
    this.maxRatio = Math.min(2, dpr);
    this.ratio = this.maxRatio;
    this.step = 0;
    this.need = 3;
    this.raised = false;
    this.resetWindow();
  }

  resetWindow() {
    this.time = this.frames = this.good = this.atThirty = 0;
  }

  sample(dt) {
    if (!(dt > 0)) return;
    this.time += dt;
    this.frames++;
    if (this.time < 1.4) return;
    const fps = this.frames / this.time;
    this.time = this.frames = 0;

    // Low Power Mode can lock Safari to 30. Recheck every window, even
    // while holding quality. A steady 39 is still below the driving target.
    this.atThirty = Math.abs(fps - 30) <= 0.6 ? this.atThirty + 1 : 0;
    if (fps <= 50) this.good = 0;
    if (fps < 43) {
      if (this.raised) {
        this.need = Math.min(40, this.need * 2);
        this.raised = false;
      }
      if (this.atThirty >= 4) return;
      if (this.ratio > 1) this.ratio = Math.max(1, this.ratio - 0.25);
      else if (this.step < 3) this.step++;
    } else if (fps > 50 && ++this.good >= this.need) {
      this.good = 0;
      if (this.step > 0) this.step--;
      else if (this.ratio < this.maxRatio) this.ratio = Math.min(this.maxRatio, this.ratio + 0.125);
      else return;
      this.raised = true;
    }
  }
}
