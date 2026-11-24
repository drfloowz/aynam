import { classifyGarment, type GarmentCategory } from './category';
import { imageKey } from './image';

export interface PageContext {
  url: string;
  /** Tek bir ürünün detay sayfası mı (JSON-LD Product / og:type=product)? */
  isProductPage: boolean;
  productTitle: string | null;
  /** Ürün sayfasındaki resmî ürün görsellerinin dosya anahtarları. */
  productImageKeys: Set<string>;
  /** Kartta kategori bulunamazsa kullanılacak sayfa düzeyi tahmin. */
  categoryHint: GarmentCategory;
}

interface LdProduct {
  name?: string;
  images: string[];
}

function collectImages(v: unknown, out: string[]): void {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => collectImages(x, out));
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    collectImages(o.url ?? o.contentUrl, out);
  }
}

function findProducts(node: unknown, out: LdProduct[], depth = 0): void {
  if (!node || typeof node !== 'object' || depth > 6) return;
  if (Array.isArray(node)) {
    node.forEach((n) => findProducts(n, out, depth + 1));
    return;
  }
  const o = node as Record<string, unknown>;
  const type = o['@type'];
  const types = Array.isArray(type) ? type : [type];
  if (types.includes('Product') || types.includes('ProductGroup')) {
    const images: string[] = [];
    collectImages(o.image, images);
    out.push({ name: typeof o.name === 'string' ? o.name : undefined, images });
    return;
  }
  for (const key of ['@graph', 'mainEntity', 'itemListElement', 'item']) {
    if (key in o) findProducts(o[key], out, depth + 1);
  }
}

function meta(doc: Document, sel: string): string | null {
  return doc.querySelector<HTMLMetaElement>(sel)?.content?.trim() || null;
}

export function readPageContext(doc: Document): PageContext {
  const products: LdProduct[] = [];
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      findProducts(JSON.parse(s.textContent ?? ''), products);
    } catch {
      // Bozuk JSON-LD'yi yok say.
    }
  }
  const ogType = meta(doc, 'meta[property="og:type"]')?.toLowerCase() ?? '';
  const single = products.length === 1 ? products[0] : undefined;
  const isProductPage = Boolean(single) || ogType.startsWith('product');

  const h1 = doc.querySelector('h1')?.textContent?.trim() ?? '';
  const productTitle = isProductPage
    ? (single?.name ?? meta(doc, 'meta[property="og:title"]') ?? (h1 || null))
    : null;

  const productImageKeys = new Set<string>();
  if (isProductPage) {
    const urls = [...(single?.images ?? [])];
    const og = meta(doc, 'meta[property="og:image"]');
    if (og) urls.push(og);
    for (const u of urls) {
      try {
        const k = imageKey(new URL(u, doc.baseURI).href);
        if (k) productImageKeys.add(k);
      } catch {
        // geçersiz URL
      }
    }
  }

  const url = doc.location?.href ?? '';
  const path = (() => {
    try {
      return decodeURIComponent(new URL(url).pathname);
    } catch {
      return '';
    }
  })();
  const categoryHint = isProductPage
    ? classifyGarment(productTitle, path)
    : classifyGarment(path, h1);

  return { url, isProductPage, productTitle, productImageKeys, categoryHint };
}
