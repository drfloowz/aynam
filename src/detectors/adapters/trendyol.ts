import type { SiteAdapter } from '../types';

/**
 * Trendyol: "EN ÇOK SATAN", "AVANTAJLI ÜRÜN" gibi rozetler ürün görselinin içine
 * basılı geliyor (DOM'da ayrı eleman yok), bu yüzden sol üst yerine sol alt tercih edilir.
 * Sol alttaki "Sponsorlu" etiketi DOM'da olduğundan çakışma kontrolü onu yakalar.
 */
export const trendyol: SiteAdapter = {
  id: 'trendyol',
  matches: (host) => host === 'trendyol.com' || host.endsWith('.trendyol.com'),
  corners: ['bottom-left', 'top-left', 'bottom-right'],
};
