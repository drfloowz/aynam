# Aynam ✦

Alışveriş sitelerinde üst giyim ürünlerini kameranızda, canlı olarak üstünüzde görmenizi sağlayan Chrome uzantısı. Sunucu, hesap ya da giriş yok; her şey bilgisayarınızda çalışır.

> Durum: **Faz 1** (ürün görseli tespiti + “✦ Üstümde Gör” rozeti). Rozete tıklamak şimdilik seçimi kaydeder; deneme penceresi Faz 2'de gelecek.

## Gizlilik

- Kamera görüntüsü ve vücut verileri (iskelet noktaları, maskeler) **hiçbir yere gönderilmez ve kaydedilmez**. Tüm işlem tarayıcınızın içinde, cihazınızda yapılır.
- İnternet yalnızca denemek istediğiniz ürün görselini indirmek için kullanılır.
- Kamera yalnızca deneme penceresi açıkken çalışır. Pencere kapanınca akış tamamen durur.
- Kamera izni alışveriş sitesine değil **Aynam'a** verilir, çünkü deneme penceresi Aynam'ın kendi sayfasıdır (gömülü iframe).
- Uzaktan kod, `eval` ya da çalışma anında model indirme yoktur. Tüm modeller pakete dahildir.

## İzinler

| İzin                            | Neden                                                                                                                                                                                                                                                    |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                       | Ayarlar                                                                                                                                                                                                                                                  |
| `activeTab`, `scripting`        | İzin vermeden de araç çubuğundaki ikona tıklayarak o sekmede kullanabilmek için                                                                                                                                                                          |
| `<all_urls>` (**isteğe bağlı**) | Rozetlerin sitelerde kendiliğinden çıkması ve ürün görsellerinin farklı sunuculardan (CDN) alınabilmesi için. Kurulumda istenmez; açılan ayarlar sayfasındaki **“Tüm sitelerde etkinleştir”** düğmesiyle siz verirsiniz, aynı yerden geri alabilirsiniz. |

## Kurulum (geliştirme)

Gereksinimler: Node 20+ ve npm.

```bash
npm install
npm run build
```

Ardından Chrome'da:

1. `chrome://extensions` adresini açın.
2. Sağ üstten **Geliştirici modu**nu açın.
3. **Paketlenmemiş öğe yükle**'ye tıklayın ve `.output/chrome-mv3` klasörünü seçin.
4. Açılan ayarlar sayfasında **Tüm sitelerde etkinleştir**'e tıklayın.

Kodu değiştirdikten sonra `npm run build` çalıştırın ve `chrome://extensions` sayfasında Aynam kartındaki ↻ simgesine basın. `npm run dev` ise otomatik yenilemeli ayrı bir Chrome penceresi açar.

## Komutlar

