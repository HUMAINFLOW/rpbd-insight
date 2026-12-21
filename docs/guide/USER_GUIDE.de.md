# RPBD INSIGHT – Benutzerhandbuch

_RPBD INSIGHT 1.0 · HUMAINFLOW Research Lab · Alle Beispiele verwenden synthetische Daten._

## Wofür das Werkzeug gedacht ist {#purpose}

Gehälter können insgesamt steigen, ohne dass sich die Abstände zwischen ihnen in gleicher Weise verändern. RPBD INSIGHT hilft Ihnen, Vergütungsstrukturen innerhalb vergleichbarer Tätigkeitsgruppen zu untersuchen, ihre Entwicklung über mehrere Jahre zu verfolgen und hypothetische Gehaltsanpassungen durchzurechnen, bevor etwas entschieden wird.

Das Werkzeug vergleicht den Abstand zwischen dem niedrigsten und dem höchsten Gehalt einer Gruppe mit ihrem typischen Gehaltsniveau, dem Median. Dieses Verhältnis ist die **Relative Pay Band Development (RPBD)** nach Logara (2026).

RPBD INSIGHT richtet sich an HR-Fachleute, Vergütungsspezialistinnen und -spezialisten, Führungskräfte und Forschende. Die Nutzung ist kostenlos und läuft vollständig in Ihrem Browser. RPBD INSIGHT ist Open-Source-Software: Der Quellcode steht unter der MIT-Lizenz, dieses Handbuch unter CC BY 4.0 (Seite **Lizenzen**).

> Die Ergebnisse sind Anlässe für eine fachliche Prüfung. Sie bewerten weder Gehaltsgerechtigkeit noch Diskriminierung oder Rechtskonformität und empfehlen keine individuellen Gehälter.

## In fünf Minuten starten {#start}

1. **Werkzeug öffnen.** Öffnen Sie die Website oder die Offline-Datei `RPBD_INSIGHT.html`. Beim ersten Aufruf ist die Oberfläche englisch; eine andere Sprache wählen Sie in der Kopfzeile. Der Browser speichert nur diese Wahl.
2. **Demodaten laden.** Wählen Sie auf der Startseite **Demodaten laden**. Die Demo enthält vier synthetische Vergleichsgruppen von 2022 bis 2026 mit Zu- und Abgängen, einem Ausreißer, einer Datenlücke und einem Strukturbruch.
3. **Übersicht.** Jede Vergleichsgruppe erscheint als Stapel von Schichten, eine je Jahr. Je breiter eine Schicht, desto größer die relative Spreizung.
4. **Analyse.** Wählen Sie Gruppen und einen Zeitraum. Vergleichen Sie RPBD, Median und Spannweite und lesen Sie die Interpretation unter den Diagrammen.
5. **Simulation.** Legen Sie ein Szenario an, zum Beispiel denselben Betrag für alle, und vergleichen Sie es mit dem Ist-Jahr. Die Ist-Daten bleiben unverändert.
6. **Berichte.** Erstellen Sie eine Freigabe und sehen Sie sich die geschützte Kommunikationsansicht an, die nur gefilterte, gerundete Ergebnisse zeigt.

Die Fragezeichen neben Kennzahlen und Funktionen öffnen den **RPBD GUIDE** mit kurzen Erklärungen. Die Seite **Methode** enthält Formel, Erweiterungen, Grenzen und Glossar.

## Die RPBD an einem Beispiel verstehen {#example}

Eine Vergleichsgruppe besteht aus drei Personen. Im Folgejahr verdient jede von ihnen 10.000 € mehr. Die absolute Spannweite bleibt gleich, ihr Verhältnis zum Median wird aber kleiner.

| Kennzahl | 2025 | 2026 |
|---|---|---|
| Minimum | 40.000 € | 50.000 € |
| Median | 50.000 € | 60.000 € |
| Maximum | 60.000 € | 70.000 € |
| Spannweite (Max − Min) | 20.000 € | 20.000 € |
| RPBD | 40,0 % | 33,3 % |

