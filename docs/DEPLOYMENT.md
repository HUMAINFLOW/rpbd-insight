# Deploying RPBD INSIGHT

This guide describes how to host the static web package of RPBD INSIGHT and how to use the offline package. It applies to version 1.0.1. Nothing has been deployed to a public server as part of this version.

## 1. Packages

`npm run build && npm run build:guide && npm run release` produces the packages in `release/` (see [building.md](building.md)):

| Package | Content | Use |
|---|---|---|
| `RPBD_INSIGHT_<v>_web.zip` | `site/` (document root, see below), `deploy/headers.json`, this guide, licence files | static hosting |
| `RPBD_INSIGHT_<v>_offline.zip` | `RPBD_INSIGHT.html`, `guide/` (7 PDFs), `templates/`, `licenses/`, licence files, README | local use; identical to `site/download/…` |
| `RPBD_INSIGHT_<v>.html` | the offline file on its own | quick inspection |
| `SHA256SUMS.txt` | checksums of the three files above | integrity |

Layout of `site/`:

```
index.html                                   application (online build)
assets/index-<hash>.js, assets/style-<hash>.css
guide/RPBD_INSIGHT_User_Guide_<EN|DE|HR|ES|NL|FR|IT>.pdf
download/RPBD_INSIGHT_<v>_offline.zip
download/SHA256SUMS.txt                      checksums of all files in site/ (paths relative to the document root)
```

The application is a static page. It needs no database, no PHP or Node.js on the server, no accounts, no cookies and no server-side processing. After loading it makes no network requests (CSP `connect-src 'none'`). The PDFs and the offline package are downloaded from the same origin only when the user clicks them in the user guide (“Downloads”).

## 2. Address

A dedicated subdomain (planned: `https://rpbd.humainflow.com/`) is recommended: it gives the application its own origin, its own strict headers and separation from the browser storage of other sites. All paths are relative, so the package also works in a sub-path (for example `https://example.org/rpbd/`) without a new build; the headers must then be set for that path.

## 3. HTTPS and HSTS

- Serve over HTTPS only; redirect HTTP permanently (301) to the same HTTPS address.
- Set `Strict-Transport-Security: max-age=31536000` only after HTTPS works reliably on the host, and only for the application's own host name. The project's recommendation is not to use `includeSubDomains` or `preload` for the application subdomain.

## 4. Response headers

Canonical list: `deploy/headers.json` (used by `tools/serve-check.ts`).

| Header | Value |
|---|---|
| Content-Security-Policy | `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; media-src 'none'; frame-ancestors 'none'` |
| Strict-Transport-Security | `max-age=31536000` (see section 3) |
| X-Content-Type-Options | `nosniff` |
| Referrer-Policy | `no-referrer` |
| Permissions-Policy | `accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=()` |
| Cross-Origin-Opener-Policy | `same-origin` |
| Cross-Origin-Resource-Policy | `same-origin` |
| X-Frame-Options | `DENY` |
| `index.html` | `Cache-Control: no-cache` |
| `assets/*` | `Cache-Control: public, max-age=31536000, immutable` (file names contain a content hash) |
| `guide/*.pdf`, `download/*` | `Cache-Control: no-cache`, `Content-Disposition: attachment` |

MIME types: `.html` text/html; charset=utf-8 · `.js` text/javascript · `.css` text/css · `.pdf` application/pdf · `.zip` application/zip · `.txt` text/plain; charset=utf-8.

`index.html` also carries the CSP as a `<meta>` element; the header adds `frame-ancestors`. `style-src 'unsafe-inline'` is needed for inline style attributes of the charts; scripts are not affected. Do not add analytics, tracking or error-reporting services, and do not let the host modify content. Server logs are outside the application: the operator should document provider, content and retention period in its privacy notice.

### Example: nginx

```nginx
server {
  listen 80;
  server_name rpbd.example.org;
  return 301 https://rpbd.example.org$request_uri;
}
server {
  listen 443 ssl http2;
  server_name rpbd.example.org;
  root /var/www/rpbd/current;          # contents of site/
  index index.html;
  include /etc/nginx/snippets/rpbd-security.conf;   # the eight security headers with "always"
  location = /index.html { include /etc/nginx/snippets/rpbd-security.conf; add_header Cache-Control "no-cache" always; }
  location /assets/      { include /etc/nginx/snippets/rpbd-security.conf; add_header Cache-Control "public, max-age=31536000, immutable" always; }
  location ~ ^/(guide|download)/ {
    include /etc/nginx/snippets/rpbd-security.conf;
    add_header Cache-Control "no-cache" always;
    add_header Content-Disposition "attachment" always;
  }
}
```

