# RPBD INSIGHT – Installation und Hosting

**Stand:** 1.0.0-rc.1 (AP05) · **Status:** Anleitung. Es wurde nichts auf einem öffentlichen Server eingerichtet oder veröffentlicht. Die Veröffentlichung setzt die ausdrückliche Freigabe des Projektverantwortlichen voraus (Checkliste `docs/RELEASE_SIGNOFF_CHECKLIST.md`).

## 1. Was ausgeliefert wird

| Paket | Inhalt | Einsatz |
|---|---|---|
| Webpaket `RPBD_INSIGHT_1.0.0-rc.1_web.zip` | `dist/`: `index.html`, `assets/` (JS, CSS, eingebettete Schriften) sowie `deploy/` mit Kopfzeilen-Vorlagen | statisches Hosting, z. B. `https://rpbd.humainflow.com/` |
| Offline-Paket `RPBD_INSIGHT_1.0.0-rc.1_offline.zip` | `RPBD_INSIGHT.html` (eine Datei), Benutzerhandbuch als PDF in sieben Sprachen, Eingabevorlagen, Lizenzen | lokale Nutzung ohne Server und ohne Internet |
| Vorschau `RPBD_INSIGHT_1.0.0-rc.1_Vorschau.html` | identisch mit der Offline-Datei | Sichtprüfung |

Die Anwendung ist eine statische Seite. Sie braucht **keine** Datenbank, kein PHP, kein Node.js auf dem Server, keine Konten, keine Cookies und keine serverseitige Verarbeitung. Nach dem Laden stellt sie keine Netzwerkanfragen mehr (CSP `connect-src 'none'`). Das ist mit `npm run serve-check` geprüft (Abschnitt 6).

## 2. Ziel-Adresse: Subdomain oder Pfad

| | `https://rpbd.humainflow.com/` (Subdomain, Ziel laut Auftrag) | `https://www.humainflow.com/rpbd/` (Pfad, Alternative) |
|---|---|---|
| Herkunft (Origin) | eigene Origin: Sprachwahl im Browser-Speicher und Sicherheitsrichtlinien sind von der Hauptseite getrennt | gleiche Origin wie die Hauptseite: Speicher und Skripte der Hauptseite teilen sich die Origin mit der App |
| Kopfzeilen | eigene, strenge CSP ohne Rücksicht auf die Hauptseite | CSP muss für den Pfad gesondert gesetzt werden; Regeln der Hauptseite können kollidieren |
| Zertifikat | zusätzlicher DNS-Eintrag und Zertifikat für die Subdomain (Let’s Encrypt o. ä., kostenfrei) | vorhandenes Zertifikat genügt |
| Rechtstexte | Geltungsbereich von Impressum und Datenschutz auf die Subdomain erstrecken | Hauptseite deckt den Pfad meist bereits ab (prüfen) |
| Build | unverändert (`base './'`, relative Pfade) | unverändert lauffähig, da alle Pfade relativ sind |
| Bewertung | technisch empfohlen (Trennung der Origins) | möglich, wenn eine Subdomain nicht gewünscht ist |

Die Entscheidung trifft der Projektverantwortliche (N9, E-16).

## 3. HTTPS

- Nur HTTPS. HTTP leitet dauerhaft (301) auf dieselbe HTTPS-Adresse um.
- Ein kostenfreies, automatisch erneuertes Zertifikat genügt (z. B. Let’s Encrypt über den Hoster). Kostenpflichtige Zertifikate sind nicht nötig.
- `Strict-Transport-Security` erst setzen, wenn HTTPS stabil funktioniert. Vorschlag: `max-age=31536000` ohne `includeSubDomains` und ohne `preload`. `includeSubDomains` nur, wenn **alle** Subdomains von humainflow.com dauerhaft HTTPS anbieten (Entscheidung E-17).

## 4. Empfohlene Antwort-Kopfzeilen

Kanonische Liste: `deploy/headers.json` (von `tools/serve-check.ts` verwendet).

| Kopfzeile | Wert |
|---|---|
| Content-Security-Policy | `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; media-src 'none'; frame-ancestors 'none'` |
| Strict-Transport-Security | `max-age=31536000` |
| X-Content-Type-Options | `nosniff` |
| Referrer-Policy | `no-referrer` |
| Permissions-Policy | `accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=()` |
| Cross-Origin-Opener-Policy | `same-origin` |
| Cross-Origin-Resource-Policy | `same-origin` |
| X-Frame-Options | `DENY` |
| Cache-Control für `index.html` | `no-cache` |
| Cache-Control für `assets/*` | `public, max-age=31536000, immutable` (Dateinamen enthalten einen Inhalts-Hash) |

Hinweise:

- `index.html` enthält dieselbe CSP zusätzlich als `<meta>`. Die Kopfzeile ergänzt `frame-ancestors`, das als Meta-Angabe nicht wirkt.
- `style-src 'unsafe-inline'` ist nötig, weil die Oberfläche Inline-Stilattribute für Diagramme setzt. Skripte sind davon nicht betroffen (`script-src 'self'`).
- Keine Analyse-, Tracking- oder Fehlermeldedienste einbinden. Keine Kopfzeilen oder Server-Module, die Inhalte nachträglich verändern (z. B. Skript-Injektion durch Hoster-Werbung oder „Optimierer“).
- Server-Logs: welche Daten der Hoster protokolliert und wie lange, ist mit dem Hoster zu klären und in der Datenschutzerklärung anzugeben (Vorschlag: `docs/PRIVACY_SUPPLEMENT_PROPOSAL.md`).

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
  root /var/www/rpbd/current;          # entpacktes dist/
  index index.html;
  add_header Content-Security-Policy "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; media-src 'none'; frame-ancestors 'none'" always;
  add_header Strict-Transport-Security "max-age=31536000" always;
  add_header X-Content-Type-Options "nosniff" always;
  add_header Referrer-Policy "no-referrer" always;
  add_header Permissions-Policy "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=(), browsing-topics=()" always;
  add_header Cross-Origin-Opener-Policy "same-origin" always;
  add_header Cross-Origin-Resource-Policy "same-origin" always;
  add_header X-Frame-Options "DENY" always;
  location = /index.html { add_header Cache-Control "no-cache" always; }
  location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable" always; }
}
```

(In nginx ersetzen `add_header` in einem `location`-Block die Kopfzeilen des Server-Blocks; in der Praxis die Sicherheitskopfzeilen in einer Include-Datei bündeln und in beiden `location`-Blöcken einbinden.)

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
<Files "index.html">
  Header always set Cache-Control "no-cache"
</Files>
<If "%{REQUEST_URI} =~ m#^/assets/#">
  Header always set Cache-Control "public, max-age=31536000, immutable"
</If>
```