RPBD = (Maximum − Minimum) / Median. 2025 beträgt die Spannweite von 20.000 € genau 40 % des Medians; 2026 ist dieselbe Spannweite nur 33,3 % des höheren Medians. Die RPBD sinkt um rund 6,7 Prozentpunkte (Pp), obwohl sich kein absoluter Abstand verringert hat.

Die Differenz zweier RPBD-Werte wird in Prozentpunkten angegeben: Von 40,0 % auf 33,3 % sind rund −6,7 Pp, nicht −6,7 % relativ.

| Einstufung | Was sie beschreibt |
|---|---|
| Konvergenz | Die RPBD sinkt um mehr als die Toleranz. |
| Stabil | Die Veränderung liegt innerhalb der Toleranz (Standard ±1 Pp). |
| Divergenz | Die RPBD steigt um mehr als die Toleranz. |

> Eine niedrigere RPBD bedeutet eine geringere Spreizung im Verhältnis zum Median. Sie bedeutet nicht, dass die Vergütung gerechter geworden ist, und „stabil“ heißt nicht, dass die Gehälter gleich geblieben sind.

## Daten vorbereiten {#data}

Legen Sie zuerst eine begründbare Vergleichsgruppe fest, etwa Personen mit vergleichbaren Aufgaben und Verantwortungsniveaus. Eine organisatorische Abteilung ist nicht automatisch eine geeignete Vergleichsgruppe. Dokumentieren Sie Ihre Kriterien, vor allem wenn sich Rollen oder Gruppendefinitionen im Zeitverlauf ändern.

| Spalte (EN / DE) | Inhalt |
|---|---|
| Group / Gruppe | Vergleichsgruppe, zum Beispiel A oder Softwareentwicklung. |
| Employee ID / Mitarbeiter-ID | Stabiles Pseudonym, zum Beispiel P001. Keine Namen. |
| Year / Jahr | Kalenderjahr von 2000 bis 2100. |
| Base pay / Grundgehalt | Vergleichbarer jährlicher Vollzeitbetrag in Euro, größer als 0. |
| Allowances / Zulagen | Jährlicher Betrag in Euro; 0 bedeutet keine; leer bedeutet unbekannt. |
| Group ID / Gruppen-ID (optional) | Stabiler Gruppenschlüssel unabhängig vom Gruppennamen. |

Beispiel im Langformat (eine Zeile je Person, Gruppe und Jahr, synthetische Werte):

| Gruppe | Mitarbeiter-ID | Jahr | Grundgehalt | Zulagen |
|---|---|---|---|---|
| A | P001 | 2025 | 40000 | 0 |
| A | P002 | 2025 | 50000 | 0 |
| A | P001 | 2026 | 50000 | 0 |
| A | P002 | 2026 | 60000 | 0 |

- Verwenden Sie genau eine Zeile je Person, Gruppe und Jahr. Englische und deutsche Spaltenüberschriften werden erkannt.
- Wählen Sie den ID-Modus, der zu Ihren Pseudonymen passt: **global eindeutig** (empfohlen; Überschneidungen zwischen Gruppen sind dann erkennbar) oder **je Gruppe eindeutig**.
- Formatieren Sie ID-Zellen in Excel als Text, besonders bei führenden Nullen.
- Verwenden Sie dieselbe Währung, denselben Jahresbezug und vergleichbare Vollzeitäquivalente. Das Werkzeug rechnet Teilzeit, unterjährige Beschäftigung oder Währungen nicht um.
- Erfassen Sie nur die Daten, die Sie benötigen. Synthetische Eingabevorlagen (XLSX, CSV und Aggregatdaten) sind Teil des Offline-Pakets (Ordner `templates/`), das Sie oben auf dieser Seite herunterladen können.

## Import, manuelle Erfassung und Aggregatdaten {#import}

### Datei importieren

