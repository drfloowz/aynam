import { useEffect, useState } from 'react';
import { ALL_SITES } from '@/shared/messages';
import { hasAllSitesPermission } from '@/shared/registration';
import { cameraPermission, stopStream, type PermissionStateLike } from '@/ui/camera';

export function OptionsApp() {
  const [granted, setGranted] = useState<boolean | null>(null);

  const [camera, setCamera] = useState<PermissionStateLike | null>(null);

  useEffect(() => {
    void hasAllSitesPermission().then(setGranted);
    void cameraPermission().then(setCamera);
  }, []);

  // Kamera izni Aynam adına (extension origin) burada bir kez alınır; sonra tüm sitelerde
  // deneme penceresi istem göstermeden kamerayı açabilir. Kamera yalnızca bir an açılıp kapatılır.
  const requestCamera = async () => {
    try {
      stopStream(await navigator.mediaDevices.getUserMedia({ video: true, audio: false }));
    } catch {
      // Sonuç aşağıdaki izin durumundan okunur.
    }
    setCamera(await cameraPermission());
  };

  const request = async () => {
    // Kullanıcı tıklamasıyla istenmeli (Chrome kuralı).
    setGranted(await browser.permissions.request(ALL_SITES));
  };

  const revoke = async () => {
    await browser.permissions.remove(ALL_SITES);
    setGranted(false);
  };

  return (
    <main className="mx-auto max-w-xl p-8 font-sans text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <h1 className="text-2xl font-semibold">Aynam ✦</h1>
      <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
        Kamera görüntünüz ve vücut verileriniz bilgisayarınızdan hiçbir yere gönderilmez.
      </p>
      <section className="mt-6 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="font-medium">Sitelerde rozet göster</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Ürün görsellerinde “Üstümde Gör” rozetinin çıkması ve görsellerin farklı sunuculardan
          alınabilmesi için Aynam’ın sitelere erişmesi gerekir. İzin vermezseniz yalnızca araç
          çubuğundaki Aynam ikonuna tıkladığınız sekmede çalışır.
        </p>
        <div className="mt-3">
          {granted === null ? null : granted ? (
            <button className="rounded-lg border px-3 py-1.5 text-sm" onClick={revoke}>
              İzin verildi · Geri al
            </button>
          ) : (
            <button
              className="rounded-lg bg-neutral-900 px-3 py-1.5 text-sm text-white dark:bg-white dark:text-neutral-900"
              onClick={request}
            >
              Tüm sitelerde etkinleştir
            </button>
          )}
        </div>
      </section>
      <section className="mt-4 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800">
        <h2 className="font-medium">Kamera</h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Deneme penceresi kamerayı Aynam adına kullanır. Bir kez burada izin verdiğinizde her
          sitede ayrıca sorulmaz. Görüntü yalnızca bilgisayarınızda işlenir.
        </p>
        <div className="mt-3 text-sm">
          {camera === 'granted' ? (
            <span className="text-emerald-600 dark:text-emerald-400">✓ Kamera izni verildi</span>
          ) : camera === 'denied' ? (
            <span className="text-red-600 dark:text-red-400">
              Kamera izni reddedilmiş. Adres çubuğunun solundaki site ayarları simgesinden kameraya
              izin verip sayfayı yenileyin.
            </span>
          ) : camera === null ? null : (
            <button
              className="rounded-lg bg-neutral-900 px-3 py-1.5 text-white dark:bg-white dark:text-neutral-900"
              onClick={requestCamera}
            >
              Kameraya izin ver
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
