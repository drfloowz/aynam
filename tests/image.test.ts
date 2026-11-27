import { bestImageUrl, imageKey, isPlaceholderUrl, largestFromSrcset } from '@/detectors/image';

describe('largestFromSrcset', () => {
  it('en büyük w tanımlayıcısını seçer', () => {
    expect(largestFromSrcset('a.jpg 300w, b.jpg 1200w, c.jpg 600w')).toBe('b.jpg');
  });
  it('x tanımlayıcılarını destekler', () => {
    expect(largestFromSrcset('a.jpg 1x, b.jpg 2x')).toBe('b.jpg');
  });
  it('virgül içeren URLleri bölmez', () => {
    expect(
      largestFromSrcset(
        'https://cdn.x.com/w_300,h_400/a.jpg 300w, https://cdn.x.com/w_900,h_1200/a.jpg 900w',
      ),
    ).toBe('https://cdn.x.com/w_900,h_1200/a.jpg');
  });
  it('boşsa null', () => expect(largestFromSrcset('')).toBeNull());
});

describe('bestImageUrl', () => {
  it('picture/source içindeki en büyük görseli mutlak URL olarak döner', () => {
    document.body.innerHTML = `
      <picture>
        <source srcset="/img/k-480.webp 480w, /img/k-1080.webp 1080w">
        <img src="/img/k-480.jpg" alt="Kazak">
      </picture>`;
    const img = document.querySelector('img')!;
    expect(bestImageUrl(img)).toMatch(/\/img\/k-1080\.webp$/);
  });

  it('placeholder src yerine data-src kullanır', () => {
    document.body.innerHTML = `<img src="data:image/gif;base64,R0lGOD" data-src="https://cdn.x.com/p.jpg">`;
    expect(bestImageUrl(document.querySelector('img')!)).toBe('https://cdn.x.com/p.jpg');
  });

  it('kullanılabilir adres yoksa null', () => {
    document.body.innerHTML = `<img src="/static/blank.gif">`;
    expect(bestImageUrl(document.querySelector('img')!)).toBeNull();
  });
});

describe('yardımcılar', () => {
  it('imageKey dosya adını uzantısız verir', () => {
    expect(imageKey('https://cdn.x.com/a/b/Urun_123.JPG?w=400')).toBe('urun_123');
  });
  it('isPlaceholderUrl', () => {
    expect(isPlaceholderUrl('https://x.com/spacer.gif')).toBe(true);
    expect(isPlaceholderUrl('https://x.com/kazak.jpg')).toBe(false);
    expect(
      isPlaceholderUrl(
        'https://static.zara.net/stdstatic/10.22.0/images/transparent-background.png',
      ),
    ).toBe(true);
    expect(isPlaceholderUrl('https://cdn.x.com/lazy-load.svg?v=2')).toBe(true);
    expect(isPlaceholderUrl('https://cdn.x.com/urun-lazy-kazak.jpg')).toBe(false);
  });
});
