import { syncContentScriptRegistration } from '@/shared/registration';
import { CONTENT_SCRIPT_PUBLIC_PATH } from '@/shared/messages';

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    const granted = await syncContentScriptRegistration();
    // İlk kurulumda izin henüz yoksa kurulum/ayar sayfasını aç.
    if (reason === 'install' && !granted) await browser.runtime.openOptionsPage();
  });
  browser.runtime.onStartup.addListener(() => void syncContentScriptRegistration());
  browser.permissions.onAdded.addListener(() => void syncContentScriptRegistration());
  browser.permissions.onRemoved.addListener(() => void syncContentScriptRegistration());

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
