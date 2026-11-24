import { syncContentScriptRegistration } from '@/shared/registration';
import {
  CONTENT_SCRIPT_PUBLIC_PATH,
  tryonHash,
  type AynamMessage,
  type GarmentSelection,
} from '@/shared/messages';

const WINDOW_KEY = (sid: string) => `tryonWindow:${sid}`;

/** Deneme penceresini ayrı bir Chrome penceresinde açar (ya da açık olanı öne getirir). */
async function openTryonWindow(sid: string, selection: GarmentSelection): Promise<void> {
  const key = WINDOW_KEY(sid);
  const existing = (await browser.storage.session.get(key))[key] as number | undefined;
  if (existing !== undefined) {
    try {
      await browser.windows.update(existing, { focused: true });
      const msg: AynamMessage = { type: 'tryon-select', sid, selection };
      await browser.runtime.sendMessage(msg).catch(() => undefined);
      return;
    } catch {
      // Pencere kapatılmış; yenisini aç.
    }
  }
  const win = await browser.windows.create({
    url: browser.runtime.getURL('/tryon.html') + '?mode=window' + tryonHash(sid, selection),
    type: 'popup',
    width: 400,
    height: 640,
  });
  if (win?.id !== undefined) await browser.storage.session.set({ [key]: win.id });
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    const granted = await syncContentScriptRegistration();
    // İlk kurulumda izin henüz yoksa kurulum/ayar sayfasını aç.
    if (reason === 'install' && !granted) await browser.runtime.openOptionsPage();
  });
  browser.runtime.onStartup.addListener(() => void syncContentScriptRegistration());
  browser.permissions.onAdded.addListener(() => void syncContentScriptRegistration());
  browser.permissions.onRemoved.addListener(() => void syncContentScriptRegistration());

  browser.runtime.onMessage.addListener((msg: AynamMessage, sender) => {
    switch (msg.type) {
      case 'tryon-ready': {
        // Sayfa içi iframe yüklendi: aynı sekmenin ana çerçevesindeki content script'e ilet.
        const tabId = sender.tab?.id;
        if (tabId !== undefined && sender.frameId !== 0) {
          void browser.tabs.sendMessage(tabId, msg, { frameId: 0 }).catch(() => undefined);
        }
        return undefined;
      }
      case 'open-tryon-window': {
        const tabId = sender.tab?.id;
        return openTryonWindow(msg.sid, msg.selection).then(async () => {
          if (tabId !== undefined) {
            const moved: AynamMessage = { type: 'tryon-moved-to-window', sid: msg.sid };
            await browser.tabs.sendMessage(tabId, moved, { frameId: 0 }).catch(() => undefined);
          }
          return { ok: true };
        });
      }
      case 'open-camera-permission':
        return browser.windows
          .create({
            url: browser.runtime.getURL('/camera.html'),
            type: 'popup',
            width: 440,
            height: 420,
          })
          .then(() => ({ ok: true }));
      default:
        return undefined;
    }
  });

  // İzin verilmemişse bile ikon tıklaması (activeTab) ile o sekmede çalışabilsin.
  browser.action.onClicked.addListener(async (tab) => {
    if (tab.id === undefined) return;
    try {
      await browser.scripting.executeScript({
        target: { tabId: tab.id },
        files: [CONTENT_SCRIPT_PUBLIC_PATH],
      });
    } catch {
      // chrome:// gibi enjekte edilemeyen sayfalar: sessizce geç.
    }
  });
});
