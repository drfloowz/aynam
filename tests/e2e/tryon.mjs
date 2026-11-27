// Deneme penceresi uçtan uca testi: sahte kamera + sahte mağaza sayfası.
// Rozet → popup → kamera canlı → ürün değiştir → küçült (kamera durur) → büyüt → kapat.
// Kullanım: npm run e2e:tryon
import { chromium } from 'playwright';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SHOP = 'https://shop.aynam.test';
// Deneme penceresi ölçüleri (src/content/popup.ts ile aynı) ve düğme merkezleri.
const PANEL = { w: 440, h: 500, minW: 280, left: 16, bottom: 16, bar: 38 };
const closeX = (left, w) => left + w - 6 - 13;
const minX = (left, w) => left + w - 6 - 26 - 4 - 13;
const ext = mkdtempSync(join(tmpdir(), 'aynam-ext-'));
cpSync(resolve('.output/chrome-mv3'), ext, { recursive: true });
const manifestPath = join(ext, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.host_permissions = ['<all_urls>'];
manifest.content_scripts = [
  { matches: ['<all_urls>'], js: ['content-scripts/content.js'], run_at: 'document_idle' },
];
writeFileSync(manifestPath, JSON.stringify(manifest));

const profile = mkdtempSync(join(tmpdir(), 'aynam-prof-'));
const ctx = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  executablePath: process.env.AYNAM_CHROMIUM || undefined,
  headless: true,
  viewport: { width: 1280, height: 860 },
  args: [
    `--disable-extensions-except=${ext}`,
    `--load-extension=${ext}`,
    '--use-fake-device-for-media-stream',
    // AYNAM_NO_PERMISSION=1: izin istemi otomatik onaylanmaz (izin akışını test etmek için).
    ...(process.env.AYNAM_NO_PERMISSION ? [] : ['--use-fake-ui-for-media-stream']),
  ],
});

