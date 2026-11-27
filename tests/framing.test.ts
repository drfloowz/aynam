import { Framer, coverWindow, isTooClose, windowTransform } from '@/engine/framing';
import { apply } from '@/engine/geometry';
import type { Anchors } from '@/engine/garmentFit';

const VW = 1280;
const VH = 720;
const CW = 440;
const CH = 430; // kareye yakın deneme alanı

function body(sw: number, cx = 640, sy = 400): Anchors {
  return {
    leftShoulder: { x: cx + sw / 2, y: sy },
    rightShoulder: { x: cx - sw / 2, y: sy },
    hipCenter: { x: cx, y: sy + sw * 1.45 },
  };
}

describe('coverWindow', () => {
  it('canvas’ı tamamen doldurur: video yüksekliğinin tamamı görünür, boş alan yok', () => {
    const w = coverWindow(VW, VH, CW / CH);
    const m = windowTransform(w, CW, CH);
    expect(apply(m, { x: 0, y: 0 }).y).toBeCloseTo(0);
    expect(apply(m, { x: 0, y: VH }).y).toBeCloseTo(CH);
    expect(apply(m, { x: 0, y: 0 }).x).toBeLessThanOrEqual(0);
    expect(apply(m, { x: VW, y: 0 }).x).toBeGreaterThanOrEqual(CW);
  });

  it('yatay merkez video dışına taşmaz', () => {
    const w = coverWindow(VW, VH, CW / CH, 50);
    expect(w.cx - w.w / 2).toBeCloseTo(0);
    const w2 = coverWindow(VW, VH, CW / CH, 5000);
    expect(w2.cx + w2.w / 2).toBeCloseTo(VW);
  });

  it('canvas videodan genişse yukarıdan hizalar', () => {
    const w = coverWindow(VW, VH, 3);
    expect(w.w).toBe(VW);
  });
});

describe('Framer', () => {
  it('kenardaki kişiyi zamanla yatayda ortalar, zoom yapmaz', () => {
    const f = new Framer();
    const first = f.update(body(200, 900), 0, VW, VH, CW, CH);
    let m = first;
    for (let i = 1; i < 120; i++) m = f.update(body(200, 900), i / 30, VW, VH, CW, CH);
    expect(m[0]).toBeCloseTo(first[0]); // ölçek sabit
    expect(apply(m, { x: 900, y: 0 }).x).toBeCloseTo(CW / 2, 0);
  });

  it('kişi kaybolunca kadraj yerinde kalır', () => {
    const f = new Framer();
    for (let i = 0; i < 90; i++) f.update(body(200, 900), i / 30, VW, VH, CW, CH);
    const before = f.update(body(200, 900), 3, VW, VH, CW, CH);
    const after = f.update(null, 3.5, VW, VH, CW, CH);
    expect(after[4]).toBeCloseTo(before[4]);
  });
});

describe('isTooClose', () => {
  const view = windowTransform(coverWindow(VW, VH, CW / CH), CW, CH);
  it('omuzlar görüntünün alt kısmındaysa çok yakın', () => {
    expect(isTooClose(body(300, 640, 600), view, CW, CH)).toBe(true);
  });
  it('omuzlar çok genişse çok yakın', () => {
    expect(isTooClose(body(700, 640, 300), view, CW, CH)).toBe(true);
  });
  it('normal mesafe', () => {
    expect(isTooClose(body(300, 640, 330), view, CW, CH)).toBe(false);
  });
});
