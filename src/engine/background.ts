/**
 * Ürün fotoğrafından düz (stüdyo) arka planı silme.
 *
 * Ürün fotoğraflarının büyük çoğunluğu düz, açık renkli bir fonda çekilir. Kenarlardaki
 * baskın rengi arka plan kabul edip kenarlardan içeriye doğru "taşma dolgusu" (flood fill)
 * ile yalnızca kenara BAĞLI benzer pikselleri sileriz; böylece kıyafetin içindeki fona
 * benzer renkler (ör. beyaz yaka) korunur. Ağır bir model gerektirmez.
 */

export interface BackgroundResult {
  /** 1 = kıyafet (ön plan), 0 = arka plan; satır satır, w*h. */
  mask: Uint8Array;
  /** Tahmin edilen arka plan rengi. */
  bg: [number, number, number];
  /** Kenarların ne kadarı bu renge yakın (0–1). Düşükse fon düz değildir. */
  uniformity: number;
}

/**
 * Piksel fon mu? Renk (kroma) farkı küçük olmalı; parlaklıkta ise fonun daha KOYU tonlarına
 * (yumuşak stüdyo gölgeleri) daha fazla tolerans tanınır.
 */
function makeIsBg(d: Uint8ClampedArray, bg: readonly number[], tolerance: number) {
  const [br, bgG, bb] = [bg[0] ?? 0, bg[1] ?? 0, bg[2] ?? 0];
  const bl = (br + bgG + bb) / 3;
  const shadowTol = tolerance * 1.35;
  const chromaTol2 = (tolerance * 0.45) ** 2;
  return (p: number) => {
    const i = p * 4;
    const r = d[i] ?? 0;
    const g = d[i + 1] ?? 0;
    const b = d[i + 2] ?? 0;
    const dl = (r + g + b) / 3 - bl; // parlaklık farkı (negatif = daha koyu)
    if (dl > tolerance * 0.6 || dl < -shadowTol) return false;
    // Parlaklık farkı çıkarıldıktan sonra kalan renk sapması.
    const cr = r - br - dl;
    const cg = g - bgG - dl;
    const cb = b - bb - dl;
    return cr * cr + cg * cg + cb * cb <= chromaTol2;
  };
}

/** Kenar piksellerinin kanal bazında ortancası. */
function borderMedian(d: Uint8ClampedArray, w: number, h: number): [number, number, number] {
  const ch: number[][] = [[], [], []];
  const push = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    for (let k = 0; k < 3; k++) ch[k]?.push(d[i + k] ?? 0);
  };
  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }
  const med = (a: number[]) => a.sort((p, q) => p - q)[a.length >> 1] ?? 0;
  return [med(ch[0] ?? []), med(ch[1] ?? []), med(ch[2] ?? [])];
}

/**
 * @param tolerance RGB uzaklığı (0–441). Fon gölgeleri için ~28–40 iyi çalışır.
 */
export function removeFlatBackground(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  tolerance = 34,
): BackgroundResult {
  const bg = borderMedian(data, w, h);
  const mask = new Uint8Array(w * h).fill(1);
  const isBg = makeIsBg(data, bg, tolerance);

  let borderTotal = 0;
  let borderBg = 0;
  const stack: number[] = [];
  const seed = (x: number, y: number) => {
    const p = y * w + x;
    borderTotal++;
    if (isBg(p)) {
      borderBg++;
      if (mask[p]) {
        mask[p] = 0;
        stack.push(p);
      }
    }
  };
  for (let x = 0; x < w; x++) {
    seed(x, 0);
    seed(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    seed(0, y);
    seed(w - 1, y);
  }

  while (stack.length) {
    const p = stack.pop() as number;
    const x = p % w;
    const y = (p - x) / w;
    const visit = (q: number) => {
      if (mask[q] && isBg(q)) {
        mask[q] = 0;
        stack.push(q);
      }
    };
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (y > 0) visit(p - w);
    if (y < h - 1) visit(p + w);
  }
  return { mask, bg, uniformity: borderTotal ? borderBg / borderTotal : 0 };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Ön plan piksellerinin sınır kutusu. Gürültüye dayanıklı olsun diye satır/sütunda
 * en az `minRun` piksel bulunanlar sayılır. Ön plan yoksa null.
 */
export function foregroundBox(mask: Uint8Array, w: number, h: number, minRun = 2): Box | null {
  const rows = new Uint32Array(h);
  const cols = new Uint32Array(w);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) {
        rows[y] = (rows[y] ?? 0) + 1;
        cols[x] = (cols[x] ?? 0) + 1;
      }
    }
  }
  const first = (a: Uint32Array) => a.findIndex((v) => v >= minRun);
  const last = (a: Uint32Array) => {
    for (let i = a.length - 1; i >= 0; i--) if ((a[i] ?? 0) >= minRun) return i;
    return -1;
  };
  const y0 = first(rows);
  const x0 = first(cols);
  if (y0 < 0 || x0 < 0) return null;
  const y1 = last(rows);
  const x1 = last(cols);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