| Komut               | Ne yapar                                                                                                                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`     | `.output/chrome-mv3` klasörüne üretim derlemesi                                                                                                                                                                              |
| `npm run dev`       | Otomatik yenilemeli geliştirme modu                                                                                                                                                                                          |
| `npm run check`     | TypeScript (strict), ESLint, Prettier ve birim testleri                                                                                                                                                                      |
| `npm run e2e`       | Uzantıyı gerçek Chromium'a yükleyip duman testi yapar. Playwright tarayıcısı kurulu değilse: `npx playwright install chromium` ya da `AYNAM_CHROMIUM=/yol/chromium npm run e2e`                                              |
| `npm run e2e:sites` | Rozet tespitini gerçek alışveriş sitelerinde dener, ekran görüntüsü alır. Bot koruması olan siteler headless tarayıcıyı engeller (aşağıya bakın).                                                                            |
| `npm run harness`   | Dedektörü tek dosyalık bir betik olarak derler (`.output/harness/harness.js`); geliştirici araçları konsoluna yapıştırıp herhangi bir sayfada `window.__aynam.report()` ile neyin neden kabul/ret edildiğini görebilirsiniz. |

## Mimari

```
src/
├─ entrypoints/
│  ├─ background.ts   service worker: izin/kayıt, görsel fetch (Faz 1+)
│  ├─ content/        ürün tespiti, rozet, popup kabuğu (Shadow DOM)
│  ├─ tryon/          deneme penceresi: kamera + motor (extension-origin iframe)
│  └─ options/        ayarlar ve izin sayfası
├─ engine/            pose, segmentasyon, kıyafet oturtma, WebGL renderer, filtreler
├─ detectors/         genel ürün görseli dedektörü + site adapter'ları
├─ ui/                ortak React bileşenleri, stiller
└─ shared/            tipler, mesaj protokolü, storage
tests/                birim testleri (Vitest) ve e2e duman testi
```

**Neden iframe?** Kamera sayfanın içinde açılsaydı Chrome izni alışveriş sitesine verirdi. Ayrıca bazı siteler kamerayı tamamen engelliyor, sitenin güvenlik kuralları (CSP) da modellerin ve worker'ların yüklenmesini zorlaştırırdı. Deneme penceresi Aynam'ın kendi sayfası olduğu için bu sorunların hiçbiri yaşanmaz.

**Mankenli ürün fotoğrafları:** Modelli fotoğraflardan yalnızca kıyafeti ayırmak için bir kıyafet ayrıştırma (clothes parsing) modeli kullanılacak. Bu işlem ürün başına **bir kez** yapılıp önbelleğe alınır. Saniyede 24+ kare gereken canlı kısım yalnızca vücut takibi ve çizimdir; o da tarayıcıda GPU ile rahat çalışır.

## Ürün görseli tespiti

Her görsel yalnızca ekrana yaklaştığında değerlendirilir (IntersectionObserver). Yeni yüklenen ürünler (sonsuz kaydırma, SPA geçişleri) MutationObserver ile yakalanır.

1. **Boyut ve oran:** en az 110×140 px, dikey ya da kareye yakın. Header, nav ve footer içindekiler atlanır.
2. **Ürün kartı:** görselden yukarı doğru fiyat deseni (“2.190,00 TL”, “₺899”, “$24.99” …) içeren en yakın kart aranır.
3. **Ürün sayfası:** JSON-LD `Product` / `og:type=product` varsa ana galeri görselleri kabul edilir, başlık ürün adından alınır.
4. **Kategori:** başlık ve link adresinden (Türkçe + İngilizce). Ürün adlarında asıl isim sonda olduğu için son eşleşen kelime kazanır (“Jean Ceket” → üst, “Sweat Şort” → alt). MVP'de yalnızca **üst giyim** (ve kategorisi anlaşılamayanlar) rozet alır.
5. **Rozet yeri:** sol üst köşe. Sitenin kendi etiketleriyle çakışırsa sıradaki köşeye geçer. Site adapter'ı köşe sırasını değiştirebilir (ör. Trendyol'da etiketler görselin içine basılı olduğu için sol alt).

Site-özel ayarlar `src/detectors/adapters/` altında. Eşleşen adapter yoksa genel dedektör tek başına çalışır.

### Test edilen siteler (Faz 1)

| Site          | Nasıl                                       | Sonuç                                                                                          |
| ------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Amazon.com.tr | `npm run e2e:sites` (uzantı yüklü Chromium) | “erkek sweatshirt”: 20 rozet, “erkek pantolon”: 0 rozet                                        |
| Trendyol      | Uygulama içi tarayıcı + harness             | Arama sonuçlarında doğru başlık/kategori; görsele basılı etiketler nedeniyle adapter eklendi   |
| H&M           | Uygulama içi tarayıcı + harness             | Gömlek listesi 4/4; tıklama sayfayı değiştirmedi, 1536 px görsel adresi alındı                 |
| Zara          | Uygulama içi tarayıcı + harness             | 1440 px genişlikte rozetler çıkıyor; uzun açıklayıcı alt metinler yerine ürün adı kullanılıyor |
| LC Waikiki    | Uygulama içi tarayıcı + harness             | Ürün sayfası (JSON-LD) ve kombin önerileri: ceket ✓, şort-etek/çizme/çanta ✗                   |
| Hepsiburada   | Uygulama içi tarayıcı + harness             | Arama sonuçları 8/8; sonsuz kaydırmada yeni ürünlere rozet eklendi                             |

Trendyol, Zara, H&M, LC Waikiki ve Hepsiburada headless otomasyon tarayıcısını güvenlik sayfasıyla engelliyor. Bu sitelerde testler normal bir tarayıcıda dedektörün enjekte edilmesiyle yapıldı. Uzantının kendisi bu sitelerde sizin Chrome'unuzda henüz denenmedi.

## Not

Görünüm yaklaşıktır, gerçek beden ve duruş farklı olabilir.
