import { evaluateImage } from '@/detectors/generic';
import { readPageContext } from '@/detectors/pageContext';
import type { Measure, SiteAdapter } from '@/detectors/types';

// happy-dom layout hesaplamaz; boyutları data-w / data-h ile veriyoruz.
const measure: Measure = (el) => ({
  width: Number(el.getAttribute('data-w') ?? 300),
  height: Number(el.getAttribute('data-h') ?? 400),
});

function card(title: string, price = '1.299,99 TL', imgAttrs = '') {
  return `
    <div class="product-card">
      <a href="/urun/${encodeURIComponent(title)}">
        <img src="https://cdn.shop.com/${title.length}.jpg" alt="${title}" ${imgAttrs}>
      </a>
      <div class="product-name">${title}</div>
      <span class="price">${price}</span>
    </div>`;
}

function setup(html: string) {
  document.head.innerHTML = '';
  document.body.innerHTML = html;
  return readPageContext(document);
}

describe('evaluateImage — liste sayfası', () => {
  it('fiyatlı kartta üst giyimi kabul eder', () => {
    const ctx = setup(card('Kapüşonlu Sweatshirt'));
    const res = evaluateImage(document.querySelector('img')!, ctx, { measure });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.candidate.category).toBe('top');
      expect(res.candidate.title).toBe('Kapüşonlu Sweatshirt');
      expect(res.candidate.reasons).toContain('price');
    }
  });

  it('alt giyimi reddeder', () => {
    const ctx = setup(card('Wide Leg Jean Pantolon'));
    const res = evaluateImage(document.querySelector('img')!, ctx, { measure });
    expect(res).toMatchObject({ ok: false, reason: 'unsupported-category', category: 'bottom' });
  });

  it('kategori bilinmiyorsa rozet gösterir', () => {
    const ctx = setup(card('Lacivert Basic'));
    const res = evaluateImage(document.querySelector('img')!, ctx, { measure });
    expect(res.ok && res.candidate.category).toBe('unknown');
  });

  it('küçük ve yatay görselleri reddeder', () => {
    const ctx = setup(card('Tişört', '99 TL', 'data-w="80" data-h="100"'));
    expect(evaluateImage(document.querySelector('img')!, ctx, { measure })).toMatchObject({
      reason: 'too-small',
    });
    setup(card('Tişört', '99 TL', 'data-w="900" data-h="300"'));
    expect(evaluateImage(document.querySelector('img')!, ctx, { measure })).toMatchObject({
      reason: 'bad-ratio',
    });
  });

  it('header/nav içindeki görselleri yok sayar', () => {
    const ctx = setup(`<header>${card('Gömlek')}</header>`);
    expect(evaluateImage(document.querySelector('img')!, ctx, { measure })).toMatchObject({
      reason: 'excluded',
    });
  });

  it('fiyat ve link yoksa (ör. banner) reddeder', () => {
    const ctx = setup(
      `<section><img src="https://cdn.shop.com/kampanya.jpg" alt="Yeni Sezon"></section>`,
    );
    expect(evaluateImage(document.querySelector('img')!, ctx, { measure })).toMatchObject({
      reason: 'low-score',
    });
  });

  it('kartta kategori yoksa sayfa başlığı/URL kategorisine düşer', () => {
    const ctx = setup(`<h1>Kadın Pantolon</h1>${card('Model 2231')}`);
    const res = evaluateImage(document.querySelector('img')!, ctx, { measure });
    expect(res).toMatchObject({ ok: false, category: 'bottom' });
  });
});

describe('başlık seçimi', () => {
  it('uzun açıklayıcı alt metin yerine kartın ürün adını kullanır', () => {
    const longAlt =
      'Siyah tişört, elastik belli ve ayarlanabilir bağcıklı siyah pantolon ile beyaz tabanlı spor ayakkabılardan oluşan takım.';
    const ctx = setup(`
      <article><a href="/p/1"><img src="https://cdn.shop.com/1.jpg" alt="${longAlt}"></a>
      <h2 class="product-name">BASIC TİŞÖRT</h2><span>2.890,00 TL</span></article>`);
    const res = evaluateImage(document.querySelector('img')!, ctx, { measure });
    expect(res.ok && res.candidate.title).toBe('BASIC TİŞÖRT');
  });
});

describe('evaluateImage — ürün detay sayfası', () => {
  it('JSON-LD Product ile ana görseli kabul eder ve ürün adını kullanır', () => {
    const ctx = setup(`
      <script type="application/ld+json">
        {"@context":"https://schema.org","@type":"Product","name":"Yün Karışımlı Hırka",
         "image":["https://cdn.shop.com/p/hirka-1.jpg"]}
      </script>
      <h1>Yün Karışımlı Hırka</h1>
      <div class="gallery"><img src="https://cdn.shop.com/p/hirka-1.jpg" data-w="500" data-h="700"></div>
      <div class="buy"><span>2.499 TL</span></div>`);
    expect(ctx.isProductPage).toBe(true);
    const res = evaluateImage(document.querySelector('img')!, ctx, { measure });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.candidate.title).toBe('Yün Karışımlı Hırka');
      expect(res.candidate.reasons).toContain('product-page');
    }
  });

  it('ürün sayfası alt giyimse rozet yok', () => {
    const ctx = setup(`
      <meta property="og:type" content="product">
      <meta property="og:title" content="Kargo Pantolon">
      <img src="https://cdn.shop.com/p/pant.jpg" data-w="500" data-h="700">`);
    expect(evaluateImage(document.querySelector('img')!, ctx, { measure })).toMatchObject({
      ok: false,
      reason: 'unsupported-category',
    });
  });

  it('birden fazla Product içeren JSON-LD ürün sayfası sayılmaz', () => {
    const ctx = setup(`
      <script type="application/ld+json">
        [{"@type":"Product","name":"A"},{"@type":"Product","name":"B"}]
      </script>`);
    expect(ctx.isProductPage).toBe(false);
  });

  it('bozuk JSON-LD hata fırlatmaz', () => {
    expect(() => setup(`<script type="application/ld+json">{bozuk</script>`)).not.toThrow();
  });
});

describe('adapter', () => {
  it('adapter başlık ve hariç tutma kurallarını uygular', () => {
    const ctx = setup(card('x') + `<img class="logo" src="https://cdn.shop.com/logo.jpg">`);
    const adapter: SiteAdapter = {
      id: 'test',
      matches: () => true,
      title: () => 'Adapter Ceket',
      exclude: (img) => img.classList.contains('logo'),
    };
    const [first, logo] = document.querySelectorAll('img');
    const res = evaluateImage(first!, ctx, { measure, adapter });
    expect(res.ok && res.candidate.title).toBe('Adapter Ceket');
    expect(evaluateImage(logo!, ctx, { measure, adapter })).toMatchObject({ reason: 'excluded' });
  });
});