const svg = (c) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="720"><rect width="100%" height="100%" fill="${c}"/></svg>`;
await ctx.route(`${SHOP}/**`, (route) => {
  const url = new URL(route.request().url());
  if (url.pathname.startsWith('/img/')) {
    const color = { '/img/1.svg': '#556', '/img/2.svg': '#acd', '/img/3.svg': '#235' }[
      url.pathname
    ];
    return route.fulfill({ contentType: 'image/svg+xml', body: svg(color ?? '#999') });
  }
  return route.fulfill({
    contentType: 'text/html',
    // /engelli/...: LCW gibi sayfa içinde kamerayı yasaklayan site.
    // /cerceve-engelli/...: LCW'nin gerçek başlığı — kamera yalnızca site ve kendi alt alanına açık.
    headers: url.pathname.startsWith('/engelli')
      ? { 'Permissions-Policy': 'camera=()' }
      : url.pathname.startsWith('/cerceve-engelli')
        ? { 'Permissions-Policy': 'camera=(self "https://cc.lcwaikiki.com")' }
        : {},
    body: readFileSync(resolve('tests/e2e/fixtures/shop.html')),
  });
});

const failures = [];
const check = (cond, label) => {
  console.log(`${cond ? '✔' : '✘'} ${label}`);
  if (!cond) failures.push(label);
};

try {
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.goto(`${SHOP}/kategori/ust-giyim`);
  await page.waitForSelector('aynam-badge', { timeout: 8000 });
  check((await page.locator('aynam-badge').count()) === 2, 'üst giyimde 2 rozet, pantolonda yok');

  // Rozete tıkla: link takip edilmemeli, popup açılmalı.
  await page.locator('aynam-badge').first().click();
  await page.waitForSelector('aynam-root', { state: 'attached', timeout: 5000 });
  check(
    new URL(page.url()).pathname === '/kategori/ust-giyim',
    'rozet tıklaması sayfayı değiştirmedi',
  );

  const frame = await (async () => {
    for (let i = 0; i < 50; i++) {
      const f = page.frames().find((fr) => fr.url().includes('/tryon.html'));
      if (f) return f;
      await page.waitForTimeout(100);
    }
    return null;
  })();
  check(Boolean(frame), 'deneme iframe’i extension origin’den yüklendi');
  if (!frame) throw new Error('iframe yok');

  if (process.env.AYNAM_NO_PERMISSION) {
    await frame.waitForFunction(
      () =>
        !['idle', 'requesting'].includes(
          document.querySelector('[data-camera]')?.getAttribute('data-camera') ?? '',
        ),
      null,
      { timeout: 10000 },
    );
    const st = await frame.evaluate(() => ({
      status: document.querySelector('[data-camera]')?.getAttribute('data-camera'),
      text: document.querySelector('[role="status"]')?.textContent,
    }));
    console.log('izin yokken durum:', JSON.stringify(st));
    check(
      ['needs-permission', 'denied'].includes(st.status) && st.text.includes('Kameraya izin ver'),
      'izin yokken "Kameraya izin ver" düğmesi gösteriliyor',
    );
    throw new Error('__done__');
  }
  await frame.waitForSelector('[data-camera="live"]', { timeout: 10000 });
  const videoOk = await frame.evaluate(async () => {
    const v = document.querySelector('video');
    for (let i = 0; i < 30 && (!v || v.videoWidth === 0); i++)
      await new Promise((r) => setTimeout(r, 100));
    return { w: v?.videoWidth ?? 0, h: v?.videoHeight ?? 0 };
  });
  check(videoOk.w > 0, `kamera canlı (${videoOk.w}x${videoOk.h})`);
  // AYNAM_SHOT=klasör verilirse ekran görüntüsü kaydedilir.
  if (process.env.AYNAM_SHOT) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(process.env.AYNAM_SHOT, 'tryon-popup.png') });
  }
  check(
    (await frame.textContent('body')).includes('Kapüşonlu Sweatshirt'),
    'seçilen ürün pencerede görünüyor',
  );

  // Popup açıkken başka bir rozete tıkla → ürün değişmeli.
  await page.locator('aynam-badge').nth(1).click();
  await frame.waitForFunction(() => document.body.textContent?.includes('Oxford Gömlek'), null, {
    timeout: 5000,
  });
  check(true, 'ikinci rozet ürünü değiştirdi');

  // Kabuk kapalı shadow root kullanır; kontrollere koordinatla tıklıyoruz.
  const bar = { x: minX(PANEL.left, PANEL.w), y: 860 - PANEL.bottom - PANEL.h + PANEL.bar / 2 };
  await page.mouse.click(bar.x, bar.y);
  await frame.waitForSelector('[data-camera="idle"]', { state: 'attached', timeout: 5000 });
  const tracksAfterMin = await frame.evaluate(() => {
    const v = document.querySelector('video');
    return v?.srcObject ? v.srcObject.getTracks().filter((t) => t.readyState === 'live').length : 0;
  });
  check(tracksAfterMin === 0, 'küçültünce kamera durdu');

  await page.mouse.click(minX(PANEL.left, PANEL.minW), 860 - PANEL.bottom - PANEL.bar / 2);
  await frame.waitForSelector('[data-camera="live"]', { state: 'attached', timeout: 8000 });
  check(true, 'büyütünce kamera yeniden açıldı');

  // Sürükleme: başlık çubuğundan tut ve taşı.
  const titleY = 860 - PANEL.bottom - PANEL.h + PANEL.bar / 2;
  await page.mouse.move(80, titleY);
  await page.mouse.down();
  await page.mouse.move(480, titleY - 120, { steps: 8 });
  await page.mouse.up();
  const moved = page.frames().find((f) => f.url().includes('/tryon.html'));
  const frameEl = await moved?.frameElement();
  const box = await frameEl?.boundingBox();
  check(Boolean(box && box.x > 300), `sürükleme pencereyi taşıdı (x=${Math.round(box?.x ?? 0)})`);

  // Kapat: × düğmesi taşınmış başlık çubuğunun sağında.
  if (box) await page.mouse.click(closeX(box.x, PANEL.w), box.y - PANEL.bar / 2);
  await page.waitForFunction(() => !document.querySelector('aynam-root'), null, { timeout: 5000 });
  check(true, 'kapatınca pencere kaldırıldı');
  await page.waitForTimeout(300);
  check(
    !page.frames().some((f) => f.url().includes('/tryon.html')),
    'iframe belgesi yok edildi (kamera akışı onunla birlikte sonlanır)',
  );
  check(pageErrors.length === 0, `sayfada hata yok ${pageErrors.join(' | ')}`);

  // Kamerayı yasaklayan site: "Ayrı pencerede aç" önerilmeli ve ayrı pencerede kamera açılmalı.
  const blockedPage = await ctx.newPage();
  await blockedPage.goto(`${SHOP}/engelli/ust-giyim`);
  await blockedPage.waitForSelector('aynam-badge', { timeout: 8000 });
  // Site kamerayı kendisi için de yasakladığı için rozet doğrudan ayrı pencereyi açmalı.
  const [win] = await Promise.all([
    ctx.waitForEvent('page', { predicate: (p) => p.url().includes('mode=window'), timeout: 8000 }),
    blockedPage.locator('aynam-badge').first().click(),
  ]);
  check(
    !(await blockedPage.$('aynam-root')),
    'kamerayı yasaklayan sitede sayfa içi pencere açılmadı, doğrudan ayrı pencere açıldı',
  );
  await win.waitForSelector('[data-camera="live"]', { state: 'attached', timeout: 10000 });
  check(true, 'ayrı pencerede kamera canlı açıldı');
  // Pencere açıkken başka bir rozet: aynı pencerede ürün değişmeli, yeni pencere açılmamalı.
  const pagesBefore = ctx.pages().length;
  await blockedPage.locator('aynam-badge').nth(1).click();
  await win.waitForFunction(() => document.body.textContent?.includes('Oxford Gömlek'), null, {
    timeout: 5000,
  });
  check(ctx.pages().length === pagesBefore, 'ikinci rozet aynı ayrı pencerede ürünü değiştirdi');
  await win.close();

  // LCW tipi: sayfa kamerayı kendine açık tutup gömülü çerçevelere kapatıyor.
  const lcwPage = await ctx.newPage();
  await lcwPage.goto(`${SHOP}/cerceve-engelli/ust-giyim`);
  await lcwPage.waitForSelector('aynam-badge', { timeout: 8000 });
  const [win2] = await Promise.all([
    ctx.waitForEvent('page', { predicate: (p) => p.url().includes('mode=window'), timeout: 10000 }),
    lcwPage.locator('aynam-badge').first().click(),
  ]);
  await win2.waitForSelector('[data-camera="live"]', { state: 'attached', timeout: 10000 });
  check(true, 'çerçevede kamerayı yasaklayan sitede (LCW) ayrı pencere otomatik açıldı');
  await lcwPage.waitForFunction(() => !document.querySelector('aynam-root'), null, {
    timeout: 5000,
  });
  check(true, 'sayfadaki pencere ayrı pencereye taşınınca kapandı');
} catch (e) {
  if (String(e).includes('__done__')) {
    // izin akışı testi burada biter
  } else {
    failures.push(String(e));
    console.error('✘', e);
  }
} finally {
  await ctx.close();
  rmSync(ext, { recursive: true, force: true });
  rmSync(profile, { recursive: true, force: true });
}

if (failures.length) {
  console.error(`\n${failures.length} kontrol başarısız.`);
  process.exit(1);
}
console.log('\nDeneme penceresi e2e testi geçti.');
