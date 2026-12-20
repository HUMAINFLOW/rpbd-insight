# RPBD INSIGHT – Installation und Hosting

**Stand:** 1.0.0 · **Status:** Anleitung. Auf einem öffentlichen Server wurde nichts eingerichtet und nichts veröffentlicht. Veröffentlicht wird erst nach der abschließenden Freigabe des Projektverantwortlichen und nach der Prüfung der Hostingumgebung (`docs/RELEASE_SIGNOFF_CHECKLIST.md`).

**Entscheidungen (N10):** E-15 Indexierung der Online-Fassung aktiv · E-16 Zieladresse `https://rpbd.humainflow.com/`, sofern kostenfreies HTTPS möglich ist · E-17 HSTS nur für die Anwendungs-Subdomain, ohne `includeSubDomains` und ohne `preload`, erst nach erfolgreicher HTTPS-Einrichtung · E-19 Geltung der zentralen Rechtstexte vor Veröffentlichung bestätigen, keine eigenständige Änderung.

## 1. Was ausgeliefert wird

| Paket | Inhalt | Einsatz |
|---|---|---|
| `RPBD_INSIGHT_1.0.0_web.zip` | `site/` (Document Root, siehe unten), `deploy/headers.json`, diese Anleitung, Lizenzen | statisches Hosting |
| `RPBD_INSIGHT_1.0.0_offline.zip` | `RPBD_INSIGHT.html`, `guide/` (7 PDFs), `templates/`, `licenses/`, README | lokale Nutzung; identisch mit `site/download/…` |
| `RPBD_INSIGHT_1.0.0.html` | die Offline-Datei einzeln | Sichtprüfung |
| `SHA256SUMS.txt` | Prüfsummen der drei Dateien | Integrität |

Aufbau von `site/`:

```
index.html                                   Anwendung (Online-Fassung)
assets/index-<hash>.js, assets/style-<hash>.css
guide/RPBD_INSIGHT_User_Guide_<EN|DE|HR|ES|NL|FR|IT>.pdf
download/RPBD_INSIGHT_1.0.0_offline.zip
download/SHA256SUMS.txt                      Prüfsummen aller Dateien von site/ (Pfade relativ zum Document Root)
```

Die Anwendung ist eine statische Seite. Sie braucht **keine** Datenbank, kein PHP, kein Node.js auf dem Server, keine Konten, keine Cookies und keine serverseitige Verarbeitung. Nach dem Laden stellt sie keine Netzwerkanfragen mehr (CSP `connect-src 'none'`). PDFs und Offline-Paket werden nur auf Klick im Benutzerhandbuch („Downloads“) von derselben Adresse heruntergeladen. Erzeugt werden die Pakete reproduzierbar mit `npm run build && npm run build:guide && npm run release` (Ergebnis `release/`).

## 2. Zieladresse

Bevorzugt `https://rpbd.humainflow.com/` (E-16): eigene Origin, eigene strenge Kopfzeilen, Trennung vom Browser-Speicher der Hauptseite. Voraussetzung ist ein kostenfreies, automatisch erneuertes TLS-Zertifikat für die Subdomain (z. B. Let’s Encrypt über den Hoster). Ist das nicht möglich, entscheidet der Projektverantwortliche erneut. Die Alternative `https://www.humainflow.com/rpbd/` funktioniert technisch ohne neuen Build (alle Pfade sind relativ); die Kopfzeilen sind dann für den Pfad zu setzen.

## 3. HTTPS und HSTS

- Nur HTTPS. HTTP leitet dauerhaft (301) auf dieselbe HTTPS-Adresse um.
- Keine kostenpflichtigen Zertifikate.
- **HSTS (E-17):** erst setzen, wenn HTTPS auf der Subdomain stabil funktioniert, und nur dort: `Strict-Transport-Security: max-age=31536000` – **ohne** `includeSubDomains`, **ohne** `preload`. Nicht auf `humainflow.com` oder `www.humainflow.com` übertragen.

