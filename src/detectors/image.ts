const LAZY_ATTRS = ['data-src', 'data-original', 'data-lazy-src', 'data-lazy', 'data-zoom-image'];

interface SrcCandidate {
  url: string;
  score: number;
}

/** "a.jpg 300w, b.jpg 600w" ya da "a.jpg 1x, b.jpg 2x" içinden en büyüğünü seçer. */
export function largestFromSrcset(srcset: string | null | undefined): string | null {
  if (!srcset) return null;
  let best: SrcCandidate | null = null;
  // URL'ler virgül içerebilir (ör. Zara/Cloudinary); "boşluk + tanımlayıcı + virgül" ile böl.
  const parts = srcset.split(/,\s+(?=\S)/);
  for (const part of parts) {
    const [url, desc] = part.trim().split(/\s+/);
    if (!url) continue;
    let score = 1;
    const m = desc?.match(/^(\d+(?:\.\d+)?)([wx])$/);
    if (m?.[1]) score = m[2] === 'w' ? Number(m[1]) : Number(m[1]) * 1000;
    if (!best || score > best.score) best = { url, score };
  }
  return best?.url ?? null;
}

export function isPlaceholderUrl(url: string): boolean {
  return (
    url.startsWith('data:') ||
    url.startsWith('blob:') ||
    // ör. blank.gif, spacer.png, Zara: transparent-background.png
    /(?:^|[/_.-])(?:blank|spacer|placeholder|transparent|pixel|loading|lazy)[\w-]*\.(?:gif|png|svg)(?:$|[?#])/i.test(
      url,
    )
  );
}

function absolute(url: string, base: string): string | null {
  try {
    const u = new URL(url, base);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

/** Bir <img> için kullanılabilir en yüksek çözünürlüklü görsel adresi. */
export function bestImageUrl(img: HTMLImageElement): string | null {
  const base = img.ownerDocument.baseURI;
  const picture = img.parentElement?.tagName === 'PICTURE' ? img.parentElement : null;
  const sources: Array<string | null> = [largestFromSrcset(img.getAttribute('srcset'))];
  if (picture) {
    for (const s of picture.querySelectorAll('source')) {
      sources.push(largestFromSrcset(s.getAttribute('srcset')));
    }
  }
  sources.push(img.currentSrc, img.getAttribute('src'));
  for (const attr of LAZY_ATTRS) sources.push(img.getAttribute(attr));
  for (const s of sources) {
    if (!s || isPlaceholderUrl(s)) continue;
    const abs = absolute(s, base);
    if (abs) return abs;
  }
  return null;
}

/** Dosya adı karşılaştırması için: yolun son parçası, uzantısız. */
export function imageKey(url: string): string {
  try {
    const last = new URL(url).pathname.split('/').filter(Boolean).pop() ?? '';
    return last.replace(/\.(jpe?g|png|webp|avif|gif)$/i, '').toLowerCase();
  } catch {
    return '';
  }
}
