// Gerçek alışveriş sitelerinde rozet tespiti testi.
// Derlenmiş extension'ın bir kopyasına yalnızca test için host izni + content script ekler,
// her URL'yi açar, biraz kaydırır, rozetleri sayar ve ekran görüntüsü alır.
// Kullanım: node tests/e2e/sites.mjs [çıktı-klasörü] [url ...]
import { chromium } from 'playwright';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const DEFAULT_URLS = [
  'https://www.trendyol.com/sr?q=erkek%20sweatshirt',
  'https://www.lcw.com/erkek-sweatshirt-t-79',
  'https://www2.hm.com/tr_tr/erkek/urune-gore-satin-al/kapusonlu-sweatshirtler.html',
  'https://www.zara.com/tr/tr/erkek-sweatshirtler-l821.html',
  'https://www.hepsiburada.com/ara?q=erkek+sweatshirt',
  'https://www.amazon.com.tr/s?k=erkek+sweatshirt',
];

const outDir = resolve(process.argv[2] ?? 'e2e-output');
const urls = process.argv.length > 3 ? process.argv.slice(3) : DEFAULT_URLS;
mkdirSync(outDir, { recursive: true });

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
  viewport: { width: 1366, height: 900 },
  locale: 'tr-TR',
  args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
});

const results = [];
for (const url of urls) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => /aynam/i.test(e.stack ?? e.message) && errors.push(e.message));
  page.on(
    'console',
    (m) => m.type() === 'error' && /aynam/i.test(m.text()) && errors.push(m.text()),
  );
  const host = new URL(url).hostname.replace(/^www2?\./, '');
  try {
    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(4000);
    for (let i = 0; i < 3; i++) {
      await page.mouse.wheel(0, 700);
      await page.waitForTimeout(900);
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => {
      const badges = [...document.querySelectorAll('aynam-badge')];
      const visible = badges.filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.bottom > 0 && r.top < innerHeight;
      });
      const bigImgs = [...document.images].filter((i) => {
        const r = i.getBoundingClientRect();
        return r.width >= 140 && r.height >= 180;
      }).length;
      return { total: badges.length, visible: visible.length, bigImgs, title: document.title };
    });
    await page.screenshot({ path: join(outDir, `${host}.png`) });
    results.push({ host, status: resp?.status(), ...info, errors });
  } catch (e) {
    results.push({ host, error: String(e).split('\n')[0], errors });
  }
  await page.close();
}
await ctx.close();
rmSync(ext, { recursive: true, force: true });
rmSync(profile, { recursive: true, force: true });
console.log(JSON.stringify(results, null, 2));
