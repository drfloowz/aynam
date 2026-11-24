import { classifyGarment, isSupportedCategory, normalizeText } from '@/detectors/category';

describe('normalizeText', () => {
  it('Türkçe karakterleri ASCII yapar ve büyük İ/I doğru küçülür', () => {
    expect(normalizeText('KAPÜŞONLU Sweatshirt – İNCE Örgü')).toBe(
      'kapusonlu sweatshirt ince orgu',
    );
    expect(normalizeText('T-SHIRT')).toBe('t shirt');
  });
});

describe('classifyGarment', () => {
  it.each([
    ['Oversize Kapüşonlu Sweatshirt', 'top'],
    ['Basic Pamuklu Tişört 2li Paket', 'top'],
    ['Kadın Triko Hırka - Bej', 'top'],
    ['Regular Fit Oxford Gömlek', 'top'],
    ['Jean Ceket', 'top'],
    ['DENIM JACKET', 'top'],
    ['Relaxed Fit T-shirt', 'top'],
    ['Eşofman Üstü', 'top'],
    ['Örgü Kazağı', 'top'],
    ['Slim Fit Jean Pantolon', 'bottom'],
    ['Sweat Şort', 'bottom'],
    ['Eşofman Altı', 'bottom'],
    ['Pliseli Midi Etek', 'bottom'],
    ['Gömlek Elbise', 'dress'],
    ['Kemerli Elbise', 'dress'],
    ['Deri Bot', 'shoes'],
    ['Topuklu Ayakkabı', 'shoes'],
    ['Omuz Çantası', 'accessory'],
    ['/tr/erkek/kapusonlu-sweatshirt-p-12345', 'top'],
    ['/kadin-pantolon-x-c70', 'bottom'],
    ['Lacivert ürün', 'unknown'],
    ['', 'unknown'],
  ])('%s → %s', (title, expected) => {
    expect(classifyGarment(title)).toBe(expected);
  });

  it('birden fazla metinde son eşleşme kazanır', () => {
    expect(classifyGarment('Siyah', '/urun/oversize-tisort')).toBe('top');
  });

  it('yalnızca üst giyim ve bilinmeyen desteklenir', () => {
    expect(isSupportedCategory('top')).toBe(true);
    expect(isSupportedCategory('unknown')).toBe(true);
    expect(isSupportedCategory('bottom')).toBe(false);
    expect(isSupportedCategory('shoes')).toBe(false);
  });
});
