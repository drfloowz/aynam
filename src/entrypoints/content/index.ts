import { adapterFor } from '@/detectors/adapters';
import { t } from '@/shared/i18n';
import type { AynamMessage, GarmentSelection } from '@/shared/messages';
import { Scanner } from '@/content/scanner';
import { TryOnPopup } from '@/content/popup';
import { cameraAllowedByPolicy } from '@/ui/camera';

export default defineContentScript({
  // Manifeste yazılmaz; izin verilince background tarafından kaydedilir.
  registration: 'runtime',
  main(ctx) {
    // İkon tıklamasıyla aynı sekmeye ikinci kez enjekte edilmesini önle.
    const flag = '__aynamLoaded';
    const w = window as unknown as Record<string, unknown>;
    if (w[flag]) return;
    w[flag] = true;

    // Uzantı yenilenince/kaldırılınca açık sekmelerdeki eski script "yetim" kalır ve
    // browser.runtime çağrıları senkron hata fırlatır ("Extension context invalidated").
    const send = (msg: AynamMessage) => {
      if (ctx.isInvalid) return;
      try {
        browser.runtime.sendMessage(msg).catch(() => undefined);
      } catch {
        void ctx.isInvalid; // onInvalidated'ı tetikler
      }
    };
    const popup = new TryOnPopup(browser.runtime.getURL('/tryon.html'), send);
    // Deneme ayrı pencereye taşındıysa sonraki seçimler o pencereye gider.
    let windowMode = false;

    const onMessage = (msg: AynamMessage) => {
      if (msg.type === 'tryon-moved-to-window' && msg.sid === popup.sid) windowMode = true;
      popup.handleMessage(msg);
    };
    browser.runtime.onMessage.addListener(onMessage);

    const scanner = new Scanner(document, {
      adapter: adapterFor(location.hostname),
      label: t('badge'),
      onSelect: (c) => {
        if (ctx.isInvalid) return; // eski rozetler zaten kaldırılıyor
        const selection: GarmentSelection = {
          imageUrl: c.imageUrl,
          title: c.title,
          category: c.category,
          pageUrl: location.href,
        };
        // Site kamerayı kendi sayfasında bile yasaklıyorsa (ör. `Permissions-Policy: camera=()`),
        // sayfa içi pencere de kamera açamaz: doğrudan ayrı pencereyi aç.
        if (!windowMode && !cameraAllowedByPolicy(document)) windowMode = true;
        if (windowMode) send({ type: 'open-tryon-window', sid: popup.sid, selection });
        else popup.open(selection);
      },
    });
    scanner.start();
    // Geçersizliği düzenli kontrol et: eski rozetler ve pencere sayfadan temizlensin.
    ctx.setInterval(() => void ctx.isInvalid, 2000);

    ctx.onInvalidated(() => {
      scanner.stop();
      popup.close();
      browser.runtime.onMessage.removeListener(onMessage);
      w[flag] = false;
    });
  },
});
