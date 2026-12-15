# RPBD INSIGHT – Research Core (AP01)

Deterministische, getestete Berechnungsengine und sicherer Datenimport für die Methode *Relative Pay Band Development* (Logara 2026, doi:10.58257/IJPREMS50931). Diese Version enthält noch **keine Benutzeroberfläche** (folgt in AP02), wurde nicht veröffentlicht und hat keine KI-Anbindung.

## Schnellstart

```bash
npm ci
npm run verify   # Typprüfung, 163 Tests mit Abdeckung, unabhängige Gegenprüfung (Python)
```

Voraussetzungen: Node 22 (`.nvmrc`), Python ≥ 3.9 (nur Standardbibliothek) für die Gegenprüfung.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/math/` | exakte rationale Arithmetik (BigInt) |
| `src/domain/` | Datenmodell, Methodenversionen, reason codes, Importcodes |
| `src/engine/` | RPBD, Δ, Intervall-Δ, Klassifikation, feste Kohorte, Quantilindikator (experimentell), Aggregatmodus |
| `src/import/` | CSV (RFC 4180), ZIP-/XML-/XLSX-Datenleser, Zellinterpretation, Validierung, Vorschau und atomarer Commit |
| `src/privacy/` | Typgrenze `PrivacySafeResult` (Filter folgt in AP04) |
| `src/i18n/` | DE/EN-Texte zu allen Codes |
| `tests/` | Golden-Master, Unit-, Sicherheits-, Eigenschafts-, Architektur- und Leistungstests; Fixtures |
| `reference/` | unabhängige Python-Referenz (AP00) und Vergleichsskript |
| `tools/` | Export der Engine-Ergebnisse für die Gegenprüfung |
| `docs/` | Spezifikationsnachtrag N1, AP01-Bericht, METHOD, TESTING, ADR-0001/0002, Privacy-Policy v1 |

## Beispiel

```ts
import { importFile, commitImport, analyze, DEFAULT_OPTIONS, R } from './src';

const preview = importFile(bytes, { fileName: 'daten.xlsx', locale: 'de', idMode: 'perGroup' });
if (!preview.ok) console.table(preview.issues);            // Codes + Zeile/Spalte, keine Beträge
const c = commitImport(null, preview, 'replace');
if (c.ok) {
  const result = analyze(c.project, { ...DEFAULT_OPTIONS, basis: 'TOTAL' });
  const y = result.groups[0].years[0];
  R.toFixed(y.rpbd!, 4);                                    // exakte Dezimaldarstellung
}
```
