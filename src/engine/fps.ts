/** Kare süresinin üstel hareketli ortalamasından FPS. */
export class FpsMeter {
  private last = 0;
  private avgMs = 0;

  tick(now: number): number {
    if (this.last) {
      const dt = now - this.last;
      this.avgMs = this.avgMs ? this.avgMs * 0.9 + dt * 0.1 : dt;
    }
    this.last = now;
    return this.fps;
  }

  get fps(): number {
    return this.avgMs ? 1000 / this.avgMs : 0;
  }

  reset(): void {
    this.last = 0;
    this.avgMs = 0;
  }
}
