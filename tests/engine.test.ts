import { OneEuroFilter, VectorSmoother } from '@/engine/smoothing';
import { affineFromTriangles, apply, compose, coverTransform, type Vec2 } from '@/engine/geometry';
import {
  anchorsFromLandmarks,
  defaultGarmentAnchors,
  estimateHipCenter,
  torsoClipRect,
  torsoRatioOf,
  type LandmarkLike,
} from '@/engine/garmentFit';
import { FpsMeter } from '@/engine/fps';

// Basit deterministik gürültü (testler tekrarlanabilir olsun).
function noise(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s / 2147483647) * 2 - 1;
  };
}

describe('OneEuroFilter', () => {
  it('sabit sinyal üzerindeki titremeyi belirgin biçimde azaltır', () => {
    const f = new OneEuroFilter();
    const rnd = noise(42);
    let rawVar = 0;
    let outVar = 0;
    for (let i = 0; i < 300; i++) {
      const raw = 100 + rnd() * 3;
      const out = f.filter(raw, i / 30);
      if (i > 30) {
        rawVar += (raw - 100) ** 2;
        outVar += (out - 100) ** 2;
      }
    }
    expect(outVar).toBeLessThan(rawVar * 0.25);
  });

  it('hızlı harekette fazla geride kalmaz', () => {
    const f = new OneEuroFilter();
    let out = 0;
    for (let i = 0; i <= 30; i++) out = f.filter(i * 20, i / 30); // 600 px/sn
    expect(600 - out).toBeLessThan(60);
  });

  it('ilk değer ve geriye giden zaman damgası aynen döner', () => {
    const f = new OneEuroFilter();
    expect(f.filter(5, 1)).toBe(5);
    expect(f.filter(9, 0.5)).toBe(9);
  });

  it('VectorSmoother her bileşeni ayrı filtreler, reset sonrası ilk değeri döndürür', () => {
    const s = new VectorSmoother(2);
    s.filter([0, 0], 0);
    const out = s.filter([10, -10], 1 / 30);
    expect(out[0]).toBeGreaterThan(0);
    expect(out[0]).toBeLessThan(10);
    expect(out[1]).toBeCloseTo(-(out[0] ?? 0));
    s.reset();
    expect(s.filter([3, 4], 2)).toEqual([3, 4]);
  });
});

describe('geometri', () => {
  const close = (p: Vec2, q: Vec2) => {
    expect(p.x).toBeCloseTo(q.x, 6);
    expect(p.y).toBeCloseTo(q.y, 6);
  };

  it('affineFromTriangles üç noktayı tam eşler', () => {
    const src: [Vec2, Vec2, Vec2] = [
      { x: 10, y: 20 },
      { x: 90, y: 25 },
      { x: 50, y: 160 },
    ];
    const dst: [Vec2, Vec2, Vec2] = [
      { x: 300, y: 100 },
      { x: 180, y: 110 },
      { x: 250, y: 330 },
    ];
    const m = affineFromTriangles(src, dst)!;
    src.forEach((p, i) => close(apply(m, p), dst[i]!));
  });

  it('dejenere üçgen için null', () => {
    expect(
      affineFromTriangles(
        [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
          { x: 2, y: 2 },
        ],
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 0, y: 1 },
        ],
      ),
    ).toBeNull();
  });

  it('compose önce sağdakini uygular', () => {
    const translate = [1, 0, 0, 1, 5, 7] as const;
    const scale2 = [2, 0, 0, 2, 0, 0] as const;
    close(apply(compose([...scale2], [...translate]), { x: 1, y: 1 }), { x: 12, y: 16 });
  });

  it('coverTransform hedefi tamamen kaplar ve ortalar', () => {
    const m = coverTransform(1280, 720, 380, 520);
    const tl = apply(m, { x: 0, y: 0 });
    const br = apply(m, { x: 1280, y: 720 });
    expect(tl.y).toBeCloseTo(0);
    expect(br.y).toBeCloseTo(520);
    expect(tl.x).toBeLessThanOrEqual(0);
    expect(br.x).toBeGreaterThanOrEqual(380);
    expect((tl.x + br.x) / 2).toBeCloseTo(190);
  });
});

