import { foregroundBox, removeFlatBackground } from './background';
import {
  anchorsFromLandmarks,
  defaultGarmentAnchors,
  flatLayAnchors,
  torsoClipRect,
  type Anchors,
} from './garmentFit';
import { detectImagePose } from './pose';

export interface Garment {
  /** Arka planı silinmiş (mümkünse) ürün görseli. */
  bitmap: ImageBitmap;
  anchors: Anchors;
  /** Dayanaklar nereden geldi: mankenin pozu, kıyafetin sınırları ya da varsayılan oranlar. */
  source: 'model-pose' | 'flat-lay' | 'default';
  /** Mankenli fotoğrafta yalnızca gövde bölgesi çizilir (Faz 4'te segmentasyon gelecek). */
  clip: { x: number; y: number; w: number; h: number } | null;
  /** Düz fon silinebildi mi? */
  backgroundRemoved: boolean;
}

const ANALYSIS_SIZE = 384;
/** Kenarların en az bu oranı aynı renkteyse fon "düz" kabul edilir. */
const MIN_UNIFORMITY = 0.6;

/**
 * Ürün görselini indirir ve hazırlar. Uzantı sayfaları (host izni verildiyse) CORS'a
 * takılmadan görsel alabilir; görsel hiçbir yere gönderilmez.
 */
export async function loadGarment(url: string, signal?: AbortSignal): Promise<Garment> {
  const res = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const original = await createImageBitmap(await res.blob());
  const W = original.width;
  const H = original.height;

  // 1) Düz fonu küçük bir kopyada bul.
  const k = Math.min(1, ANALYSIS_SIZE / Math.max(W, H));
  const aw = Math.max(1, Math.round(W * k));
  const ah = Math.max(1, Math.round(H * k));
  const small = new OffscreenCanvas(aw, ah);
  const sctx = small.getContext('2d', { willReadFrequently: true });
  let bgMask: Uint8Array | null = null;
  if (sctx) {
    sctx.drawImage(original, 0, 0, aw, ah);
    const { data } = sctx.getImageData(0, 0, aw, ah);
    const r = removeFlatBackground(data, aw, ah);
    if (r.uniformity >= MIN_UNIFORMITY) bgMask = r.mask;
  }
  // 2) Mankenin pozu (orijinal görsel üzerinde; maske uygulanmadan önce).
  const found = await detectImagePose(original)
    .then((lms) => (lms ? anchorsFromLandmarks(lms, W, H) : null))
    .catch(() => null);
  // Maske uygulanınca orijinal bitmap kapatılır.
  const bitmap = bgMask ? await applyMask(original, bgMask, aw, ah) : original;

  if (found) {
    return {
      bitmap,
      anchors: found.anchors,
      source: 'model-pose',
      clip: torsoClipRect(found.anchors),
      backgroundRemoved: Boolean(bgMask),
    };
  }

  // 3) Manken yok: kıyafetin sınırlarından.
  const box = bgMask ? foregroundBox(bgMask, aw, ah) : null;
  if (box && box.w > aw * 0.1 && box.h > ah * 0.1) {
    const full = { x: box.x / k, y: box.y / k, w: box.w / k, h: box.h / k };
    return {
      bitmap,
      anchors: flatLayAnchors(full),
      source: 'flat-lay',
      clip: null,
      backgroundRemoved: true,
    };
  }
  return {
    bitmap,
    anchors: defaultGarmentAnchors(W, H),
    source: 'default',
    clip: null,
    backgroundRemoved: Boolean(bgMask),
  };
}

/** Küçük maskeyi tam çözünürlüğe yumuşak kenarlarla büyütüp görselin alfa kanalına uygular. */
async function applyMask(
  img: ImageBitmap,
  mask: Uint8Array,
  mw: number,
  mh: number,
): Promise<ImageBitmap> {
  const m = new OffscreenCanvas(mw, mh);
  const mctx = m.getContext('2d');
  const out = new OffscreenCanvas(img.width, img.height);
  const octx = out.getContext('2d');
  if (!mctx || !octx) return img;
  const md = mctx.createImageData(mw, mh);
  for (let i = 0; i < mask.length; i++) md.data[i * 4 + 3] = mask[i] ? 255 : 0;
  mctx.putImageData(md, 0, 0);

  octx.drawImage(img, 0, 0);
  octx.globalCompositeOperation = 'destination-in';
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.filter = 'blur(1px)'; // kenarları hafif yumuşat
  octx.drawImage(m, 0, 0, img.width, img.height);
  img.close();
  return out.transferToImageBitmap();
}
