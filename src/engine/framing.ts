import { apply, dist, mid, type Affine } from './geometry';
import type { Anchors } from './garmentFit';

/**
 * Kadraj: kamera görüntüsü pencereyi her zaman tamamen doldurur ("cover"); zoom yapılmaz.
 * Pencere kareye yakın olduğundan 16:9 kameranın yatay görüş açısının bir kısmı kırpılır;
 * kişi kenara kayarsa kırpma penceresi onu yumuşakça yatayda ortalar.
 */
export interface FramingParams {
  /** Takip zaman sabiti (sn): büyük = daha sakin kamera hareketi. */
  smoothing: number;
}

export const DEFAULT_FRAMING: FramingParams = { smoothing: 0.6 };

export interface Window {
  /** Kırpma penceresinin merkezi (video px). */
  cx: number;
  cy: number;
  /** Pencere genişliği (video px); yükseklik = w / canvas oranı. */
  w: number;
}

/** Videoyu canvas'a tamamen dolduracak en büyük pencere, verilen yatay merkezle. */
export function coverWindow(vw: number, vh: number, aspect: number, cx = vw / 2): Window {
  const w = Math.min(vw, vh * aspect);
  const h = w / aspect;
  return { cx: Math.min(Math.max(cx, w / 2), vw - w / 2), cy: h <= vh ? vh / 2 : h / 2, w };
}

/** Pencereyi canvas'a eşleyen afin dönüşüm (video px → canvas px). */
export function windowTransform(win: Window, cw: number, ch: number): Affine {
  const k = cw / win.w;
  const h = win.w * (ch / cw);
  return [k, 0, 0, k, -(win.cx - win.w / 2) * k, -(win.cy - h / 2) * k];
}

export class Framer {
  private cx: number | null = null;
  private lastT = 0;

  constructor(private readonly p: FramingParams = DEFAULT_FRAMING) {}

  /** @param t saniye */
  update(body: Anchors | null, t: number, vw: number, vh: number, cw: number, ch: number): Affine {
    const aspect = cw / ch;
    // Kişi yoksa olduğu yerde kal (kısa kayıplarda kadraj zıplamasın).
    const targetCx = body ? mid(body.leftShoulder, body.rightShoulder).x : (this.cx ?? vw / 2);
    if (this.cx === null) this.cx = targetCx;
    else {
      const dt = Math.min(Math.max(t - this.lastT, 0), 0.25);
      this.cx += (targetCx - this.cx) * (1 - Math.exp(-dt / this.p.smoothing));
    }
    this.lastT = t;
    const win = coverWindow(vw, vh, aspect, this.cx);
    this.cx = win.cx; // sınıra dayanınca hedefte "birikme" olmasın
    return windowTransform(win, cw, ch);
  }

  reset(): void {
    this.cx = null;
  }
}

/**
 * Kişi kameraya fazla yakın mı? (omuzlar görüntünün altına taşıyor ya da çok geniş)
 * Bu durumda kıyafetin büyük kısmı kadraj dışında kalır; kullanıcıya geri çekilmesi söylenir.
 */
export function isTooClose(body: Anchors, view: Affine, cw: number, ch: number): boolean {
  const ls = apply(view, body.leftShoulder);
  const rs = apply(view, body.rightShoulder);
  const shoulderY = (ls.y + rs.y) / 2;
  return shoulderY > ch * 0.62 || dist(ls, rs) > cw * 0.8;
}