`rpbd-security.conf` contains one line `add_header <Name> "<value>" always;` for each of the eight security headers in the table. In nginx, `add_header` in a `location` block replaces those of the server block, which is why the snippet is included in every block.

### Example: Apache (`.htaccess`, mod_headers and mod_rewrite)

```apache
RewriteEngine On
RewriteCond %{HTTPS} !=on
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
Header always set Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; media-src 'none'; frame-ancestors 'none'"
Header always set Strict-Transport-Security "max-age=31536000"
Header always set X-Content-Type-Options "nosniff"
Header always set Referrer-Policy "no-referrer"
Header always set Permissions-Policy "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=()"
Header always set Cross-Origin-Opener-Policy "same-origin"
Header always set Cross-Origin-Resource-Policy "same-origin"
Header always set X-Frame-Options "DENY"
AddType application/pdf .pdf
AddType application/zip .zip
<Files "index.html">
  Header always set Cache-Control "no-cache"
</Files>
<If "%{REQUEST_URI} =~ m#^/assets/#">
  Header always set Cache-Control "public, max-age=31536000, immutable"
</If>
<If "%{REQUEST_URI} =~ m#^/(guide|download)/#">
  Header always set Cache-Control "no-cache"
  Header always set Content-Disposition "attachment"
</If>
```

Check with the host whether `mod_headers` is available; otherwise set the headers in the host's control panel. Without header control only the meta CSP applies (without `frame-ancestors`); document this.

## 5. Deployment steps

1. Download the web package and run `sha256sum -c SHA256SUMS.txt`.
2. Unpack into a new, versioned directory (for example `/var/www/rpbd/releases/<v>/`). Put only the **contents of `site/`** into the document root. Do not publish sources, tests, `docs/` or `.git`.
3. In the document root run `sha256sum -c download/SHA256SUMS.txt` (all files of the site).
4. Point a symbolic link `current` to the new directory (atomic switch). Without shell access: upload by SFTP and switch the document root in the host's control panel.
5. Configure headers and redirect (sections 3 and 4); enable HSTS only after HTTPS has been verified.
6. Check the deployment (section 6).
7. **Rollback:** point `current` back to the previous release directory. There is no Service Worker and no manifest, so no cached old version remains in browsers.

## 6. Checks

**Before deployment (local, no public server):**

```bash
npm ci
npm run verify
npm run build:guide && npm run release
npm run serve-check                    # serve release/site/ over HTTP with deploy/headers.json and exercise it in a browser
npx tsx tools/offline-check.ts         # unpack the offline package and exercise it via file://
```

`serve-check` checks all security headers, the English start page, that only the own host is contacted while loading, that no request is made after loading (the browser is switched offline), that there are no console or CSP errors, that framing is refused, and the nine downloads (7 PDFs, offline package, checksum list) against `download/SHA256SUMS.txt` without leaving the application. Result: `out/serve-check.txt`. `offline-check` checks the package contents, the offline marker, the PDF links to `guide/` and that no request leaves `file:` (result: `out/offline-check.txt`).

**After deployment (on the real host, by the operator):**

- `curl -sI http://<host>/` → 301 to HTTPS.
- `curl -sI https://<host>/` → headers from section 4; `…/assets/<file>.js` → `immutable`; `…/guide/RPBD_INSIGHT_User_Guide_EN.pdf` → `application/pdf`, `attachment`.
- Compare `https://<host>/download/SHA256SUMS.txt` with `sha256sum` of a downloaded file.
- Browser developer tools: no requests after loading except deliberate downloads; no CSP messages.
- Smoke test in all seven languages: demo, template import, analysis, simulation, release, report, user guide, downloads, footer links (new tab).
- Then enable HSTS and check the header again.

## 7. Search engines

The online build (`site/index.html`) may be indexed: there is no robots restriction and it has a short English `<meta name="description">`. The offline file keeps `noindex`. A `robots.txt` or sitemap is not required.

## 8. Offline use

Unpack the offline package and open `RPBD_INSIGHT.html` in a current browser. No installation and no internet connection are needed. The file has its own strict CSP (script by SHA-256 hash, `connect-src 'none'`). The user guide is contained in the file; the PDFs are in the folder `guide/` and linked from the user guide under “Downloads”.

## 9. Out of scope

No accounts, no paywall, no database, no server-side analysis or AI, no telemetry, no automatic data transfer, no Service Worker. External links (HUMAINFLOW, legal notice, privacy notice, method publication) open only on click in a new tab, without referrer and without project data. The legal notice and privacy notice of the operator are not part of this repository.
