# RPBD INSIGHT – SBOM und Lizenzübersicht

Erzeugt mit `npx tsx tools/sbom.ts` aus `package-lock.json` (115 Pakete). Maschinenlesbar: `docs/sbom/RPBD_INSIGHT_SBOM.cdx.json` (CycloneDX 1.5). Nicht von Hand ändern.

## In der Anwendung ausgeliefert

| Komponente | Version | Lizenz | Verwendung |
|---|---|---|---|
| fflate | 0.8.3 | MIT | ZIP für XLSX lesen und schreiben |
| preact | 11.3.0 | MIT | Oberfläche |
| source-sans | 3.52.0 | OFL-1.1 | eine unveränderte Original-Schriftdatei (Variable Font, WOFF2) des Adobe-Pakets |
| source-serif | 4.5.1 | OFL-1.1 | eine unveränderte Original-Schriftdatei (Variable Font, WOFF2) des Adobe-Pakets |

Lizenztexte: `licenses/` und Seite „Third-party licenses“ in der Anwendung. Eigener Code: nicht unter einer Open-Source-Lizenz veröffentlicht, alle Rechte vorbehalten; Nutzung der Anwendung kostenlos (E-14).

## Entwicklungs- und Testwerkzeuge (nicht ausgeliefert), nach Lizenz

| Lizenz | Anzahl | Pakete |
|---|---|---|
| MIT | 92 | @babel/helper-string-parser@7.29.17, @babel/helper-validator-identifier@7.29.17, @babel/parser@7.29.19, @babel/types@7.29.18, @bcoe/v8-coverage@1.0.2, @esbuild/aix-ppc64@0.28.2, @esbuild/android-arm@0.28.2, @esbuild/android-arm64@0.28.2, @esbuild/android-x64@0.28.2, @esbuild/darwin-arm64@0.28.2, @esbuild/darwin-x64@0.28.2, @esbuild/freebsd-arm64@0.28.2, @esbuild/freebsd-x64@0.28.2, @esbuild/linux-arm@0.28.2, @esbuild/linux-arm64@0.28.2, @esbuild/linux-ia32@0.28.2, @esbuild/linux-loong64@0.28.2, @esbuild/linux-mips64el@0.28.2, @esbuild/linux-ppc64@0.28.2, @esbuild/linux-riscv64@0.28.2, @esbuild/linux-s390x@0.28.2, @esbuild/linux-x64@0.28.2, @esbuild/netbsd-arm64@0.28.2, @esbuild/netbsd-x64@0.28.2, @esbuild/openbsd-arm64@0.28.2, @esbuild/openbsd-x64@0.28.2, @esbuild/openharmony-arm64@0.28.2, @esbuild/sunos-x64@0.28.2, @esbuild/win32-arm64@0.28.2, @esbuild/win32-ia32@0.28.2, @esbuild/win32-x64@0.28.2, @jridgewell/resolve-uri@3.1.3, @jridgewell/sourcemap-codec@1.6.0, @jridgewell/trace-mapping@0.3.31, @oxc-project/types@0.162.0, @rolldown/binding-android-arm-eabi@1.5.0, @rolldown/binding-android-arm64@1.5.0, @rolldown/binding-darwin-arm64@1.5.0, @rolldown/binding-darwin-x64@1.5.0, @rolldown/binding-freebsd-x64@1.5.0, @rolldown/binding-linux-arm-gnueabihf@1.5.0, @rolldown/binding-linux-arm64-gnu@1.5.0, @rolldown/binding-linux-arm64-musl@1.5.0, @rolldown/binding-linux-ppc64-gnu@1.5.0, @rolldown/binding-linux-s390x-gnu@1.5.0, @rolldown/binding-linux-x64-gnu@1.5.0, @rolldown/binding-linux-x64-musl@1.5.0, @rolldown/binding-openharmony-arm64@1.5.0, @rolldown/binding-wasm32-wasi@1.5.0, @rolldown/binding-win32-arm64-msvc@1.5.0, @rolldown/binding-win32-x64-msvc@1.5.0, @rolldown/pluginutils@1.1.2, @types/chai@5.2.3, @types/deep-eql@4.0.2, @types/estree@1.0.11, @types/node@22.20.7, @vitest/coverage-v8@5.1.2, @vitest/istanbul-lib-coverage@2.1.2, @vitest/istanbul-lib-report@2.1.2, @vitest/mocker@5.1.2, @vitest/spy@5.1.2, assertion-error@2.0.1, ast-v8-to-istanbul@1.1.1, chai@6.3.0, es-module-lexer@2.3.2, esbuild@0.28.2, estree-walker@3.0.3, fast-check@4.11.0, fdir@6.5.0, fsevents@2.3.3, js-tokens@10.0.3, magic-string@1.5.0, magicast@0.5.5, nanoid@3.3.20, napi-windows-process-start-time@0.1.0, obug@3.0.0, picomatch@4.0.7, postcss@8.5.35, pure-rand@8.4.2, rolldown@1.5.0, std-env@4.3.0, tinybench@6.2.5, tinyexec@1.5.1, tinyglobby@0.2.17, tinyrainbow@3.2.1, tsx@4.23.15, undici-types@6.21.0, vite@8.4.4, vitest@5.1.2, why-is-node-running@3.2.1 |
| MPL-2.0 | 13 | axe-core@4.14.1, lightningcss@1.33.0, lightningcss-android-arm64@1.33.0, lightningcss-darwin-arm64@1.33.0, lightningcss-darwin-x64@1.33.0, lightningcss-freebsd-x64@1.33.0, lightningcss-linux-arm-gnueabihf@1.33.0, lightningcss-linux-arm64-gnu@1.33.0, lightningcss-linux-arm64-musl@1.33.0, lightningcss-linux-x64-gnu@1.33.0, lightningcss-linux-x64-musl@1.33.0, lightningcss-win32-arm64-msvc@1.33.0, lightningcss-win32-x64-msvc@1.33.0 |
| Apache-2.0 | 6 | @playwright/test@1.63.0, detect-libc@2.1.2, expect-type@1.4.0, playwright@1.63.0, playwright-core@1.63.0, typescript@5.9.3 |
| OFL-1.1 | 2 |  |
| BSD-3-Clause | 1 | source-map-js@1.3.0 |
| ISC | 1 | picocolors@1.1.1 |
