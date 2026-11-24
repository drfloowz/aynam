import type { GarmentCategory } from '@/detectors/category';

/** Rozetten seçilen ürün. */
export interface GarmentSelection {
  imageUrl: string;
  title: string;
  category: GarmentCategory;
  pageUrl: string;
}

/**
 * Mesaj protokolü. `sid`, bir sekmedeki deneme penceresinin rastgele kimliğidir;
 * deneme sayfası yalnızca kendi sid'ine gelen mesajları dinler.
 */
export type AynamMessage =
  /** content → deneme sayfası: ürünü değiştir */
  | { type: 'tryon-select'; sid: string; selection: GarmentSelection }
  /** content → deneme sayfası: pencere küçültüldü/açıldı (kamera durdurulur/başlatılır) */
  | { type: 'tryon-visibility'; sid: string; visible: boolean }
  /** deneme sayfası → background → content: iframe yüklendi */
  | { type: 'tryon-ready'; sid: string }
  /** content veya deneme sayfası → background: ayrı pencerede aç */
  | { type: 'open-tryon-window'; sid: string; selection: GarmentSelection }
  /** background → content: deneme ayrı pencereye taşındı, sayfadaki pencereyi kapat */
  | { type: 'tryon-moved-to-window'; sid: string }
  /** deneme sayfası → background: kamera izin penceresini aç */
  | { type: 'open-camera-permission' };

export type AynamResponse = { ok: true } | { ok: false; error: string };

export const CONTENT_SCRIPT_ID = 'aynam-content';
/** registerContentScripts için (extension köküne göre). */
export const CONTENT_SCRIPT_FILE = 'content-scripts/content.js';
/** executeScript için WXT'nin tiplediği public yol. */
export const CONTENT_SCRIPT_PUBLIC_PATH = '/content-scripts/content.js' as const;
export const ALL_SITES = { origins: ['<all_urls>'] };

/** Deneme sayfası adresi: oturum kimliği ve ilk ürün hash'te taşınır. */
export function tryonHash(sid: string, selection: GarmentSelection): string {
  return '#' + new URLSearchParams({ sid, sel: JSON.stringify(selection) }).toString();
}

export function parseTryonHash(hash: string): { sid: string; selection: GarmentSelection | null } {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  let selection: GarmentSelection | null = null;
  try {
    const raw: unknown = JSON.parse(p.get('sel') ?? 'null');
    if (raw && typeof raw === 'object' && typeof (raw as GarmentSelection).imageUrl === 'string') {
      selection = raw as GarmentSelection;
    }
  } catch {
    selection = null;
  }
  return { sid: p.get('sid') ?? '', selection };
}
