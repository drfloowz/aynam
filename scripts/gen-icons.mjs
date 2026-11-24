// Bağımlılıksız PNG ikon üretici: koyu yuvarlak zemin üzerinde ✦ yıldızı.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function icon(size) {
  const ss = 4; // süper örnekleme
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let bg = 0,
        star = 0;
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / size) * 2 - 1;
          const v = ((y + (sy + 0.5) / ss) / size) * 2 - 1;
          const r = 0.94,
            cr = 0.32; // yuvarlak köşeli kare
          const qx = Math.max(Math.abs(u) - (r - cr), 0),
            qy = Math.max(Math.abs(v) - (r - cr), 0);
          if (Math.hypot(qx, qy) <= cr) bg++;
          // 4 köşeli yıldız: |u|^p + |v|^p <= R^p, p<1
          const p = 0.55,
            R = 0.62;
          if (Math.abs(u) ** p + Math.abs(v) ** p <= R ** p) star++;
        }
      const n = ss * ss,
        a = bg / n,
        s = star / n;
      const o = y * (size * 4 + 1) + 1 + x * 4;
      // zemin #1f1b24 → yıldız #f5e6c8
      raw[o] = Math.round(31 + (245 - 31) * s);
      raw[o + 1] = Math.round(27 + (230 - 27) * s);
      raw[o + 2] = Math.round(36 + (200 - 36) * s);
      raw[o + 3] = Math.round(255 * a);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public/icon', { recursive: true });
for (const s of [16, 32, 48, 128]) writeFileSync(`public/icon/${s}.png`, icon(s));
console.log('ikonlar üretildi');
