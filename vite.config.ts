/**
 * Statischer Build der Oberfläche (ADR-0003). Danach erzeugt tools/build-offline.ts eine einzelne,
 * vollständig offline nutzbare HTML-Datei mit CSP (Skript-Hash, connect-src 'none').
 */
import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: './',
  publicDir: false,
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    cssCodeSplit: false,
    modulePreload: false,
    sourcemap: false,
    minify: true,
    assetsInlineLimit: 100_000_000,
    reportCompressedSize: false
  }
});