## 4. Antwort-Kopfzeilen

Kanonische Liste: `deploy/headers.json` (von `tools/serve-check.ts` verwendet).

| Kopfzeile | Wert |
|---|---|
| Content-Security-Policy | `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; media-src 'none'; frame-ancestors 'none'` |
| Strict-Transport-Security | `max-age=31536000` (siehe E-17) |
| X-Content-Type-Options | `nosniff` |
| Referrer-Policy | `no-referrer` |
| Permissions-Policy | `accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=()` |
| Cross-Origin-Opener-Policy | `same-origin` |
| Cross-Origin-Resource-Policy | `same-origin` |
| X-Frame-Options | `DENY` |
| `index.html` | `Cache-Control: no-cache` |
| `assets/*` | `Cache-Control: public, max-age=31536000, immutable` (Dateinamen enthalten einen Inhalts-Hash) |
| `guide/*.pdf`, `download/*` | `Cache-Control: no-cache`, `Content-Disposition: attachment` |

MIME-Typen: `.html` text/html; charset=utf-8 · `.js` text/javascript · `.css` text/css · `.pdf` application/pdf · `.zip` application/zip · `.txt` text/plain; charset=utf-8.

Hinweise: `index.html` enthält die CSP zusätzlich als `<meta>`; die Kopfzeile ergänzt `frame-ancestors`. `style-src 'unsafe-inline'` ist für Inline-Stilattribute der Diagramme nötig; Skripte sind davon nicht betroffen. Keine Analyse-, Tracking- oder Fehlermeldedienste, keine Inhaltsveränderung durch den Hoster. Server-Logs: Anbieter, Inhalt und Frist klären und in der Datenschutzerklärung angeben (Vorschlag `docs/PRIVACY_SUPPLEMENT_PROPOSAL.md`, E-19).

### Beispiel nginx

```nginx
server {
  listen 80;
  server_name rpbd.humainflow.com;
  return 301 https://rpbd.humainflow.com$request_uri;
}
server {
  listen 443 ssl http2;
  server_name rpbd.humainflow.com;
  root /var/www/rpbd/current;          # Inhalt von site/
  index index.html;
  include /etc/nginx/snippets/rpbd-security.conf;   # die acht Sicherheitskopfzeilen mit "always"
  location = /index.html { include /etc/nginx/snippets/rpbd-security.conf; add_header Cache-Control "no-cache" always; }
  location /assets/      { include /etc/nginx/snippets/rpbd-security.conf; add_header Cache-Control "public, max-age=31536000, immutable" always; }
  location ~ ^/(guide|download)/ {
    include /etc/nginx/snippets/rpbd-security.conf;
    add_header Cache-Control "no-cache" always;
    add_header Content-Disposition "attachment" always;
  }
}
```

`rpbd-security.conf` enthält je eine Zeile `add_header <Name> "<Wert>" always;` für die acht Sicherheitskopfzeilen der Tabelle (in nginx ersetzen `add_header` eines `location`-Blocks die des Server-Blocks, deshalb die Einbindung in jedem Block).

### Beispiel Apache (`.htaccess`, mod_headers und mod_rewrite)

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

Ob `mod_headers` verfügbar ist, beim Hoster prüfen; sonst Kopfzeilen über die Hoster-Oberfläche setzen. Ohne Kopfzeilen-Steuerung gilt nur die Meta-CSP (ohne `frame-ancestors`); das ist zu dokumentieren.

## 5. Bereitstellung

1. Webpaket herunterladen; `sha256sum -c SHA256SUMS.txt`.
2. In ein neues, versioniertes Verzeichnis entpacken (z. B. `/var/www/rpbd/releases/1.0.0/`); nur den **Inhalt von `site/`** in den Document Root. Keine Quellen, Tests, `docs/` oder `.git` öffentlich ablegen.
3. Im Document Root `sha256sum -c download/SHA256SUMS.txt` ausführen (alle Dateien der Website).
4. Symbolischen Verweis `current` auf das neue Verzeichnis setzen (atomarer Wechsel). Ohne Shell: per SFTP hochladen und den Document Root in der Hoster-Oberfläche umstellen.
5. Kopfzeilen und Umleitung einrichten (Abschnitte 3 und 4); HSTS erst nach erfolgreicher HTTPS-Prüfung.
6. Prüfung nach dem Deployment (Abschnitt 6).
7. **Rückfall:** `current` auf das vorherige Release-Verzeichnis zurücksetzen. Kein Service Worker, kein Manifest: keine zwischengespeicherte Altversion.