1. Wählen Sie **Daten → Import** (oder auf der Startseite **Daten importieren**). Unterstützt werden CSV- und XLSX-Dateien; enthält eine Arbeitsmappe mehrere Blätter, wählen Sie das relevante aus.
2. Prüfen und bestätigen Sie das Zahlenformat der Datei (zum Beispiel 1.234,56 oder 1,234.56) und den ID-Modus. Das Zahlenformat der Datei ist unabhängig von der Sprache der Oberfläche.
3. Lesen Sie alle Fehler und Warnungen in der Vorschau. Fehler müssen korrigiert werden. Warnungen sind Prüfanlässe, keine Bestätigung, dass die Daten richtig sind.
4. Entscheiden Sie, ob vorhandene Daten ersetzt oder zusammengeführt werden, prüfen Sie die Auswirkung und bestätigen Sie.

Dateien sind auf 10 MiB und 50.000 Datenzeilen begrenzt. Die Quelldatei wird nie verändert. Formeln, doppelte Beobachtungen, ungültige Beträge und bestimmte problematische Dateistrukturen werden abgewiesen; exportieren Sie Formelergebnisse vorher als Werte. Das Einlesen wurde mit synthetischen Dateien geprüft, die RPBD INSIGHT und LibreOffice geschrieben haben; Dateien anderer Tabellenprogramme sind nicht verifiziert.

### Manuell erfassen und bearbeiten

Unter **Daten → Erfassen und bearbeiten** ergänzen oder ändern Sie Beobachtungen. Änderungen werden zunächst als Entwurf geführt: Sie können einzelne Schritte rückgängig machen, den Entwurf verwerfen oder alle Änderungen ausdrücklich übernehmen.

Unter **Daten → Vergleichsgruppen** pflegen Sie Gruppenbezeichnungen und Beschreibungen und markieren Strukturbruchjahre. Ein Strukturbruch ist eine Änderung der Gruppendefinition, die Vergleiche über dieses Jahr hinweg einschränkt.

### Nur Aggregatdaten

Wenn nur Zusammenfassungen vorliegen, wählen Sie auf der Startseite **Aggregierte Daten erfassen**. Erfassen Sie je Gruppe, Jahr und Entgeltbasis die Zahl der Personen, das Minimum, den Median und das Maximum. Das Werkzeug berechnet daraus die RPBD und die Veränderungen zum Vorjahr. Feste Kohorten, der Quantilsindikator und die Simulation sind bei Aggregatdaten nicht verfügbar, weil die Zusammensetzung der Gruppen unbekannt ist.

## Projektdateien {#project}

Unter **Daten → Projektdatei** speichern Sie den bestätigten Projektstand als `.json`-Datei: Daten, Gruppenbezeichnungen, Einstellungen, gespeicherte Szenarien und das Freigabeprotokoll. Bestätigen Sie zuvor den Vertraulichkeitshinweis. Die Datei enthält individuelle Vergütungsdaten und ist nicht verschlüsselt; bewahren Sie sie nur an einem dafür autorisierten Ort auf.

**Projektdatei wählen** öffnet ein gespeichertes Projekt. Die Datei wird vollständig geprüft, bevor sie den aktuellen Arbeitsstand ersetzt. Projektdateien früherer Versionen werden umgewandelt; das Werkzeug weist darauf hin, wenn eine Datei kein Freigabeprotokoll enthielt.

**Einstellungen → Alles löschen** entfernt Daten, Entwürfe, Szenarien, Ergebnisse und Einstellungen aus dem Arbeitsspeicher. Bereits heruntergeladene oder weitergegebene Dateien sind davon nicht betroffen.

## Entgeltbasis, Kohorte und Toleranz {#settings}

Die Analyseeinstellungen gelten für alle Ansichten und werden mit der Projektdatei gespeichert.

