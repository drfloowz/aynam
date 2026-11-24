import { classifyGarment, isSupportedCategory, type GarmentCategory } from './category';
import { bestImageUrl, imageKey } from './image';
import type { PageContext } from './pageContext';
import { containsPrice } from './price';
import type { Candidate, Measure, SiteAdapter } from './types';

export const MIN_WIDTH = 110;
export const MIN_HEIGHT = 140;
/** Bundan uzun alt metinler genelde kombinin tamamını anlatan açıklamalardır (ör. Zara). */
const MAX_ALT_AS_TITLE = 80;
const MIN_RATIO = 0.85; // yükseklik / genişlik
const MAX_RATIO = 2.4;
const MAX_CARD_DEPTH = 8;
const MAX_CARD_TEXT = 2500;
const MAX_CARD_IMAGES = 12;

const EXCLUDED_ANCESTORS =
  'header, nav, footer, [role="banner"], [role="navigation"], [role="contentinfo"], aynam-badge, aynam-root';

export const domMeasure: Measure = (el) => {
  const r = el.getBoundingClientRect();
  return { width: r.width, height: r.height };
};

/** Görselden yukarı çıkarak fiyat içeren en yakın kartı bulur. */
export function findCard(img: HTMLImageElement): Element | null {
  let el: Element | null = img.parentElement;
  for (let depth = 0; el && depth < MAX_CARD_DEPTH; depth++, el = el.parentElement) {
    if (el === img.ownerDocument.body) return null;
    const text = el.textContent ?? '';
    if (text.length > MAX_CARD_TEXT) return null;
    if (el.getElementsByTagName('img').length > MAX_CARD_IMAGES) return null;
    if (containsPrice(text)) return el;
  }
  return null;
}

function clean(s: string | null | undefined): string {
  return (s ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
}

const TITLE_SELECTORS =
  'h1, h2, h3, h4, [itemprop="name"], [class*="name" i], [class*="title" i], [data-testid*="name" i], [data-testid*="title" i]';

export function findTitle(img: HTMLImageElement, card: Element | null): string {
  const link = img.closest('a[href]');
  const alt = clean(img.alt);
  const shortAlt = alt.length <= MAX_ALT_AS_TITLE ? alt : '';
  const candidates = [
    shortAlt,
    link?.getAttribute('title'),
    link?.getAttribute('aria-label'),
    card?.querySelector(TITLE_SELECTORS)?.textContent,
    img.title,
    alt,
  ];
  for (const c of candidates) {
    const t = clean(c);
    if (t.length >= 3) return t;
  }
  return '';
}

function linkPath(img: HTMLImageElement, card: Element | null): string {
  const a = img.closest('a[href]') ?? card?.querySelector('a[href]');
  const href = a?.getAttribute('href');
  if (!href) return '';
  try {
    return decodeURIComponent(new URL(href, img.ownerDocument.baseURI).pathname);
  } catch {
    return '';
  }
}

export interface EvaluateOptions {
  measure?: Measure;
  adapter?: SiteAdapter;
}

export type Rejection =
  'excluded' | 'too-small' | 'bad-ratio' | 'no-url' | 'low-score' | 'unsupported-category';

export type EvaluateResult =
  { ok: true; candidate: Candidate } | { ok: false; reason: Rejection; category?: GarmentCategory };

/** Bir görselin "denenebilir üst giyim ürünü" olup olmadığına karar verir. */
export function evaluateImage(
  img: HTMLImageElement,
  ctx: PageContext,
  { measure = domMeasure, adapter }: EvaluateOptions = {},
): EvaluateResult {
  if (adapter?.exclude?.(img) || img.closest(EXCLUDED_ANCESTORS)) {
    return { ok: false, reason: 'excluded' };
  }
  const { width, height } = measure(img);
  if (width < MIN_WIDTH || height < MIN_HEIGHT) return { ok: false, reason: 'too-small' };
  const ratio = height / width;
  if (ratio < MIN_RATIO || ratio > MAX_RATIO) return { ok: false, reason: 'bad-ratio' };

  const imageUrl = adapter?.imageUrl?.(img) ?? bestImageUrl(img);
  if (!imageUrl) return { ok: false, reason: 'no-url' };

  const reasons: string[] = [];
  let score = 0;
  const card = adapter?.findCard ? adapter.findCard(img) : findCard(img);
  if (card) {
    score += 2;
    reasons.push('price');
  }
  if (img.closest('a[href]')) {
    score += 1;
    reasons.push('link');
  }

  let title = adapter?.title?.(img, card) ?? findTitle(img, card);
  const isMainProductImage =
    ctx.isProductPage &&
    !card &&
    (ctx.productImageKeys.has(imageKey(imageUrl)) || (width >= 280 && height >= 320));
  if (isMainProductImage) {
    score += 3;
    reasons.push('product-page');
    title = ctx.productTitle ?? title;
  }

  let category = classifyGarment(title, linkPath(img, card));
  if (category !== 'unknown') {
    score += 1;
    reasons.push(`category:${category}`);
  } else {
    category = ctx.categoryHint;
  }

  if (score < 2) return { ok: false, reason: 'low-score', category };
  if (!isSupportedCategory(category)) {
    return { ok: false, reason: 'unsupported-category', category };
  }
  return { ok: true, candidate: { img, imageUrl, title, category, card, score, reasons } };
}
