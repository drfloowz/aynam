export interface Vec2 {
  x: number;
  y: number;
}

/** Canvas setTransform(a, b, c, d, e, f) sırasıyla 2B afin matris. */
export type Affine = [number, number, number, number, number, number];

export const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

export const sub = (p: Vec2, q: Vec2): Vec2 => ({ x: p.x - q.x, y: p.y - q.y });
export const add = (p: Vec2, q: Vec2): Vec2 => ({ x: p.x + q.x, y: p.y + q.y });
export const scale = (p: Vec2, k: number): Vec2 => ({ x: p.x * k, y: p.y * k });
export const mid = (p: Vec2, q: Vec2): Vec2 => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
export const dist = (p: Vec2, q: Vec2): number => Math.hypot(p.x - q.x, p.y - q.y);

/** m1 ∘ m2: önce m2, sonra m1 uygulanır. */
export function compose(m1: Affine, m2: Affine): Affine {
  const [a1, b1, c1, d1, e1, f1] = m1;
  const [a2, b2, c2, d2, e2, f2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

export function apply(m: Affine, p: Vec2): Vec2 {
  const [a, b, c, d, e, f] = m;
  return { x: a * p.x + c * p.y + e, y: b * p.x + d * p.y + f };
}

/** Üç kaynak noktayı üç hedef noktaya tam olarak taşıyan afin dönüşüm. Dejenere ise null. */
export function affineFromTriangles(
  src: readonly [Vec2, Vec2, Vec2],
  dst: readonly [Vec2, Vec2, Vec2],
): Affine | null {
  const [s0, s1, s2] = src;
  const [d0, d1, d2] = dst;
  const det = (s1.x - s0.x) * (s2.y - s0.y) - (s2.x - s0.x) * (s1.y - s0.y);
  if (Math.abs(det) < 1e-9) return null;
  // [a c; b d] = D · S⁻¹  (S, D: kenar vektörlerinden oluşan 2×2 matrisler)
  const sx1 = s1.x - s0.x,
    sy1 = s1.y - s0.y,
    sx2 = s2.x - s0.x,
    sy2 = s2.y - s0.y;
  const dx1 = d1.x - d0.x,
    dy1 = d1.y - d0.y,
    dx2 = d2.x - d0.x,
    dy2 = d2.y - d0.y;
  const a = (dx1 * sy2 - dx2 * sy1) / det;
  const c = (dx2 * sx1 - dx1 * sx2) / det;
  const b = (dy1 * sy2 - dy2 * sy1) / det;
  const d = (dy2 * sx1 - dy1 * sx2) / det;
  const e = d0.x - a * s0.x - c * s0.y;
  const f = d0.y - b * s0.x - d * s0.y;
  return [a, b, c, d, e, f];
}

/** object-fit: cover — kaynağı hedefe taşıran ölçek+öteleme. */
export function coverTransform(srcW: number, srcH: number, dstW: number, dstH: number): Affine {
  const k = Math.max(dstW / srcW, dstH / srcH);
  return [k, 0, 0, k, (dstW - srcW * k) / 2, (dstH - srcH * k) / 2];
}
