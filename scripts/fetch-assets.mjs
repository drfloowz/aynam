// MediaPipe WASM dosyalarını node_modules'tan public/'e kopyalar ve pose modelini
// (yoksa) Google'ın resmî MediaPipe deposundan bir kez indirir. Uzantı çalışırken
// hiçbir dosya uzaktan indirilmez; hepsi pakete dahil edilir.
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const WASM_SRC = 'node_modules/@mediapipe/tasks-vision/wasm';
const WASM_DST = 'public/mediapipe';
const MODELS = [
  {
    file: 'public/models/pose_landmarker_lite.task',
    url: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
  },
];

mkdirSync(WASM_DST, { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  copyFileSync(`${WASM_SRC}/${f}`, `${WASM_DST}/${f}`);
}

mkdirSync('public/models', { recursive: true });
for (const m of MODELS) {
  if (existsSync(m.file) && statSync(m.file).size > 1_000_000) continue;
  console.log(`Model indiriliyor: ${m.url}`);
  const res = await fetch(m.url);
  if (!res.ok) throw new Error(`İndirilemedi (${res.status}): ${m.url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(m.file, buf);
}
for (const m of MODELS) {
  const sha = createHash('sha256').update(readFileSync(m.file)).digest('hex');
  console.log(
    `✔ ${m.file} (${(statSync(m.file).size / 1e6).toFixed(1)} MB, sha256 ${sha.slice(0, 16)}…)`,
  );
}
console.log('✔ MediaPipe WASM kopyalandı');
