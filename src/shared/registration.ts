import { ALL_SITES, CONTENT_SCRIPT_FILE, CONTENT_SCRIPT_ID } from './messages';

export async function hasAllSitesPermission(): Promise<boolean> {
  return browser.permissions.contains(ALL_SITES);
}

/**
 * Content script'i yalnızca kullanıcı "tüm siteler" iznini verdiyse kaydeder.
 * İzin yoksa kaydı kaldırır. Tekrar çağrılması güvenlidir.
 */
export async function syncContentScriptRegistration(): Promise<boolean> {
  const granted = await hasAllSitesPermission();
  const existing = await browser.scripting.getRegisteredContentScripts({
    ids: [CONTENT_SCRIPT_ID],
  });
  if (granted && existing.length === 0) {
    await browser.scripting.registerContentScripts([
      {
        id: CONTENT_SCRIPT_ID,
        js: [CONTENT_SCRIPT_FILE],
        matches: ['<all_urls>'],
        runAt: 'document_idle',
        persistAcrossSessions: true,
      },
    ]);
  } else if (!granted && existing.length > 0) {
    await browser.scripting.unregisterContentScripts({ ids: [CONTENT_SCRIPT_ID] });
  }
  return granted;
}
