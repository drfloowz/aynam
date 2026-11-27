# Aynam ✦

Alışveriş sitelerinde üst giyim ürünlerini kameranızda, canlı olarak üstünüzde görmenizi sağlayan Chrome uzantısı. Sunucu, hesap ya da giriş yok; her şey bilgisayarınızda çalışır.

> Durum: **Faz 3** (vücut takibi + kıyafetin omuz/kalçaya oturtulması, landmark yumuşatma). Arka plan silme, kol/boyun katmanlama ve ışık uyumu Faz 4'te gelecek.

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

| Komut                     | Ne yapar                                                                                                                                                                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`           | `.output/chrome-mv3` klasörüne üretim derlemesi                                                                                                                                                                                                                                                    |
| `npm run dev`             | Otomatik yenilemeli geliştirme modu                                                                                                                                                                                                                                                                |
| `npm run check`           | TypeScript (strict), ESLint, Prettier ve birim testleri                                                                                                                                                                                                                                            |
| `npm run e2e`             | Uzantıyı gerçek Chromium'a yükleyip duman testi yapar. Playwright tarayıcısı kurulu değilse: `npx playwright install chromium` ya da `AYNAM_CHROMIUM=/yol/chromium npm run e2e`                                                                                                                    |
| `npm run e2e:sites`       | Rozet tespitini gerçek alışveriş sitelerinde dener, ekran görüntüsü alır. Bot koruması olan siteler headless tarayıcıyı engeller (aşağıya bakın).                                                                                                                                                  |
| `npm run e2e:tryon`       | Sahte kamera ve sahte mağaza sayfasıyla deneme penceresini uçtan uca test eder: rozet → pencere → canlı kamera → ürün değiştir → küçült (kamera durur) → sürükle → kapat. `AYNAM_NO_PERMISSION=1` ile izin verilmediği durumu dener.                                                               |
| `node tests/e2e/pose.mjs` | Gerçek bir insan pozuyla vücut takibi + bindirme + FPS testi. Telif nedeniyle görseller repoda yok: `AYNAM_FAKE_VIDEO=kamera.y4m AYNAM_GARMENT_IMAGE=urun.jpg` verin (`.y4m` için: `ffmpeg -loop 1 -i foto.jpg -t 1 -r 30 -vf scale=-2:720,pad=1280:720:(ow-iw)/2:0 -pix_fmt yuv420p kamera.y4m`). |
| `npm run harness`         | Dedektörü tek dosyalık bir betik olarak derler (`.output/harness/harness.js`); geliştirici araçları konsoluna yapıştırıp herhangi bir sayfada `window.__aynam.report()` ile neyin neden kabul/ret edildiğini görebilirsiniz.                                                                       |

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

## Deneme penceresi

- Rozete tıklayınca sayfanın sol altında **380×560** px'lik bir pencere açılır. Başlık çubuğundan sürüklenir; konumu hatırlanır. **–** ile küçülür, **×** ile kapanır.
- Pencerenin dış kabuğu sayfada kapalı bir Shadow DOM'dadır. Kamerayı açan içerik ise Aynam'ın kendi sayfasıdır (`tryon.html`, extension origin'li iframe). Bu sayede sitenin CSS'i ve kodu pencereye karışamaz, kamera izni de siteye değil Aynam'a aittir.
- Pencere açıkken başka bir rozete tıklamak ürünü değiştirir.
- **Kamera yalnızca pencere açık ve küçültülmemişken çalışır.** Küçültünce akış durdurulur; kapatınca iframe belgesi yok edilir ve kamera ışığı söner.
- İlk kullanımda sayfa içindeki pencere izin istemini gösteremezse **“Kameraya izin ver”** düğmesi çıkar. Bu düğme izni Aynam'ın küçük bir penceresinde bir kez ister.
- **Kamera izni kurulumda bir kez** ayarlar sayfasından verilir; sonra hiçbir sitede ayrıca sorulmaz. Chrome, başka bir sitenin içine gömülü uzantı çerçevesinde izin istemi göstermediği için izin yalnızca Aynam'ın kendi sayfasında (ayarlar ya da küçük izin penceresi) istenebilir.
- Bazı siteler gömülü çerçevelerde kamerayı `Permissions-Policy` ile yasaklar (ör. LC Waikiki: `camera=(self "https://cc.lcwaikiki.com")`). Bu sitelerde deneme otomatik olarak **ayrı küçük bir Chrome penceresinde** açılır; sonraki rozet tıklamaları aynı pencerede ürünü değiştirir. Sayfa içi pencere sitenin CSP'si yüzünden hiç yüklenemezse **“Ayrı pencerede aç”** düğmesi çıkar.

## Canlı deneme motoru (Faz 3)

1. **Vücut takibi:** MediaPipe Pose Landmarker (lite model, GPU; olmazsa CPU) her kamera karesinde `requestVideoFrameCallback` ile çalışır. Model ve WASM dosyaları pakettedir (`public/models`, `public/mediapipe`); çalışırken hiçbir şey indirilmez.
2. **Dayanaklar:** sol/sağ omuz (11, 12) ve kalça ortası (23, 24). Laptop kamerasında kalçalar genelde kadraj dışında kaldığı için, görünmüyorlarsa omuz çizgisine dik yönde gövde oranıyla tahmin edilir.
3. **Yumuşatma:** üç dayanak noktası One-Euro filtresinden geçer; durgunken titreme bastırılır, hızlı harekette gecikme düşük kalır.
4. **Arka plan silme:** ürün fotoğraflarının çoğu düz stüdyo fonunda çekilir. Kenarlardaki baskın renk fon kabul edilir ve kenarlardan içeri doğru yalnızca ona bağlı benzer pikseller silinir (kıyafetin içindeki fona benzer renkler, ör. beyaz yaka, korunur). Desenli ya da sokak fotoğraflarında fon silinmez.
5. **Kıyafetin dayanakları:** ürün fotoğrafında manken varsa aynı model mankenin omuz/kalçasını bulur, böylece kıyafet bire bir eşlenir. Mankensiz (düz/flat-lay) fotoğrafta dayanaklar silinmiş fonun bıraktığı kıyafet sınırlarından hesaplanır. Mankenli fotoğrafta şimdilik yalnızca gövde bölgesi çizilir (Faz 4'te segmentasyon gelecek).
6. **Kadraj:** kamera görüntüsü kareye yakın pencereyi her zaman tamamen doldurur; zoom yapılmaz. Kişi kenara kayarsa görüntü onu yatayda yumuşakça ortalar. Omuzlar görüntünün alt kısmına düşerse “Biraz geri çekil” uyarısı çıkar.
7. **Çizim:** video karesi ve kıyafet aynı canvas'a, aynı karede çizilir (kayma/gecikme yok). Kıyafet üç noktadan afin dönüşümle ölçeklenir, döndürülür ve eğilir. Sağ üstte FPS göstergesi var; `?debug=1` ile dayanak noktaları da çizilir.

Ölçüm (headless Chromium, sahte 30 FPS kamera, M serisi Mac): model yükleme ~0,3–0,5 sn, ısındıktan sonra 27–31 FPS (kameranın sınırı). Gerçek kamera ve tarayıcıda değerler farklı olabilir.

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
