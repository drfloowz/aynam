# Aynam ✦

Alışveriş sitelerinde üst giyim ürünlerini kameranızda, canlı olarak üstünüzde görmenizi sağlayan Chrome uzantısı. Sunucu, hesap ya da giriş yok; her şey bilgisayarınızda çalışır.

> Durum: **Faz 0** (iskelet). Rozet, kamera ve deneme motoru sonraki fazlarda gelecek.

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

| Komut           | Ne yapar                                                                                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build` | `.output/chrome-mv3` klasörüne üretim derlemesi                                                                                                                                 |
| `npm run dev`   | Otomatik yenilemeli geliştirme modu                                                                                                                                             |
| `npm run check` | TypeScript (strict), ESLint, Prettier ve birim testleri                                                                                                                         |
| `npm run e2e`   | Uzantıyı gerçek Chromium'a yükleyip duman testi yapar. Playwright tarayıcısı kurulu değilse: `npx playwright install chromium` ya da `AYNAM_CHROMIUM=/yol/chromium npm run e2e` |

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

## Not

Görünüm yaklaşıktır, gerçek beden ve duruş farklı olabilir.
