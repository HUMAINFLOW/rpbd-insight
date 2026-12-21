# Third-party components and licences

Version 1.0.1. RPBD INSIGHT itself is licensed under the MIT License (`LICENSE`); its documentation under CC BY 4.0 (`LICENSE-docs`). The components below keep their own licences.

Full licence texts of the shipped components: folder `licenses/` and, offline, the page “Licenses” in the application. Complete list of all packages with licences: `docs/sbom/SBOM_LICENSES.md`; machine-readable: `docs/sbom/RPBD_INSIGHT_SBOM.cdx.json` (CycloneDX 1.5).

## Shipped (contained in the build and in the offline file)

| Component | Version | Licence | Use |
|---|---|---|---|
| preact | 11.3.0 | MIT | user interface (`src/ui`), Copyright 2015-present Jason Miller |
| fflate | 0.8.3 | MIT | `Inflate` when reading XLSX (`src/import/zip.ts`) and `zipSync` when writing XLSX exports (`src/export/table.ts`) |
| Source Serif 4 Variable, Roman (Adobe): file `WOFF2/VAR/SourceSerif4Variable-Roman.ttf.woff2` from the npm package `source-serif` | package 4.5.1, font 4.005 | SIL OFL 1.1, Reserved Font Name “Source” | headings and formulas; embedded unmodified as a data URL |
| Source Sans 3 VF, Upright (Adobe): file `WOFF2/VF/SourceSans3VF-Upright.ttf.woff2` from the npm package `source-sans` | package 3.52.0, font 3.052 | SIL OFL 1.1, Reserved Font Name “Source” | user interface and numbers; embedded unmodified as a data URL |

Fonts: the original files published by Adobe are embedded byte for byte (checked with SHA-256 in the end-to-end tests), with their full character set and unmodified metadata (copyright, Reserved Font Name, licence). No subsets or converted versions are used. Licence texts: `LICENSE.md` of the Adobe packages, copied to `licenses/source-serif-4-OFL-1.1.txt` and `licenses/source-sans-3-OFL-1.1.txt`.

The head of the offline file contains a comment with these notices.

## Build, development and test only (not shipped)

| Package | Version | Licence |
|---|---|---|
| source-serif, source-sans (Adobe) | 4.5.1, 3.52.0 | OFL-1.1 (only one font file of each is shipped, see above) |
| vite | 8.4.4 | MIT (uses lightningcss, MPL-2.0, at build time only) |
| typescript | 5.9.3 | Apache-2.0 |
| vitest | 5.1.2 | MIT |
| @vitest/coverage-v8 | 5.1.2 | MIT |
| fast-check | 4.11.0 | MIT |
| tsx | 4.23.15 | MIT |
| @types/node | 22.20.7 | MIT |
| @playwright/test | 1.63.0 | Apache-2.0 |
| axe-core | 4.14.1 | MPL-2.0 (injected in end-to-end tests only, never part of the build) |

## Licence text: fflate

```
MIT License

Copyright (c) 2026 Arjun Barrett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Licence text: Preact

```
The MIT License (MIT)

Copyright (c) 2015-present Jason Miller

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Fonts

SIL Open Font License 1.1, full text with copyright notice and Reserved Font Name (from the Adobe packages): `licenses/source-serif-4-OFL-1.1.txt` and `licenses/source-sans-3-OFL-1.1.txt`.
