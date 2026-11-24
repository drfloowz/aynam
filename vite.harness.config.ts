import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// tests/e2e/harness.ts → .output/harness.js (tek dosya IIFE)
export default defineConfig({
  resolve: { alias: { '@': resolve(import.meta.dirname, 'src') } },
  build: {
    outDir: '.output/harness',
    emptyOutDir: true,
    minify: true,
    lib: {
      entry: resolve(import.meta.dirname, 'tests/e2e/harness.ts'),
      formats: ['iife'],
      name: 'AynamHarness',
      fileName: () => 'harness.js',
    },
  },
});
