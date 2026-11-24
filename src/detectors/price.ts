// Not: textContent kelimeleri birleştirir ("2.890,00 TLSiyah"), bu yüzden para biriminden
// sonra harf gelmemesi şartı aranmaz.
const CURRENCY = '(?:₺|TL|TRY|USD|EUR|GBP|\\$|€|£)';
const NUM = '(?:\\d{1,3}(?:[.,\\s\\u00a0\\u202f]\\d{3})+|\\d+)(?:[.,]\\d{1,2})?';

/** "2.190,00 TL", "₺1.299", "$24.99", "29,95 €" gibi fiyat desenleri. */
export const PRICE_RE = new RegExp(`(?:${CURRENCY}\\s?${NUM})|(?:${NUM}\\s?${CURRENCY})`, 'i');

export function containsPrice(text: string): boolean {
  return PRICE_RE.test(text);
}
