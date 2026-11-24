import { adapterFor } from '@/detectors/adapters';
import type { AynamMessage } from '@/shared/messages';
import { Scanner } from '@/content/scanner';

export default defineContentScript({
  // Manifeste yazılmaz; izin verilince background tarafından kaydedilir.
  registration: 'runtime',
  main(ctx) {
    // İkon tıklamasıyla aynı sekmeye ikinci kez enjekte edilmesini önle.
    const flag = '__aynamLoaded';
    const w = window as unknown as Record<string, unknown>;
    if (w[flag]) return;
    w[flag] = true;

    const scanner = new Scanner(document, {
      adapter: adapterFor(location.hostname),
      label: 'Üstümde Gör',
      onSelect: (c) => {
        const msg: AynamMessage = {
          type: 'open-tryon',
          selection: {
            imageUrl: c.imageUrl,
            title: c.title,
            category: c.category,
            pageUrl: location.href,
          },
        };
        // Faz 2'de deneme penceresini açacak; şimdilik seçimi arka plana iletiyoruz.
        browser.runtime.sendMessage(msg).catch(() => undefined);
      },
    });
    scanner.start();
    ctx.onInvalidated(() => {
      scanner.stop();
      w[flag] = false;
    });
  },
});