| Einstellung | Bedeutung |
|---|---|
| Grundgehalt (BASE) | Nur das Grundgehalt. Unbekannte Zulagen spielen keine Rolle. |
| Gesamtvergütung (TOTAL) | Grundgehalt plus bekannte Zulagen. Unbekannte Zulagen blockieren den Wert standardmäßig; alternativ können Zeilen mit unbekannten Zulagen ausgeschlossen werden, was ausgewiesen wird. |
| Dynamische Kohorte | In jedem Jahr alle Personen, die in diesem Jahr mit gültigen Werten beobachtet wurden. |
| Feste Kohorte | Nur Personen mit gültigen Werten in jedem Jahr des Zeitraums. |
| Toleranz ε | Schwelle für die Einstufung, Standard ±1 Pp; 0 entspricht dem Paper. Kein Signifikanztest. |

## RPBD und der experimentelle Quantilsindikator {#indicators}

Die RPBD wird exakt als Bruch aus den Werten in Cent berechnet und nur für die Anzeige gerundet (eine Nachkommastelle). Erforderlich sind mindestens zwei gültige Werte und ein positiver Median.

**RPBD_Q (experimentell)** ersetzt Minimum und Maximum durch das 10. und das 90. Perzentil: RPBD_Q = (P90 − P10) / Median, mit linearer Interpolation (Hyndman und Fan, Typ 7). Er ist ab zehn gültigen Beobachtungen in der dynamischen Kohorte verfügbar und immer als experimentell gekennzeichnet. RPBD_Q ist nie größer als die RPBD. Er dient der Kontrolle: Entwickeln sich beide unterschiedlich, können die Ränder der Verteilung eine Rolle spielen. Er ersetzt die RPBD nicht; die Interpretation beruht immer auf der ursprünglichen RPBD.

## Absolute und relative Spannweite {#range}

Die **absolute Spannweite** ist Maximum minus Minimum in Euro. Die **relative Spannweite** ist die RPBD: dieselbe Spannweite im Verhältnis zum Median. Beide beantworten unterschiedliche Fragen; deshalb zeigt die vertrauliche Analystenansicht beide.

Das **normierte Band** zeigt Minimum und Maximum in Prozent des Medians (Median = 100 %). Es wird, wo verfügbar, standardmäßig angezeigt und kann ausgeschaltet werden.

Wie eine Erhöhung wirkt, hängt von ihrer Form ab:

| Ausgangslage | Szenario | RPBD |
|---|---|---|
| 50.000 € und 70.000 € | Ist | 33,3 % |
| 50.000 € und 70.000 € | +10 %: 55.000 € / 77.000 € | 33,3 % |
| 50.000 € und 70.000 € | +5.000 €: 55.000 € / 75.000 € | 30,8 % |

Eine prozentuale Erhöhung der gesamten betrachteten Vergütung lässt die RPBD im Wesentlichen unverändert (bis auf die Rundung auf Cent). Ein fester Betrag hebt den Median, während die Spannweite gleich bleibt; die RPBD sinkt.

## Dynamische und feste Kohorte {#cohorts}

Die **dynamische Kohorte** beschreibt die Gruppe so, wie sie in jedem Jahr tatsächlich war, einschließlich Zu- und Abgängen. Veränderungen können daher auch aus einer anderen Zusammensetzung stammen.

Die **feste Kohorte** verfolgt nur die Personen, die in jedem Jahr des gewählten Zeitraums mit gültigen Werten vorhanden waren. Sie zeigt, wie sich die Vergütung derselben Personen entwickelt hat. Achten Sie auf die Abdeckung: Bleiben nur wenige Personen übrig, sagt das Ergebnis wenig über die ganze Gruppe. Die feste Kohorte braucht mindestens zwei Jahre und ist bei Aggregatdaten nicht verfügbar.

## Diagramme lesen {#charts}

