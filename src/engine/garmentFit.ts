import { add, dist, mid, scale, sub, type Vec2 } from './geometry';

/** Vücuttaki (ve kıyafet görselindeki) üç dayanak noktası, piksel cinsinden. */
export interface Anchors {
  /** Kişinin SOL omzu (MediaPipe 11) — ayna görünümde ekranın sağında değil, kameranın sağında. */
  leftShoulder: Vec2;
  /** Kişinin SAĞ omzu (MediaPipe 12). */
  rightShoulder: Vec2;
  /** Kalça ortası (23–24). */
  hipCenter: Vec2;
}

export interface LandmarkLike {
  x: number;
  y: number;
  visibility?: number;
}

export const LM = { leftShoulder: 11, rightShoulder: 12, leftHip: 23, rightHip: 24 } as const;
export const DEFAULT_TORSO_RATIO = 1.45; // omuz ortası→kalça ortası / omuz genişliği
const MIN_VIS = 0.5;

const vis = (l: LandmarkLike | undefined) => l?.visibility ?? 1;

/**
 * Normalleştirilmiş (0–1) landmark'lardan piksel dayanakları üretir.
 * Kalçalar görünmüyorsa (laptop kamerasında sık) omuzlardan, gövde oranıyla tahmin edilir.
 */
export function anchorsFromLandmarks(
  lms: readonly LandmarkLike[],
  width: number,
  height: number,
  torsoRatio = DEFAULT_TORSO_RATIO,
): { anchors: Anchors; hipsEstimated: boolean } | null {
  const ls = lms[LM.leftShoulder];
  const rs = lms[LM.rightShoulder];
  if (!ls || !rs || vis(ls) < MIN_VIS || vis(rs) < MIN_VIS) return null;
  const px = (l: LandmarkLike): Vec2 => ({ x: l.x * width, y: l.y * height });
  const leftShoulder = px(ls);
  const rightShoulder = px(rs);
  const sw = dist(leftShoulder, rightShoulder);
  if (sw < 4) return null;

  const lh = lms[LM.leftHip];
  const rh = lms[LM.rightHip];
  const hipsVisible =
    lh && rh && vis(lh) >= MIN_VIS && vis(rh) >= MIN_VIS && lh.y <= 1.02 && rh.y <= 1.02;
  const hipCenter = hipsVisible
    ? mid(px(lh), px(rh))
    : estimateHipCenter(leftShoulder, rightShoulder, torsoRatio);
  return { anchors: { leftShoulder, rightShoulder, hipCenter }, hipsEstimated: !hipsVisible };
}

/** Omuz çizgisine dik, "aşağı" yönde gövde uzunluğu kadar ilerleyerek kalça ortasını tahmin eder. */
export function estimateHipCenter(ls: Vec2, rs: Vec2, torsoRatio: number): Vec2 {
  const v = sub(rs, ls);
  const len = Math.hypot(v.x, v.y) || 1;
  // Kameraya dönük kişide sol omuz görüntünün sağındadır; (v.y, -v.x) aşağıyı gösterir.
  let n = { x: v.y / len, y: -v.x / len };
  if (n.y < 0) n = scale(n, -1); // her ihtimale karşı aşağı yönü garanti et
  return add(mid(ls, rs), scale(n, len * torsoRatio));
}

export function torsoRatioOf(a: Anchors): number {
  const sw = dist(a.leftShoulder, a.rightShoulder);
  return sw > 0
    ? dist(mid(a.leftShoulder, a.rightShoulder), a.hipCenter) / sw
    : DEFAULT_TORSO_RATIO;
}

/**
 * Düz (flat-lay / hayalet manken) ürün görselinde, vücut eklemlerinin
 * nerede olacağına dair varsayılan tahmin. Önden çekilmiş üst giyim varsayılır.
 */
export function defaultGarmentAnchors(width: number, height: number): Anchors {
  return {
    leftShoulder: { x: width * 0.72, y: height * 0.16 },
    rightShoulder: { x: width * 0.28, y: height * 0.16 },
    hipCenter: { x: width * 0.5, y: height * 0.9 },
  };
}

/**
 * Düz (flat-lay / hayalet manken) fotoğrafta, arka planı silinmiş kıyafetin sınır kutusundan
 * eklem dayanakları. Kutunun genişliği kollar dahil ölçüldüğünden omuz eklemleri bu genişliğin
 * ~%42'si kadar aralıklıdır; gövde uzunluğu kutunun boyundan değil omuz genişliğinden
 * türetilir (kısa ceket de uzun kaban da kalçaya göre doğru oturur).
 */
export function flatLayAnchors(box: { x: number; y: number; w: number; h: number }): Anchors {
  const cx = box.x + box.w / 2;
  // Dikiş yerleri omuz ekleminin dışında kalır; kıyafet gövdeyi biraz aşacak şekilde (0.42).
  const sw = box.w * 0.42;
  // MediaPipe'ın omuz noktası eklem merkezidir (omzun üst hattından aşağıda); düz fotoğrafta
  // bunun karşılığı yaka hizasının hemen altıdır. Dört farklı Zara ürününde (kaban, kapüşonlu,
  // polo, ceket) görsel olarak doğrulandı; dikiş hizasını eşlemek kıyafeti çeneye kaydırıyordu.
  const sy = box.y + Math.min(box.w * 0.1, box.h * 0.15);
  return {
    leftShoulder: { x: cx + sw / 2, y: sy },
    rightShoulder: { x: cx - sw / 2, y: sy },
    hipCenter: { x: cx, y: sy + sw * DEFAULT_TORSO_RATIO },
  };
}

/**
 * Manken fotoğrafında yalnızca gövde bölgesini bırakmak için kırpma dikdörtgeni
 * (Faz 4'te yerini kıyafet segmentasyonu alacak).
 */
export function torsoClipRect(a: Anchors): { x: number; y: number; w: number; h: number } {
  const sw = dist(a.leftShoulder, a.rightShoulder);
  const xs = [a.leftShoulder.x, a.rightShoulder.x, a.hipCenter.x];
  // Dik yakalar (mont, balıkçı yaka) kesilmesin diye omuzların biraz üstüne kadar.
  const top = Math.min(a.leftShoulder.y, a.rightShoulder.y) - sw * 0.32;
  const bottom = a.hipCenter.y + sw * 0.15;
  const left = Math.min(...xs) - sw * 0.38;
  const right = Math.max(...xs) + sw * 0.38;
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** Dayanakları [ls.x, ls.y, rs.x, rs.y, hip.x, hip.y] dizisine çevirir (yumuşatma için). */
export const flattenAnchors = (a: Anchors): number[] => [
  a.leftShoulder.x,
  a.leftShoulder.y,
  a.rightShoulder.x,
  a.rightShoulder.y,
  a.hipCenter.x,
  a.hipCenter.y,
];

export const unflattenAnchors = (v: readonly number[]): Anchors => ({
  leftShoulder: { x: v[0] ?? 0, y: v[1] ?? 0 },
  rightShoulder: { x: v[2] ?? 0, y: v[3] ?? 0 },
  hipCenter: { x: v[4] ?? 0, y: v[5] ?? 0 },
});
