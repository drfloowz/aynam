/** Basit i18n sözlüğü. Dil seçimi Faz 5'te ayarlara bağlanacak. */
const tr = {
  badge: 'Üstümde Gör',
  popupTitle: 'Canlı Deneme',
  minimize: 'Küçült',
  restore: 'Büyüt',
  close: 'Kapat',
  note: 'Görünüm yaklaşıktır, gerçek beden/duruş farklı olabilir.',
  camRequesting: 'Kamera izni bekleniyor…',
  camNeedsPermission: 'Aynam’ın kamerayı kullanabilmesi için bir kez izin vermeniz gerekiyor.',
  camGrant: 'Kameraya izin ver',
  camDenied:
    'Kamera izni reddedilmiş. Chrome ayarlarında (Gizlilik ve güvenlik → Site ayarları → Kamera) Aynam’a izin verip tekrar deneyin.',
  camBlocked:
    'Bu site, sayfa içine yerleştirilen pencerelerde kamera kullanımını engelliyor. Denemeyi ayrı bir küçük pencerede açabilirsiniz.',
  camNotFound: 'Kamera bulunamadı. Bir kameranın bağlı olduğundan emin olun.',
  camBusy: 'Kamera başka bir uygulama tarafından kullanılıyor.',
  camError: 'Kamera açılamadı.',
  retry: 'Tekrar dene',
  openWindow: 'Ayrı pencerede aç',
  frameBlocked: 'Bu site deneme penceresini sayfa içinde açmaya izin vermiyor.',
  paused: 'Pencere küçültüldü, kamera duraklatıldı.',
  noProduct: 'Bir ürün görselindeki “✦ Üstümde Gör” rozetine tıklayın.',
  permTitle: 'Kamera izni',
  permBody:
    'Aynam kamera görüntünüzü yalnızca bilgisayarınızda işler; hiçbir yere göndermez veya kaydetmez. Deneme penceresinin kamerayı açabilmesi için bir kez izin verin.',
  permGranted: 'İzin verildi. Bu pencere kapanıyor…',
  modelLoading: 'Model yükleniyor…',
  modelError: 'Vücut takibi başlatılamadı.',
  noBody: 'Vücut algılanamadı, biraz geri çekil.',
  tooClose: 'Biraz geri çekil; omuzların ve göğsün görünsün.',
  garmentLoading: 'Ürün hazırlanıyor…',
  garmentError: 'Ürün görseli alınamadı.',
} as const;

export type MessageKey = keyof typeof tr;

const en: Record<MessageKey, string> = {
  badge: 'Try On',
  popupTitle: 'Live Try-On',
  minimize: 'Minimize',
  restore: 'Restore',
  close: 'Close',
  note: 'Preview is approximate; real fit and posture may differ.',
  camRequesting: 'Waiting for camera permission…',
  camNeedsPermission: 'Aynam needs your permission once to use the camera.',
  camGrant: 'Allow camera',
  camDenied:
    'Camera permission was denied. Allow Aynam in Chrome settings (Privacy and security → Site settings → Camera) and try again.',
  camBlocked:
    'This site blocks camera use in embedded windows. You can open the try-on in a separate small window.',
  camNotFound: 'No camera found. Make sure a camera is connected.',
  camBusy: 'The camera is being used by another application.',
  camError: 'Could not start the camera.',
  retry: 'Try again',
  openWindow: 'Open in a separate window',
  frameBlocked: 'This site does not allow the try-on window inside the page.',
  paused: 'Window minimized, camera paused.',
  noProduct: 'Click the “✦ Try On” badge on a product image.',
  permTitle: 'Camera permission',
  permBody:
    'Aynam processes your camera image only on your computer; it never sends or stores it. Allow it once so the try-on window can use the camera.',
  permGranted: 'Permission granted. Closing this window…',
  modelLoading: 'Loading model…',
  modelError: 'Body tracking could not start.',
  noBody: 'No body detected, step back a little.',
  tooClose: 'Step back a little so your shoulders and chest are visible.',
  garmentLoading: 'Preparing product…',
  garmentError: 'Could not load the product image.',
};

export type Lang = 'tr' | 'en';
const DICTS: Record<Lang, Record<MessageKey, string>> = { tr, en };

let current: Lang = 'tr';
export function setLang(lang: Lang): void {
  current = lang;
}
export function t(key: MessageKey): string {
  return DICTS[current][key];
}
