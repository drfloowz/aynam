import { containsPrice } from '@/detectors/price';

describe('containsPrice', () => {
  it.each([
    '2.190,00 TL',
    '1.299 TL',
    '₺899,99',
    '₺ 1.299',
    '$24.99',
    '29,95 €',
    'EUR 49',
    '349,90TL',
    'Fiyat: 1 299,00 TRY',
    'REGULAR FIT CEKET2.890,00 TLSiyah',
  ])('fiyat bulur: %s', (s) => expect(containsPrice(s)).toBe(true));

  it.each(['Atlet', '2 adet', 'Yeni sezon 2025', 'TL bazında', 'Beden: 38'])(
    'fiyat değil: %s',
    (s) => expect(containsPrice(s)).toBe(false),
  );
});