describe('garmentFit', () => {
  // Kameraya dönük kişi: sol omuz görüntünün sağında.
  function pose(opts: { hipsVisible: boolean; shoulderVis?: number }): LandmarkLike[] {
    const lms: LandmarkLike[] = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
    lms[11] = { x: 0.6, y: 0.4, visibility: opts.shoulderVis ?? 0.99 };
    lms[12] = { x: 0.4, y: 0.4, visibility: opts.shoulderVis ?? 0.99 };
    lms[23] = { x: 0.57, y: 0.8, visibility: opts.hipsVisible ? 0.9 : 0.1 };
    lms[24] = { x: 0.43, y: 0.8, visibility: opts.hipsVisible ? 0.9 : 0.1 };
    return lms;
  }

  it('kalçalar görünürken ölçülen kalça ortasını kullanır', () => {
    const r = anchorsFromLandmarks(pose({ hipsVisible: true }), 1000, 1000)!;
    expect(r.hipsEstimated).toBe(false);
    expect(r.anchors.hipCenter).toEqual({ x: 500, y: 800 });
    expect(r.anchors.leftShoulder.x).toBeGreaterThan(r.anchors.rightShoulder.x);
  });

  it('kalçalar görünmüyorsa omuzlardan aşağı doğru tahmin eder', () => {
    const r = anchorsFromLandmarks(pose({ hipsVisible: false }), 1000, 1000, 1.5)!;
    expect(r.hipsEstimated).toBe(true);
    expect(r.anchors.hipCenter.x).toBeCloseTo(500);
    expect(r.anchors.hipCenter.y).toBeCloseTo(400 + 200 * 1.5);
  });

  it('omuzlar görünmüyorsa null', () => {
    expect(
      anchorsFromLandmarks(pose({ hipsVisible: true, shoulderVis: 0.2 }), 100, 100),
    ).toBeNull();
  });

  it('eğik omuz çizgisinde tahmin dik yönde ve her zaman aşağıda', () => {
    const hip = estimateHipCenter({ x: 200, y: 100 }, { x: 100, y: 150 }, 1);
    expect(hip.y).toBeGreaterThan(125);
    // dikme: omuz vektörüne dik olmalı
    const v = { x: -100, y: 50 };
    const n = { x: hip.x - 150, y: hip.y - 125 };
    expect(v.x * n.x + v.y * n.y).toBeCloseTo(0, 6);
  });

  it('varsayılan ürün dayanakları ve gövde oranı makul', () => {
    const a = defaultGarmentAnchors(600, 800);
    expect(a.leftShoulder.x).toBeGreaterThan(a.rightShoulder.x);
    const ratio = torsoRatioOf(a);
    expect(ratio).toBeGreaterThan(1.5);
    expect(ratio).toBeLessThan(3);
  });

  it('torso kırpma alanı omuzları ve kalçayı içerir', () => {
    const a = defaultGarmentAnchors(600, 800);
    const c = torsoClipRect(a);
    for (const p of [a.leftShoulder, a.rightShoulder, a.hipCenter]) {
      expect(p.x).toBeGreaterThan(c.x);
      expect(p.x).toBeLessThan(c.x + c.w);
      expect(p.y).toBeGreaterThan(c.y);
      expect(p.y).toBeLessThan(c.y + c.h);
    }
  });
});

describe('FpsMeter', () => {
  it('sabit 33.3 ms karelerde ~30 FPS', () => {
    const m = new FpsMeter();
    for (let i = 0; i < 60; i++) m.tick(i * (1000 / 30));
    expect(m.fps).toBeCloseTo(30, 0);
  });
});

import { isMediapipeLog, quietMediapipeLogs } from '@/engine/quietLogs';

describe('MediaPipe günlük süzgeci', () => {
  it('glog biçimindeki satırları tanır', () => {
    expect(
      isMediapipeLog([
        'W1127 11:55:01.649999 2210688 gl_context.cc:1136] OpenGL error checking is disabled',
      ]),
    ).toBe(true);
    expect(isMediapipeLog(['I0000 00:00:00.000 1 face.cc:12] x'])).toBe(true);
    expect(isMediapipeLog(['Kamera açılamadı'])).toBe(false);
    expect(isMediapipeLog([new Error('W1127 11:55:01.6 1 a.cc:1] x')])).toBe(false);
  });

  it('yalnızca MediaPipe satırlarını yutar', () => {
    const seen: unknown[][] = [];
    const fake = {
      log: (...a: unknown[]) => seen.push(a),
      info: (...a: unknown[]) => seen.push(a),
      warn: (...a: unknown[]) => seen.push(a),
      error: (...a: unknown[]) => seen.push(a),
    };
    quietMediapipeLogs(fake);
    fake.warn(
      'W1127 11:55:01.649999 2210688 gl_context.cc:1136] OpenGL error checking is disabled',
    );
    fake.error('gerçek hata');
    expect(seen).toEqual([['gerçek hata']]);
  });
});
