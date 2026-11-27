// Vücut takibi + kıyafet bindirme testi (gerçek bir insan pozuyla).
// Telif nedeniyle görseller repoda yok; kendi dosyalarınızı verin:
//   AYNAM_FAKE_VIDEO=/yol/kamera.y4m   (Chrome sahte kamera; ffmpeg ile .jpg → .y4m)
//   AYNAM_GARMENT_IMAGE=/yol/urun.jpg   (mankenli ya da düz ürün fotoğrafı)
//   AYNAM_SHOT=/klasör                  (isteğe bağlı ekran görüntüsü)
// Kullanım: npm run build && node tests/e2e/pose.mjs
import { chromium } from 'playwright';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const VIDEO = process.env.AYNAM_FAKE_VIDEO;
const GARMENT = process.env.AYNAM_GARMENT_IMAGE;
if (!VIDEO || !GARMENT) {
  console.error(
    'AYNAM_FAKE_VIDEO ve AYNAM_GARMENT_IMAGE gerekli (dosyanın başındaki açıklamaya bakın).',
  );
  process.exit(2);
}

const SHOP = 'https://shop.aynam.test';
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
    '--use-fake-ui-for-media-stream',
    `--use-file-for-fake-video-capture=${resolve(VIDEO)}`,
    '--enable-gpu',
    '--use-angle=metal',
  ],
});

await ctx.route(`${SHOP}/**`, (route) => {
  const url = new URL(route.request().url());
  if (url.pathname.startsWith('/img/')) {
    return route.fulfill({ contentType: 'image/jpeg', body: readFileSync(resolve(GARMENT)) });
  }
  return route.fulfill({
    contentType: 'text/html',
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
  const consoleNoise = [];
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) consoleNoise.push(m.text());
  });
  await page.goto(`${SHOP}/kategori/ust-giyim`);
  await page.waitForSelector('aynam-badge', { timeout: 8000 });
  await page.locator('aynam-badge').first().click();
  let frame = null;
  for (let i = 0; i < 50 && !frame; i++) {
    frame = page.frames().find((f) => f.url().includes('/tryon.html')) ?? null;
    if (!frame) await page.waitForTimeout(100);
  }
  const t0 = Date.now();
  await frame.waitForSelector('canvas[data-model="ready"]', { state: 'attached', timeout: 20000 });
  console.log(`  model yükleme: ${Date.now() - t0} ms`);
  check(true, 'pose modeli paketten yüklendi');
  await frame.waitForSelector('canvas[data-garment="ready"]', {
    state: 'attached',
    timeout: 20000,
  });
  const source = await frame.$eval('canvas', (c) => c.getAttribute('data-garment-source'));
  check(true, `ürün görseli indirildi ve hazırlandı (dayanak kaynağı: ${source})`);
  if (process.env.AYNAM_EXPECT_SOURCE) {
    check(
      source === process.env.AYNAM_EXPECT_SOURCE,
      `beklenen kaynak: ${process.env.AYNAM_EXPECT_SOURCE}`,
    );
  }
  await frame.waitForSelector('canvas[data-body="tracking"]', {
    state: 'attached',
    timeout: 15000,
  });
  check(true, 'kameradaki kişi takip ediliyor');

  // FPS birkaç saniye ölç.
  const samples = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(800);
    const body = (await frame.textContent('body')) ?? '';
    const txt = body.match(/(\d+) FPS/)?.[1];
    samples.push(Number.parseInt(txt ?? '0', 10));
  }
  console.log(`  FPS örnekleri: ${samples.join(', ')} (headless, sahte kamera ${'≤'}30 FPS)`);
  check(Math.max(...samples) > 0, 'render döngüsü çalışıyor');

  const glog = consoleNoise.filter((t) => /^[IWEF]\d{4} \d\d:\d\d:\d\d/.test(t));
  check(glog.length === 0, `konsolda MediaPipe iç günlüğü yok (${glog.length})`);
  const tracking = await frame.$eval('canvas', (c) => c.getAttribute('data-body'));
  check(tracking === 'tracking', 'takip kesintisiz sürüyor');
  if (process.env.AYNAM_SHOT) {
    await page.screenshot({ path: join(process.env.AYNAM_SHOT, 'pose-tryon.png') });
    console.log(`  ekran görüntüsü: ${join(process.env.AYNAM_SHOT, 'pose-tryon.png')}`);
  }
} catch (e) {
  failures.push(String(e));
  console.error('✘', e);
} finally {
  await ctx.close();
  rmSync(ext, { recursive: true, force: true });
  rmSync(profile, { recursive: true, force: true });
}
if (failures.length) process.exit(1);
console.log('\nVücut takibi e2e testi geçti.');
