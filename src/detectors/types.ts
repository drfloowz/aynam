import type { GarmentCategory } from './category';

export interface Size {
  width: number;
  height: number;
}

/** Layout ölçümü; testlerde taklit edilebilsin diye enjekte edilir. */
export type Measure = (el: Element) => Size;

export interface Candidate {
  img: HTMLImageElement;
  imageUrl: string;
  title: string;
  category: GarmentCategory;
  /** Fiyat içeren ürün kartı (bulunduysa). */
  card: Element | null;
  score: number;
  reasons: string[];
}

export type BadgeCorner = 'top-left' | 'bottom-left' | 'top-right' | 'bottom-right';

/** Site-özel davranışlar. Tüm alanlar isteğe bağlıdır; boş kalanlar genel dedektöre düşer. */
export interface SiteAdapter {
  id: string;
  matches(hostname: string): boolean;
  /** true dönerse bu görsel hiç değerlendirilmez. */
  exclude?(img: HTMLImageElement): boolean;
  /** Fiyat içeren ürün kartını bulur. */
  findCard?(img: HTMLImageElement): Element | null;
  title?(img: HTMLImageElement, card: Element | null): string | null;
  /** Daha yüksek çözünürlüklü görsel adresi. */
  imageUrl?(img: HTMLImageElement): string | null;
  /** Rozetin konumlandırılacağı, görseli saran kutu. */
  imageBox?(img: HTMLImageElement): HTMLElement | null;
  /** Rozet için denenecek köşeler (sırayla). Varsayılan: sol üst, sol alt, sağ üst, sağ alt. */
  corners?: BadgeCorner[];
}