- **Übersicht (Schichten):** eine Schicht je Jahr; die Breite ist die RPBD. Fehlende Jahre bleiben als Lücken sichtbar.
- **RPBD je Jahr:** der Verlauf über die Zeit; Lücken werden nicht aufgefüllt.
- **Veränderung zum Vorjahr:** die Differenz zum direkt vorangehenden Kalenderjahr; nie über eine Lücke hinweg.
- **Intervall-Δ:** bei einem Zeitraum über mehrere Jahre die Veränderung zwischen erstem und letztem Jahr. Die Veränderung je Jahr ist diese Differenz geteilt durch die Zahl der Jahre. Eine kumulierte Veränderung von null kann gegenläufige Schritte verbergen.
- **Normiertes Band:** Minimum und Maximum im Verhältnis zum Median (= 100 %).
- **Dynamische und feste Kohorte:** beide Kohorten nebeneinander, jeweils mit der Zahl der Personen.
- **Ergebnistabelle** und **Zusammenfassung in Worten:** alle Werte der Diagramme als Text, zur Kontrolle und für Screenreader.

## Simulation {#simulation}

Die Simulation zeigt, wie sich hypothetische Gehaltsanpassungen oder Neueinstellungen auf eine Vergleichsgruppe auswirken könnten. Sie ist eine Modellrechnung, keine Prognose und keine Gehaltsentscheidung.

1. Öffnen Sie **Simulation** und wählen Sie **Neues Szenario**. Geben Sie ihm einen verständlichen Namen und wählen Sie ein Ist-Jahr und die Vergleichsgruppen.
2. Wählen Sie eine Erhöhung des Grundgehalts in Prozent (0,01 bis 100) oder als Betrag je Person und Jahr, für alle Gruppen gleich oder je Gruppe verschieden. Gehaltsabsenkungen sind nicht vorgesehen.
3. Ergänzen Sie bei Bedarf hypothetische Neueinstellungen mit Gruppe, Grundgehalt und Zulagen. Sie werden nach der Anpassung hinzugefügt und selbst nicht angepasst.
4. Zulagen bestehender Personen bleiben unverändert; leere Zulagen bleiben unbekannt.
5. Vergleichen Sie Ist und Szenario: Median, Spannweite, RPBD, Veränderung in Prozentpunkten, den Quantilsindikator, soweit verfügbar, und den FTE-normierten Modellbetrag.
6. Speichern oder verwerfen Sie das Szenario ausdrücklich. Damit es nach dem Schließen des Browsers erhalten bleibt, speichern Sie zusätzlich die Projektdatei.

Der FTE-normierte Modellbetrag ist die Summe vergleichbarer jährlicher Vollzeitbeträge. Er ist weder tatsächlicher Personalaufwand noch Budget. Ändern sich die Ist-Daten, wird ein gespeichertes Szenario als auf veralteter Basis gekennzeichnet; neu berechnet wird es erst, wenn Sie es ausdrücklich neu beziehen.

## Interpretation und RPBD GUIDE {#interpretation}

Unter Analyse und Simulation erläutert eine regelbasierte Interpretation das Ergebnis in klarer Sprache. Sie unterscheidet vier Arten von Aussagen: **Beobachtung**, **rechnerischer Zusammenhang**, **mögliche Erklärung** und **Einschränkung**. Klappen Sie einen Eintrag auf, um die zugrunde liegenden Werte zu sehen.

Mögliche Erklärungen sind Hypothesen, die mit Wissen über die Organisation zu prüfen sind, keine nachgewiesenen Ursachen. Prüfen Sie Datenqualität, Gruppenzuordnung und Strukturbrüche. Es ist keine KI beteiligt: Die Texte folgen festen, versionierten Regeln, die in der Methodendokumentation beschrieben sind.

## Freigaben, Kommunikationsansicht und Berichte {#reports}

Die Analystenansicht ist vertraulich: Sie zeigt ungerundete Werte, Gruppengrößen und Beträge, auch für kleine Gruppen. Alles, was weitergegeben werden soll, entsteht aus einer **Freigabe**.

### Freigabe erstellen

Öffnen Sie **Berichte → Freigabe** und legen Sie fest:

