// Derlenmiş extension'ı gerçek Chromium'a yükler; service worker, ayarlar sayfası
// ve deneme sayfasının hatasız açıldığını kontrol eder.  Kullanım: npm run e2e
import { chromium } from 'playwright';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const extPath = resolve('.output/chrome-mv3');
const profile = mkdtempSync(join(tmpdir(), 'aynam-e2e-'));
const errors = [];
let ctx;
try {
  ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    // Playwright'ın kendi tarayıcısı yoksa AYNAM_CHROMIUM ile başka bir Chromium verilebilir.
    executablePath: process.env.AYNAM_CHROMIUM || undefined,
    headless: true,
    args: [`--disable-extensions-except=${extPath}`, `--load-extension=${extPath}`],
  });
  const sw =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker', { timeout: 10000 }));
  const id = new URL(sw.url()).host;
  console.log('✔ service worker çalışıyor, extension id:', id);

  for (const pageName of ['options.html', 'tryon.html']) {
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(`${pageName}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${pageName}: ${m.text()}`));
    await page.goto(`chrome-extension://${id}/${pageName}`);
    await page.waitForSelector('#root > *', { timeout: 5000 });
    console.log(`✔ ${pageName} render edildi:`, (await page.textContent('#root'))?.slice(0, 60));
  }

  const registered = await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts());
  console.log('✔ izin yokken kayıtlı content script sayısı:', registered.length, '(0 olmalı)');
  if (registered.length !== 0) errors.push('izin yokken content script kayıtlı');
} finally {
  await ctx?.close();
  rmSync(profile, { recursive: true, force: true });
}
if (errors.length) {
  console.error('✘ Hatalar:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('Tüm duman testleri geçti.');
