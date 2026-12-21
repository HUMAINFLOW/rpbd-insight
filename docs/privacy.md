# Privacy and security architecture

RPBD INSIGHT processes pay data, which are personal data in most settings. The application is designed so that the data never leave the user's browser unless the user explicitly saves or exports a file. This document describes the technical measures. It is not a legal assessment; whether a particular use complies with data-protection law has to be assessed by the organisation that uses the tool.

## No data transfer

- **Content Security Policy** (meta element in both builds, and as an HTTP header in the recommended hosting configuration): `default-src 'none'`, `connect-src 'none'`, `form-action 'none'`, `frame-src 'none'`, `worker-src 'none'`, `manifest-src 'none'`, `object-src 'none'`, `base-uri 'none'`. The offline file allows its inline script only by SHA-256 hash.
- **No third-party resources:** fonts, scripts and styles are part of the build. No CDN, no analytics, no telemetry, no error reporting.
- **No AI connection:** the prompt generator only produces text that the user can copy. The application does not call any AI service.
- **External links** (institution, legal notice, privacy notice, publication) open only on click, in a new tab, with `rel="noopener noreferrer"`, `referrerpolicy="no-referrer"` and fixed addresses that never carry project data.
- **Tests:** the end-to-end tests of the offline file block and count every request outside `file:`, `data:` and `blob:` and fail if there is any; the hosted check (`tools/serve-check.ts`) allows only the own host while loading and switches the browser offline afterwards.

## No persistent storage of data

- The workspace exists only in memory.
- No cookies, no localStorage or sessionStorage for data, no IndexedDB, no Cache Storage, no Service Worker. Web Storage holds only the language preference (`src/ui/prefs.ts`; enforced by an architecture test and checked in end-to-end tests).
- Project files and exports are created only on explicit user action and are saved by the browser's download mechanism.

## Separation of confidential and protected outputs

- **Analyst view and analyst outputs** are confidential: they show exact values, n, amounts and individual-level information where needed. Confidential exports are visibly marked (header band, file name prefix `RPBD-CONFIDENTIAL-`, first table row); a raw data export requires a separate opt-in.
- **Protected outputs** (communication view, protected report, prompt) are produced only from a `PrivacySafeResult`, which only the privacy filter can create (enforced by type branding and an architecture test). The filter applies minimum group sizes, rounding, composition rules, reconstruction protection across years, scenarios and earlier releases, and cross-group difference-set checks. The full rule set is `PRIV-POLICY-1.4` ([DATA_PRIVACY_POLICY_v1_4.md](DATA_PRIVACY_POLICY_v1_4.md), German); a summary is in [method.md](method.md), section 11.
- Every release is recorded in a release ledger inside the project file, protected by a checksum, so that later releases cannot make earlier protected values derivable.

**Limits.** The privacy filter is a product safeguard. It is not a guarantee of anonymity, not a role or access boundary (anyone who has the project file sees the analyst view) and not a legal assessment. Releases made outside the project's ledger, external data and reports already passed on are not covered.

## Input hardening

- Imports are data only: formulas, macros and external references in XLSX are rejected or ignored and reported; DTDs and entity declarations are rejected.
- Size limits: 10 MiB file, 50 MiB unpacked, 50,000 data rows, 2,000 ZIP entries, XML depth 64, 1,000,000 cells or shared strings, 65,536 styles; project files up to 142 MiB (derived from the project limits in `src/domain/limits.ts`).
- Project files are parsed strictly; the release ledger is verified with its checksum.
- Group keys use prototype-free dictionaries.
- Security tests cover ZIP bombs, manipulated archives, XML attacks, unusual cell types and fuzzing (`tests/security/`).

## Recommended HTTP headers

See [DEPLOYMENT.md](DEPLOYMENT.md), section 4, and `deploy/headers.json`.

## Reporting vulnerabilities

See [SECURITY.md](../SECURITY.md).