## 6. Prüfung

**Vor dem Deployment (lokal, ohne öffentlichen Server):**

```bash
npm ci
npm run verify                         # Typen, Tests, Gegenprüfungen, Doku/Vorlagen/SBOM aktuell, Build
npm run build:guide && npm run release # PDFs und Release-Pakete nach release/
npm run serve-check                    # release/site/ über HTTP mit deploy/headers.json im Browser bedienen
npx tsx tools/offline-check.ts         # Offline-Paket entpacken und über file:// bedienen
```

`serve-check` prüft: alle Sicherheitskopfzeilen, englische Startseite, beim Laden nur eigener Host, nach dem Laden keine Anfrage (Bedienung im Offline-Zustand des Browsers), keine Konsolen-/CSP-Fehler, Rahmenverbot, und die neun Downloads (7 PDFs, Offline-Paket, Prüfsummenliste) gegen `download/SHA256SUMS.txt`, ohne dass die Anwendung verlassen wird. Ergebnis `out/serve-check.txt`. `offline-check` prüft Paketinhalt, Offline-Kennung, PDF-Verweise auf `guide/`, keine Anfragen außerhalb `file:` (Ergebnis `out/offline-check.txt`).

**Nach dem Deployment (am echten Host, durch den Betreiber):**

- `curl -sI http://rpbd.humainflow.com/` → 301 auf HTTPS.
- `curl -sI https://rpbd.humainflow.com/` → Kopfzeilen aus Abschnitt 4; `…/assets/<datei>.js` → `immutable`; `…/guide/RPBD_INSIGHT_User_Guide_EN.pdf` → `application/pdf`, `attachment`.
- `curl -s https://rpbd.humainflow.com/download/SHA256SUMS.txt` und eine heruntergeladene Datei mit `sha256sum` vergleichen.
- Browser mit Entwicklerwerkzeugen: nach dem Laden keine Anfragen außer bewussten Downloads; keine CSP-Meldungen.
- Smoke-Test in sieben Sprachen: Demo, Import einer Vorlage, Analyse, Simulation, Freigabe, Bericht, Handbuch, Downloads, Footer-Verweise (neuer Tab).
- Danach HSTS aktivieren (E-17) und Kopfzeile erneut prüfen.

## 7. Suchmaschinen (E-15)

Die Online-Fassung (`site/index.html`) ist indexierbar: keine Robots-Sperre, kurze englische Beschreibung (`<meta name="description">`). Die Offline-Datei behält `noindex`. Keine `robots.txt` und keine Sitemap nötig; der Betreiber kann sie ergänzen.

## 8. Offline-Nutzung

Offline-Paket entpacken und `RPBD_INSIGHT.html` in einem aktuellen Browser öffnen. Keine Installation, kein Internet nötig. Eigene strenge CSP (Skript per SHA-256-Hash, `connect-src 'none'`). Das Handbuch ist in der Datei enthalten; die PDFs liegen im Ordner `guide/` und sind im Handbuch unter „Downloads“ verlinkt.

## 9. Was ausdrücklich nicht vorgesehen ist

Kein Konto, keine Bezahlschranke, keine Datenbank, keine serverseitige Analyse oder KI, keine Telemetrie, kein automatischer Datentransfer, kein Service Worker. Externe Verweise (HUMAINFLOW, Impressum, Datenschutz, Publikation) öffnen sich nur auf Klick in einem neuen Tab, ohne Referrer und ohne Projektdaten.
