export default defineContentScript({
  // Manifeste yazılmaz; izin verilince background tarafından kaydedilir.
  registration: 'runtime',
  main() {
    // İkon tıklamasıyla aynı sekmeye ikinci kez enjekte edilmesini önle.
    const flag = '__aynamLoaded';
    const w = window as unknown as Record<string, unknown>;
    if (w[flag]) return;
    w[flag] = true;
    console.debug('[Aynam] content script yüklendi:', location.hostname);
  },
});
