// Test amaçlı: dedektör + rozetleri extension API'leri olmadan bir sayfaya enjekte eder.
// Bot korumalı siteleri gerçek tarayıcıda denetlemek için kullanılır.
import { adapterFor } from '@/detectors/adapters';
import { evaluateImage } from '@/detectors/generic';
import { readPageContext } from '@/detectors/pageContext';
import { Scanner } from '@/content/scanner';

declare global {
  interface Window {
    __aynam?: { scanner: Scanner; selections: unknown[]; report: () => unknown };
  }
}

window.__aynam?.scanner.stop();
const selections: unknown[] = [];
const scanner = new Scanner(document, {
  adapter: adapterFor(location.hostname),
  label: 'Üstümde Gör',
  onSelect: (c) => selections.push({ title: c.title, url: c.imageUrl, category: c.category }),
});
scanner.start();

function report() {
  const ctx = readPageContext(document);
  const adapter = adapterFor(location.hostname);
  const rows = [...document.images]
    .filter((img) => {
      const r = img.getBoundingClientRect();
      return r.width >= 100 && r.bottom > 0 && r.top < innerHeight;
    })
    .map((img) => {
      const res = evaluateImage(img, ctx, { adapter });
      const r = img.getBoundingClientRect();
      return {
        size: `${Math.round(r.width)}x${Math.round(r.height)}`,
        ok: res.ok,
        why: res.ok ? res.candidate.reasons.join(',') : res.reason,
        cat: res.ok ? res.candidate.category : res.category,
        title: res.ok ? res.candidate.title.slice(0, 50) : img.alt.slice(0, 50),
      };
    });
  return {
    badges: document.querySelectorAll('aynam-badge').length,
    ctx: { pdp: ctx.isProductPage, hint: ctx.categoryHint, title: ctx.productTitle },
    rows,
  };
}

window.__aynam = { scanner, selections, report };