- den Zeitraum (höchstens 10 Jahre) und die Gruppen;
- die Mindestgröße k je Gruppe und Jahr (mindestens 10; kann nur erhöht werden);
- die Toleranz in ganzen Prozentpunkten;
- je Gruppe genau eine Sicht (dynamische oder feste Kohorte); sie wird mit der ersten Freigabe der Gruppe festgelegt;
- die Bestätigung, dass die Gruppenbezeichnungen keine personenbezogenen oder vertraulichen Angaben enthalten; andernfalls erscheinen neutrale Codes;
- bei Aggregatdaten die Bestätigung, dass Vergleichbarkeit und Gruppengrößen geprüft wurden.

Der Datenschutzfilter entscheidet dann, welche Werte gezeigt werden dürfen, rundet sie (RPBD auf 1 %, Veränderungen auf 1 Pp) und vermerkt die Freigabe im Freigabeprotokoll.

### Kommunikationsansicht

**Berichte → Kommunikationsansicht** zeigt nur die Werte der aktuellen Freigabe, mit Hinweisen zur Rundung und dazu, was „nicht freigegeben“ bedeutet. Nicht freigegebene Werte sind weder 0 noch „keine Veränderung“. Die Ansicht ist keine Zugriffsgrenze: Wer die Anwendung bedienen kann, kann auch die Analystenansicht öffnen. Weitergegeben werden sollten nur erzeugte Dateien, nie die geöffnete Anwendung.

### Berichte und Exporte

**Berichte → Berichte und Exporte** erzeugt Dateien lokal aus der Vorschau, ohne versteckte Daten, Metadaten oder Formeln:

- HTML-Datei, Tabellen als CSV, Tabellen als XLSX, Diagramme als PNG sowie **Drucken oder als PDF speichern**;
- **Geschützter Bericht** (aus der Freigabe): zur Weitergabe bestimmt;
- **Analystenbericht (vertraulich)**: ungerundete Werte, Gruppengrößen und Beträge; nur für berechtigte Personen;
- **Rohdatenexport (vertraulich)**: alle Einzeldaten; nur nach gesonderter Bestätigung.

Jede Datei weist aus, ob sie geschützt oder vertraulich ist. Über die Weitergabe entscheidet die verantwortliche Person; bereits weitergegebene Dateien lassen sich nicht zurückholen.

## Datenschutzmechanismen und Freigabeprotokoll {#privacy}

- **Lokale Verarbeitung:** Alle Berechnungen laufen in Ihrem Browser. Die Anwendung überträgt keine Daten, nutzt keine Telemetrie und lädt keine externen Ressourcen. Der Browser speichert nur Ihre Sprachwahl.
- **Datenschutzfilter:** In geschützten Ausgaben unterdrückt er Gruppen und Jahre unter der Mindestgröße, Werte, aus denen andere Werte abgeleitet werden könnten, kleine Veränderungen der Zusammensetzung, Vergleiche über Strukturbrüche und – bei global eindeutigen IDs – Werte, die Personen über nahezu gleiche Gruppen offenlegen würden.
- **Freigabeprotokoll:** Jede Freigabe wird im Projekt vermerkt und mit der Projektdatei gespeichert. Neue Freigaben werden zusammen mit allen früheren Freigaben des Projekts geprüft, damit Kombinationen keine geschützten Werte offenlegen. Wurde eine Gruppe durch frühere Freigaben kompromittiert, werden für sie keine weiteren Werte freigegeben.
- **Grenzen:** Das Protokoll kennt nur Freigaben aus diesem Projekt. Freigaben aus anderen Projektdateien, externe Informationen und bereits weitergegebene Berichte können weiterhin Rückschlüsse erlauben. Der Schutz ist eine Produktregel, keine Garantie der Anonymität.

## AI Advisor: einen Prompt erstellen {#advisor}

Der **AI Advisor** erstellt einen Textprompt für einen externen KI-Assistenten Ihrer Wahl. Es gibt keine Verbindung zu einem KI-Dienst und keinen API-Schlüssel.

