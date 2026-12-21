# Building and reproducing the release

Everything needed to build, test and package RPBD INSIGHT is in this repository. No internal files, accounts or network services other than the npm registry (and the Playwright browser download for end-to-end tests) are required.

## Requirements

| Tool | Version used for 1.0.1 | Notes |
|---|---|---|
| Node.js | 22.23.5 (`.nvmrc`: 22) | `engines.node` ≥ 22 |
| npm | 10.9.9 | `npm ci` installs exactly the versions in `package-lock.json` |
| Python | 3.9 or later | standard library only; used for cross-checks and the catalogue generator |
| Chromium for Playwright | Playwright 1.63 (Chromium 158) | `npx playwright install chromium`; needed for end-to-end tests and the guide PDFs |

The release 1.0.1 was built and checked on Linux (x86-64).

## Steps

```bash
npm ci
npm run verify          # 1. type checks, unit tests with coverage, cross-checks, generated-file checks, build
npx playwright install chromium
npm run e2e             # 2. end-to-end tests against dist-offline/RPBD_INSIGHT.html
npm run build:guide     # 3. user guide PDFs in dist-guide/ (requires dist/)
npm run release         # 4. packages in release/
npm run serve-check     # 5. optional: serve release/site/ with the recommended headers and exercise it
npx tsx tools/offline-check.ts   # 6. optional: unpack the offline package and exercise it via file://
```

`npm run build` alone produces `dist/` (online) and `dist-offline/RPBD_INSIGHT.html` (offline).

## Outputs

| Path | Content |
|---|---|
| `dist/` | online build (`index.html`, `assets/`) |
| `dist-offline/RPBD_INSIGHT.html` | offline single file |
| `dist-guide/RPBD_INSIGHT_User_Guide_<LANG>.pdf` | user guide in seven languages |
| `release/site/` | document root of the website: application, `guide/`, `download/` (offline package and `SHA256SUMS.txt`) |
| `release/RPBD_INSIGHT_<v>_web.zip` | `site/`, `deploy/headers.json`, `DEPLOYMENT.md`, licence files |
| `release/RPBD_INSIGHT_<v>_offline.zip` | offline file, guide PDFs, templates, licence files, README |
| `release/RPBD_INSIGHT_<v>.html` | offline file on its own |
| `release/SHA256SUMS.txt` | checksums of the three release files |

## Reproducibility

The build is designed to be deterministic:

- exact dependency versions (`package-lock.json`, no version ranges for direct dependencies);
- no clock and no randomness in product code (architecture test); demo data and property tests use a fixed seed;
- ZIP files (XLSX exports, release packages) use sorted entries, fixed timestamps (`RELEASE_DATE` in `tools/release-info.ts`) and fixed compression;
- PDF creation and modification dates are replaced by the fixed release date.

**What has been verified.** For 1.0.1, the release files were built twice: in the development working copy and in a fresh clone of the public repository package, on the same machine with the same Node.js, npm and Chromium versions. Both produced identical `release/SHA256SUMS.txt`.

**What has not been verified.** Bit-identical output on other operating systems or with other Chromium builds. The JavaScript bundle is expected to be identical with the same Node.js and npm versions, but the guide PDFs are rendered by Chromium and can differ between Chromium versions and font configurations; the offline and web packages contain these PDFs, so their checksums can differ as well. The application file itself (`RPBD_INSIGHT_<v>.html`) does not depend on Chromium.

To compare your build with a published release, compare `release/RPBD_INSIGHT_<v>.html` and the files in `release/site/assets/` first; then compare the PDFs if you use the same Chromium version.

## Continuous integration

`.github/workflows/ci.yml` runs the same steps on GitHub Actions (Ubuntu, Node.js 22): `npm ci`, `npm run verify`, end-to-end tests with Playwright Chromium, guide PDFs, release packages, and a second release build whose checksums must equal the first. The workflow has been written for the public repository but has not yet been run on GitHub.
