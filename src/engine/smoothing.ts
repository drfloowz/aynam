/**
 * One-Euro filtresi (Casiez ve ark., 2012): yavaş harekette titremeyi güçlü biçimde
 * bastırır, hızlı harekette gecikmeyi azaltmak için kesim frekansını yükseltir.
 */
function alpha(cutoff: number, dt: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export interface OneEuroParams {
  /** Hareketsizken kesim frekansı (Hz). Düşük = daha az titreme, daha çok gecikme. */
  minCutoff: number;
  /** Hıza bağlı artış. Yüksek = hızlı harekette daha az gecikme. */
  beta: number;
  /** Türev için kesim frekansı (Hz). */
  dCutoff: number;
}

export const DEFAULT_ONE_EURO: OneEuroParams = { minCutoff: 1.2, beta: 0.008, dCutoff: 1.0 };

export class OneEuroFilter {
  private x: number | null = null;
  private dx = 0;
  private t: number | null = null;

  constructor(private readonly p: OneEuroParams = DEFAULT_ONE_EURO) {}

  /** @param t saniye cinsinden zaman damgası */
  filter(value: number, t: number): number {
    if (this.x === null || this.t === null || t <= this.t) {
      this.x = value;
      this.t = t;
      return value;
    }
    const dt = t - this.t;
    this.t = t;
    const rawDx = (value - this.x) / dt;
    this.dx += alpha(this.p.dCutoff, dt) * (rawDx - this.dx);
    const cutoff = this.p.minCutoff + this.p.beta * Math.abs(this.dx);
    this.x += alpha(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset(): void {
    this.x = null;
    this.t = null;
    this.dx = 0;
  }
}

/** Sabit uzunlukta bir sayı dizisini (ör. 3 nokta × x,y) birlikte yumuşatır. */
export class VectorSmoother {
  private filters: OneEuroFilter[];
  constructor(size: number, params: OneEuroParams = DEFAULT_ONE_EURO) {
    this.filters = Array.from({ length: size }, () => new OneEuroFilter(params));
  }
  filter(values: readonly number[], t: number): number[] {
    return values.map((v, i) => this.filters[i]?.filter(v, t) ?? v);
  }
  reset(): void {
    this.filters.forEach((f) => f.reset());
  }
}