1. **Ergebnisse wählen:** Verwendet werden nur Werte der aktuellen Freigabe; Gruppen erscheinen als neutrale Codes. Ohne Freigabe ist nur ein allgemeiner Methodenprompt ohne Projektdaten möglich.
2. **Prompt prüfen:** Der vollständige Text wird mit Länge und Version angezeigt. Nichts wurde gesendet.
3. **In eigener Verantwortung weitergeben:** Der Prompt verlässt die Anwendung nur, wenn Sie ihn kopieren. Ein KI-Dienst verarbeitet ihn nach eigenen Bedingungen. Prüfen Sie vorher, ob die Weitergabe zulässig ist. KI-Antworten sind ungeprüft und keine Ergebnisse von RPBD INSIGHT.

## Grenzen der Methode {#limits}

- Die RPBD hängt je Gruppe und Jahr nur von drei Werten ab: Minimum, Median und Maximum. Einzelne ungewöhnliche Gehälter an den Rändern können sie stark verändern.
- Sie beschreibt die Spreizung, nicht deren Ursachen oder Angemessenheit. Sie ist kein Maß für Gerechtigkeit, Diskriminierung oder Rechtskonformität.
- Kleine Gruppen liefern instabile Ergebnisse; die Analyse kennzeichnet Gruppen mit weniger als zehn Personen.
- Veränderungen der Zusammensetzung, Teilzeit, unterjährige Beschäftigung und unterschiedliche Vergütungsbestandteile beeinträchtigen die Vergleichbarkeit.
- Die Toleranz ist eine Konvention, kein statistischer Test. Simulationen sind hypothetisch.

## Offline-Nutzung und gehostete Fassung {#offline}

Die gehostete Website und die Offline-Datei enthalten dieselbe Anwendung. Die Offline-Datei `RPBD_INSIGHT.html` funktioniert ohne Internetverbindung und ohne Installation; öffnen Sie sie in einem aktuellen Browser. Geprüfte Browser und bekannte Lücken stehen in den Release Notes.

Dieses Benutzerhandbuch ist offline in der Anwendung verfügbar. Unter **Downloads** oben auf dieser Seite speichern Sie es als PDF in allen sieben Sprachen; die gehostete Fassung bietet dort auch das vollständige Offline-Paket mit SHA-256-Prüfsummen an. Im Offline-Paket liegen die PDFs im Ordner `guide/`. **Drucken oder als PDF speichern** erzeugt ein PDF in der aktuellen Sprache.

## Häufige Probleme {#errors}

| Situation | Was tun? |
|---|---|
| Es wird keine RPBD angezeigt. | Prüfen Sie, ob mindestens zwei gültige Werte und ein positiver Median vorliegen; bei Gesamtvergütung auf unbekannte Zulagen achten. |
| RPBD_Q fehlt. | Erforderlich sind mindestens zehn gültige Beobachtungen, in der dynamischen Kohorte und mit Einzeldaten. |
| Eine Veränderung (Δ) fehlt. | Prüfen Sie das direkt vorangehende Jahr und ob beide Jahre berechenbar sind; fehlende Jahre werden nie durch 0 ersetzt. |
| Eine Zahl ist nach dem Sprachwechsel ungültig. | Prüfen Sie das ursprüngliche Format; korrigieren Sie es oder übernehmen Sie den angebotenen neu interpretierten Wert. |
| Import oder Öffnen eines Projekts scheitert. | Lesen Sie den Fehlercode; prüfen Sie Dateigröße, Spalten und IDs; exportieren Sie Formeln als Werte. |
| Ein Wert ist „nicht freigegeben“. | Der Datenschutzfilter schützt Einzelpersonen oder der Wert ist nicht verfügbar; siehe die Hinweise in der Kommunikationsansicht. |
| Eine Freigabe wird abgelehnt. | Lesen Sie den Grund, zum Beispiel unbestätigte Bezeichnungen, eine geänderte Entgeltbasis oder ungültige Einstellungen. |
