import { foregroundBox, removeFlatBackground } from '@/engine/background';
import { flatLayAnchors, torsoRatioOf } from '@/engine/garmentFit';

/** w×h RGBA görsel; fill(x,y) → [r,g,b] */
function image(w: number, h: number, fill: (x: number, y: number) => [number, number, number]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fill(x, y);
      const i = (y * w + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  return d;
}

const inRect = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) =>
  x >= x0 && x < x1 && y >= y0 && y < y1;

describe('removeFlatBackground', () => {
  // Beyaz fon (hafif gölgeli), ortada kahverengi ceket, ceketin içinde fon rengine yakın beyaz yaka.
  const W = 100;
  const H = 120;
  const data = image(W, H, (x, y) => {
    if (inRect(x, y, 45, 30, 55, 40)) return [250, 250, 248]; // beyaz yaka (içeride)
    if (inRect(x, y, 25, 25, 75, 100)) return [140, 115, 85]; // ceket
    const shade = Math.round((y / H) * 12); // fon gölgesi
    return [245 - shade, 244 - shade, 240 - shade];
  });
  const r = removeFlatBackground(data, W, H);

  it('fonu düz olarak tanır', () => {
    expect(r.uniformity).toBeGreaterThan(0.95);
    expect(r.bg[0]).toBeGreaterThan(225);
  });

  it('kenara bağlı fonu siler, kıyafeti korur', () => {
    expect(r.mask[0]).toBe(0);
    expect(r.mask[5 * W + 90]).toBe(0);
    expect(r.mask[60 * W + 50]).toBe(1);
  });

  it('kıyafetin içindeki fona benzer rengi (beyaz yaka) silmez', () => {
    expect(r.mask[35 * W + 50]).toBe(1);
  });

  it('sınır kutusu kıyafeti verir', () => {
    expect(foregroundBox(r.mask, W, H)).toEqual({ x: 25, y: 25, w: 50, h: 75 });
  });

  it('desenli/fotoğraf fonda düzlük düşük çıkar', () => {
    const noisy = image(60, 60, (x, y) => [(x * 37) % 255, (y * 53) % 255, ((x + y) * 29) % 255]);
    expect(removeFlatBackground(noisy, 60, 60).uniformity).toBeLessThan(0.6);
  });

  it('tamamen fon olan görselde kutu yok', () => {
    const blank = image(20, 20, () => [255, 255, 255]);
    const m = removeFlatBackground(blank, 20, 20);
    expect(foregroundBox(m.mask, 20, 20)).toBeNull();
  });
});

describe('stüdyo gölgesi', () => {
  // Açık gri fon, sağ-alt tarafta yumuşak gölge, ortada kapüşonlu üst (dar kapüşon + geniş gövde).
  const W = 120;
  const H = 140;
  const data = image(W, H, (x, y) => {
    if (inRect(x, y, 50, 20, 70, 40)) return [40, 60, 110]; // kapüşon (dar)
    if (inRect(x, y, 30, 40, 90, 110)) return [45, 65, 115]; // gövde + kollar (geniş)
    if (inRect(x, y, 90, 45, 100, 115) || inRect(x, y, 35, 110, 100, 118)) return [205, 203, 198]; // gölge
    return [236, 234, 229];
  });
  const r = removeFlatBackground(data, W, H);

  it('fona bağlı gölgeyi de siler', () => {
    expect(r.mask[80 * W + 95]).toBe(0);
    expect(r.mask[114 * W + 60]).toBe(0);
  });

  it('koyu kıyafeti silmez', () => {
    expect(r.mask[70 * W + 60]).toBe(1);
  });
});

describe('flatLayAnchors', () => {
  it('omuzları kutunun üst kısmına, kalçayı omuz genişliğinden türetilen mesafeye koyar', () => {
    const box = { x: 300, y: 500, w: 600, h: 700 };
    const a = flatLayAnchors(box);
    expect(a.leftShoulder.x).toBeGreaterThan(a.rightShoulder.x);
    expect(a.leftShoulder.y).toBeLessThan(box.y + box.h * 0.2);
    expect(a.hipCenter.x).toBeCloseTo(600);
    expect(torsoRatioOf(a)).toBeCloseTo(1.45);
  });

  it('kısa ceket ve uzun kabanda omuz-kalça oranı aynı kalır', () => {
    const short = flatLayAnchors({ x: 0, y: 0, w: 600, h: 500 });
    const long = flatLayAnchors({ x: 0, y: 0, w: 600, h: 1400 });
    expect(torsoRatioOf(short)).toBeCloseTo(torsoRatioOf(long));
  });
});