Viele Shared-Hosting-Angebote (z. B. STRATO) erlauben `.htaccess`. Ob `mod_headers` verfügbar ist, ist beim Hoster zu prüfen; sonst die Kopfzeilen über die Hoster-Oberfläche setzen. Bei einem reinen Datei-Hoster ohne Kopfzeilen-Steuerung gilt nur die Meta-CSP (ohne `frame-ancestors`); das ist zu dokumentieren.

## 5. Bereitstellung

1. Webpaket herunterladen, SHA-256 mit `SHA256SUMS.txt` des Prüfpakets vergleichen.
2. In ein neues, versioniertes Verzeichnis entpacken (z. B. `/var/www/rpbd/releases/1.0.0-rc.1/`). Nur den Inhalt von `dist/` in den Document Root; keine Quellen, Tests, `docs/` oder `.git` öffentlich ablegen.
3. Symbolischen Verweis `current` auf das neue Verzeichnis setzen (atomarer Wechsel). Ohne Shell: Verzeichnis per SFTP hochladen und den Document Root in der Hoster-Oberfläche umstellen.
4. Kopfzeilen und Umleitung wie in Abschnitt 3 und 4 einrichten.
5. Prüfung nach dem Deployment (Abschnitt 6).
6. **Rückfall:** `current` auf das vorherige Release-Verzeichnis zurücksetzen. Alte Releases mindestens bis zum nächsten erfolgreichen Release aufbewahren.

Kein Service Worker, kein Manifest: Es gibt keine zwischengespeicherte Altversion, die nach einem Rückfall stehen bleibt. `index.html` wird nicht gecacht, Assets sind über ihren Hash versioniert.

## 6. Prüfung

**Vor dem Deployment (lokal, ohne öffentlichen Server):**

```bash
npm ci
npm run verify          # Typprüfung, Tests, Gegenprüfungen, Doku-, Vorlagen- und SBOM-Abgleich, Build
npm run serve-check     # dist/ über HTTP mit deploy/headers.json ausliefern und im Browser bedienen
```

`serve-check` prüft: alle empfohlenen Kopfzeilen kommen an, die Startseite ist englisch, beim Laden nur Anfragen an den eigenen Host, nach dem Laden keine weitere Anfrage (Demo, Analyse, Freigabe, Handbuch und Lizenzen im Offline-Zustand des Browsers bedient), keine Konsolen- oder CSP-Fehler, Einbettung in einen fremden Rahmen blockiert. Ergebnis: `out/serve-check.txt`.

**Nach dem Deployment (am echten Host, durch den Betreiber):**

- `curl -sI http://rpbd.humainflow.com/` → 301 auf HTTPS.
- `curl -sI https://rpbd.humainflow.com/` → alle Kopfzeilen aus Abschnitt 4; `curl -sI https://rpbd.humainflow.com/assets/<datei>.js` → `immutable`.
- Browser mit Entwicklerwerkzeugen: Netzwerkreiter nach dem Laden leer; keine CSP-Meldungen in der Konsole.
- Startseite englisch; Sprache wechseln; Demo laden; Analyse, Simulation, Freigabe, Bericht drucken; Handbuch; Footer-Verweise (Impressum, Datenschutz, HUMAINFLOW) öffnen in neuem Tab.
- Optional: Prüfung mit einem externen Kopfzeilen-Prüfdienst. Dabei werden keine Daten übertragen, nur die öffentliche Adresse.

## 7. Suchmaschinen

Offline-Datei und Online-Fassung tragen im Release Candidate `<meta name="robots" content="noindex">`. Das verhindert eine Indexierung, solange die Veröffentlichung nicht freigegeben ist. Ob die öffentliche Seite von Suchmaschinen gefunden werden soll, entscheidet der Projektverantwortliche (E-15). Für eine Indexierung wird die Angabe für die Online-Fassung in `tools/build-offline.ts` entfernt und neu gebaut; die Offline-Datei behält sie.

## 8. Offline-Nutzung

`RPBD_INSIGHT.html` lokal speichern und mit einem aktuellen Browser öffnen. Keine Installation, kein Internet nötig. Die Datei hat eine eigene, strenge CSP (Skript nur per SHA-256-Hash, `connect-src 'none'`). Das Handbuch ist in der Datei enthalten; die PDFs liegen im Offline-Paket unter `guide/`.

## 9. Was ausdrücklich nicht vorgesehen ist

Kein Konto, keine Bezahlschranke, keine Datenbank, keine serverseitige Analyse oder KI, keine Telemetrie, kein automatischer Datentransfer, kein Service Worker. Externe Verweise (HUMAINFLOW, Impressum, Datenschutz, Publikation) öffnen sich nur auf Klick, in einem neuen Tab, ohne Referrer und ohne Projektdaten.
