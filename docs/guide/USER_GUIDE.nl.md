# RPBD INSIGHT – Gebruikershandleiding

_RPBD INSIGHT 1.0 · HUMAINFLOW Research Lab · Alle voorbeelden gebruiken synthetische gegevens._

## Waarvoor de tool bedoeld is {#purpose}

Salarissen kunnen in het geheel stijgen zonder dat de afstanden ertussen op dezelfde manier veranderen. RPBD INSIGHT helpt u beloningsstructuren binnen vergelijkbare functiegroepen te onderzoeken, hun ontwikkeling over meerdere jaren te volgen en hypothetische salarisaanpassingen door te rekenen voordat er iets wordt besloten.

De tool vergelijkt de afstand tussen het laagste en het hoogste salaris van een groep met het gangbare salarisniveau van die groep, de mediaan. Deze verhouding is de **Relative Pay Band Development (RPBD)** volgens Logara (2026).

RPBD INSIGHT is bedoeld voor hr-professionals, beloningsspecialisten, leidinggevenden en onderzoekers. Het gebruik is gratis en verloopt volledig in uw browser. RPBD INSIGHT is opensourcesoftware: de broncode valt onder de MIT-licentie en deze handleiding onder CC BY 4.0 (pagina **Licenties**).

> De resultaten zijn aanleidingen voor een inhoudelijke toetsing. Ze beoordelen geen beloningsgelijkheid, discriminatie of naleving van wetgeving en bevelen geen individuele salarissen aan.

## In vijf minuten aan de slag {#start}

1. **Open de tool.** Open de website of het offlinebestand `RPBD_INSIGHT.html`. Bij het eerste gebruik is de interface Engelstalig; kies een andere taal in de kopregel. De browser onthoudt alleen deze keuze.
2. **Laad demogegevens.** Kies op de startpagina **Demogegevens laden**. De demo bevat vier synthetische vergelijkingsgroepen van 2022 tot 2026 met in- en uitstroom, één uitschieter, een gat in de gegevens en een structuurbreuk.
3. **Overzicht.** Elke vergelijkingsgroep verschijnt als een stapel lagen, één per jaar. Hoe breder een laag, hoe groter de relatieve spreiding.
4. **Analyse.** Kies groepen en een periode. Vergelijk RPBD, mediaan en bereik en lees de interpretatie onder de grafieken.
5. **Simulatie.** Maak een scenario, bijvoorbeeld hetzelfde bedrag voor iedereen, en vergelijk het met het werkelijke jaar. De werkelijke gegevens blijven ongewijzigd.
6. **Rapporten.** Maak een vrijgave en bekijk de beschermde communicatieweergave, die alleen gefilterde, afgeronde resultaten toont.

De vraagtekens naast maatstaven en functies openen de **RPBD GUIDE** met korte uitleg. De pagina **Methode** bevat de formule, de uitbreidingen, de beperkingen en de woordenlijst.

## De RPBD begrijpen aan de hand van een voorbeeld {#example}

Een vergelijkingsgroep bestaat uit drie personen. Het jaar daarop verdient ieder van hen € 10.000 meer. Het absolute bereik blijft gelijk, maar de verhouding tot de mediaan wordt kleiner.

| Maatstaf | 2025 | 2026 |
|---|---|---|
| Minimum | € 40.000 | € 50.000 |
| Mediaan | € 50.000 | € 60.000 |
| Maximum | € 60.000 | € 70.000 |
| Bereik (max − min) | € 20.000 | € 20.000 |
| RPBD | 40,0% | 33,3% |

RPBD = (maximum − minimum) / mediaan. In 2025 is het bereik van € 20.000 precies 40% van de mediaan; in 2026 is hetzelfde bereik nog maar 33,3% van de hogere mediaan. De RPBD daalt met ongeveer 6,7 procentpunt (pp), hoewel geen enkele absolute afstand kleiner is geworden.

Het verschil tussen twee RPBD-waarden wordt in procentpunten uitgedrukt: van 40,0% naar 33,3% is ongeveer −6,7 pp, niet −6,7% relatief.

| Indeling | Wat ze beschrijft |
|---|---|
| Convergentie | De RPBD daalt met meer dan de tolerantie. |
| Stabiel | De verandering ligt binnen de tolerantie (standaard ±1 pp). |
| Divergentie | De RPBD stijgt met meer dan de tolerantie. |

> Een lagere RPBD betekent een kleinere spreiding ten opzichte van de mediaan. Ze betekent niet dat de beloning rechtvaardiger is geworden, en ‘stabiel’ betekent niet dat de salarissen gelijk zijn gebleven.

## Gegevens voorbereiden {#data}

Leg eerst een verdedigbare vergelijkingsgroep vast, bijvoorbeeld personen met vergelijkbare taken en verantwoordelijkheidsniveaus. Een organisatorische afdeling is niet automatisch een geschikte vergelijkingsgroep. Documenteer uw criteria, vooral als functies of groepsdefinities in de loop van de tijd veranderen.

| Kolom (EN / DE) | Inhoud |
|---|---|
| Group / Gruppe | Vergelijkingsgroep, bijvoorbeeld A of Softwareontwikkeling. |
| Employee ID / Mitarbeiter-ID | Stabiel pseudoniem, bijvoorbeeld P001. Geen namen. |
| Year / Jahr | Kalenderjaar van 2000 tot 2100. |
| Base pay / Grundgehalt | Vergelijkbaar jaarbedrag bij een volledig dienstverband in euro, groter dan 0. |
| Allowances / Zulagen | Jaarbedrag in euro; 0 betekent geen; leeg betekent onbekend. |
| Group ID / Gruppen-ID (optioneel) | Stabiele groepssleutel, onafhankelijk van de groepsnaam. |

Voorbeeld in lang formaat (één rij per persoon, groep en jaar, synthetische waarden):

| Group | Employee ID | Year | Base pay | Allowances |
|---|---|---|---|---|
| A | P001 | 2025 | 40000 | 0 |
| A | P002 | 2025 | 50000 | 0 |
| A | P001 | 2026 | 50000 | 0 |
| A | P002 | 2026 | 60000 | 0 |

- Gebruik precies één rij per persoon, groep en jaar. Engelse en Duitse kolomkoppen worden herkend.
- Kies de ID-modus die bij uw pseudoniemen past: **uniek over alle groepen** (aanbevolen; overlappingen tussen groepen zijn dan herkenbaar) of **uniek per groep**.
- Maak ID-cellen in Excel op als tekst, vooral bij voorloopnullen.
- Gebruik dezelfde valuta, dezelfde jaarbasis en vergelijkbare voltijdequivalenten. De tool rekent deeltijd, gedeeltelijke jaren of valuta niet om.
- Voer alleen de gegevens in die u nodig hebt. Synthetische invoersjablonen (XLSX, CSV en geaggregeerde gegevens) maken deel uit van het offlinepakket (map `templates/`), dat u bovenaan deze pagina kunt downloaden.

## Importeren, handmatig invoeren en geaggregeerde gegevens {#import}

### Een bestand importeren

1. Kies **Gegevens → Importeren** (of **Gegevens importeren** op de startpagina). CSV- en XLSX-bestanden worden ondersteund; heeft een werkmap meerdere bladen, kies dan het relevante blad.
2. Controleer en bevestig de getalnotatie van het bestand (bijvoorbeeld 1.234,56 of 1,234.56) en de ID-modus. De getalnotatie van het bestand staat los van de taal van de interface.
3. Lees alle fouten en waarschuwingen in het voorbeeld. Fouten moeten worden gecorrigeerd. Waarschuwingen zijn aanleidingen tot controle, geen bevestiging dat de gegevens juist zijn.
4. Beslis of bestaande gegevens worden vervangen of samengevoegd, controleer het effect en bevestig.

Bestanden zijn beperkt tot 10 MiB en 50.000 gegevensrijen. Het bronbestand wordt nooit gewijzigd. Formules, dubbele waarnemingen, ongeldige bedragen en bepaalde problematische bestandsstructuren worden geweigerd; exporteer formuleresultaten eerst als waarden. Het inlezen is getest met synthetische bestanden die door RPBD INSIGHT en door LibreOffice zijn geschreven; bestanden uit andere spreadsheetprogramma’s zijn niet geverifieerd.

### Handmatig invoeren en bewerken

Onder **Gegevens → Invoeren en bewerken** voegt u waarnemingen toe of wijzigt u ze. Wijzigingen worden eerst als concept bijgehouden: u kunt afzonderlijke stappen ongedaan maken, het concept verwerpen of alle wijzigingen uitdrukkelijk toepassen.

Onder **Gegevens → Vergelijkingsgroepen** beheert u groepsnamen en beschrijvingen en markeert u jaren met een structuurbreuk. Een structuurbreuk is een wijziging van de groepsdefinitie die vergelijkingen over dat jaar heen beperkt.

### Alleen geaggregeerde gegevens

Hebt u alleen samenvattingen, kies dan op de startpagina **Geaggregeerde gegevens invoeren**. Voer per groep, jaar en beloningsbasis het aantal personen, het minimum, de mediaan en het maximum in. De tool berekent daaruit de RPBD en de veranderingen ten opzichte van het vorige jaar. Vaste cohorten, de kwantielindicator en de simulatie zijn bij geaggregeerde gegevens niet beschikbaar, omdat de samenstelling van de groepen onbekend is.

## Projectbestanden {#project}

Onder **Gegevens → Projectbestand** slaat u de bevestigde projectstand op als `.json`-bestand: gegevens, groepsnamen, instellingen, opgeslagen scenario’s en het vrijgavelogboek. Bevestig eerst de vertrouwelijkheidsmelding. Het bestand bevat individuele beloningsgegevens en is niet versleuteld; bewaar het alleen op een daartoe geautoriseerde plaats.

**Projectbestand kiezen** opent een opgeslagen project. Het bestand wordt volledig gecontroleerd voordat het de huidige werkstand vervangt. Projectbestanden van eerdere versies worden omgezet; de tool meldt het als een bestand geen vrijgavelogboek bevatte.

**Instellingen → Alles verwijderen** wist gegevens, concepten, scenario’s, resultaten en instellingen uit het geheugen. Bestanden die al zijn gedownload of gedeeld, blijven onaangetast.

## Beloningsbasis, cohort en tolerantie {#settings}

De analyse-instellingen gelden voor alle weergaven en worden met het projectbestand opgeslagen.

| Instelling | Betekenis |
|---|---|
| Basissalaris (BASE) | Alleen het basissalaris. Onbekende toeslagen spelen geen rol. |
| Totale beloning (TOTAL) | Basissalaris plus bekende toeslagen. Onbekende toeslagen blokkeren de waarde standaard; als alternatief kunnen rijen met onbekende toeslagen worden uitgesloten, wat wordt vermeld. |
| Dynamisch cohort | Elk jaar alle personen die in dat jaar met geldige waarden zijn waargenomen. |
| Vast cohort | Alleen personen met geldige waarden in elk jaar van de periode. |
| Tolerantie ε | Drempel voor de indeling, standaard ±1 pp; 0 komt overeen met het artikel. Geen significantietoets. |

## De RPBD en de experimentele kwantielindicator {#indicators}

De RPBD wordt exact als breuk berekend uit de waarden in centen en alleen voor de weergave afgerond (één decimaal). Er zijn ten minste twee geldige waarden en een positieve mediaan nodig.

**RPBD_Q (experimenteel)** vervangt minimum en maximum door het 10e en het 90e percentiel: RPBD_Q = (P90 − P10) / mediaan, met lineaire interpolatie (Hyndman en Fan, type 7). Ze is beschikbaar vanaf tien geldige waarnemingen in het dynamische cohort en altijd als experimenteel gemarkeerd. RPBD_Q is nooit groter dan de RPBD. Ze dient als controle: ontwikkelen beide zich verschillend, dan kunnen de randen van de verdeling een rol spelen. Ze vervangt de RPBD niet; de interpretatie is altijd gebaseerd op de oorspronkelijke RPBD.

## Absoluut en relatief bereik {#range}

Het **absolute bereik** is het maximum min het minimum in euro. Het **relatieve bereik** is de RPBD: hetzelfde bereik ten opzichte van de mediaan. Beide beantwoorden verschillende vragen; daarom toont de vertrouwelijke analistenweergave ze allebei.

De **genormaliseerde band** toont minimum en maximum als percentage van de mediaan (mediaan = 100%). Ze wordt standaard getoond waar beschikbaar en kan worden uitgeschakeld.

Hoe een verhoging uitwerkt, hangt af van de vorm ervan:

| Uitgangssituatie | Scenario | RPBD |
|---|---|---|
| € 50.000 en € 70.000 | Werkelijk | 33,3% |
| € 50.000 en € 70.000 | +10%: € 55.000 / € 77.000 | 33,3% |
| € 50.000 en € 70.000 | +€ 5.000: € 55.000 / € 75.000 | 30,8% |

Een procentuele verhoging van de gehele beschouwde beloning laat de RPBD in wezen ongewijzigd (afgezien van afronding op centen). Een vast bedrag verhoogt de mediaan terwijl het bereik gelijk blijft; de RPBD daalt.

## Dynamisch en vast cohort {#cohorts}

Het **dynamische cohort** beschrijft de groep zoals die in elk jaar werkelijk was, inclusief in- en uitstroom. Veranderingen kunnen dus ook uit een andere samenstelling voortkomen.

Het **vaste cohort** volgt alleen de personen die in elk jaar van de gekozen periode met geldige waarden aanwezig waren. Het laat zien hoe de beloning van dezelfde personen zich heeft ontwikkeld. Let op de dekking: blijven er maar weinig personen over, dan zegt het resultaat weinig over de hele groep. Het vaste cohort vraagt ten minste twee jaar en is bij geaggregeerde gegevens niet beschikbaar.

## De grafieken lezen {#charts}

- **Overzicht (lagen):** één laag per jaar; de breedte is de RPBD. Ontbrekende jaren blijven als gaten zichtbaar.
- **RPBD per jaar:** de ontwikkeling in de tijd; gaten worden niet opgevuld.
- **Verandering ten opzichte van het vorige jaar:** het verschil met het direct voorafgaande kalenderjaar; nooit over een gat heen.
- **Interval-Δ:** bij een periode van meerdere jaren de verandering tussen het eerste en het laatste jaar. De verandering per jaar is dit verschil gedeeld door het aantal jaren. Een cumulatieve verandering van nul kan tegengestelde stappen verbergen.
- **Genormaliseerde band:** minimum en maximum ten opzichte van de mediaan (= 100%).
- **Dynamisch en vast cohort:** beide cohorten naast elkaar, elk met het aantal personen.
- **Resultatentabel** en **samenvatting in woorden:** alle waarden van de grafieken als tekst, ter controle en voor schermlezers.

## Simulatie {#simulation}

De simulatie laat zien hoe hypothetische salarisaanpassingen of nieuwe medewerkers een vergelijkingsgroep zouden kunnen beïnvloeden. Het is een modelberekening, geen prognose en geen salarisbeslissing.

1. Open **Simulatie** en kies **Nieuw scenario**. Geef het een duidelijke naam en kies een werkelijk jaar en de vergelijkingsgroepen.
2. Kies een verhoging van het basissalaris in procenten (0,01 tot 100) of als bedrag per persoon per jaar, gelijk voor alle groepen of per groep verschillend. Salarisverlagingen zijn niet voorzien.
3. Voeg zo nodig hypothetische nieuwe medewerkers toe met groep, basissalaris en toeslagen. Zij worden na de aanpassing toegevoegd en zelf niet aangepast.
4. Toeslagen van bestaande personen blijven ongewijzigd; lege toeslagen blijven onbekend.
5. Vergelijk werkelijk jaar en scenario: mediaan, bereik, RPBD, verandering in procentpunten, de kwantielindicator waar beschikbaar en het FTE-genormaliseerde modelbedrag.
6. Sla het scenario uitdrukkelijk op of verwerp het. Om het na het sluiten van de browser te bewaren, slaat u ook het projectbestand op.

Het FTE-genormaliseerde modelbedrag is de som van vergelijkbare jaarbedragen bij een volledig dienstverband. Het is geen werkelijke personeelskost en geen budget. Veranderen de werkelijke gegevens, dan wordt een opgeslagen scenario gemarkeerd als gebaseerd op een verouderde basis; het wordt pas opnieuw berekend als u het uitdrukkelijk opnieuw koppelt.

## Interpretatie en RPBD GUIDE {#interpretation}

Onder de analyse en de simulatie legt een op regels gebaseerde interpretatie het resultaat in heldere taal uit. Ze onderscheidt vier soorten uitspraken: **waarneming**, **rekenkundig verband**, **mogelijke verklaring** en **beperking**. Klap een item uit om de onderliggende waarden te zien.

Mogelijke verklaringen zijn hypothesen die met kennis van de organisatie moeten worden getoetst, geen bewezen oorzaken. Controleer de gegevenskwaliteit, de groepsindeling en structuurbreuken. Er is geen AI bij betrokken: de teksten volgen vaste, geversioneerde regels die in de methodedocumentatie zijn beschreven.

## Vrijgaven, communicatieweergave en rapporten {#reports}

De analistenweergave is vertrouwelijk: ze toont onafgeronde waarden, groepsgroottes en bedragen, ook voor kleine groepen. Alles wat gedeeld mag worden, ontstaat uit een **vrijgave**.

### Een vrijgave maken

Open **Rapporten → Vrijgave** en leg vast:

- de periode (ten hoogste 10 jaar) en de groepen;
- de minimale omvang k per groep en jaar (ten minste 10; kan alleen worden verhoogd);
- de tolerantie in hele procentpunten;
- per groep precies één weergave (dynamisch of vast cohort); die ligt vast vanaf de eerste vrijgave van de groep;
- de bevestiging dat de groepsnamen geen persoonlijke of vertrouwelijke informatie bevatten; anders verschijnen neutrale codes;
- bij geaggregeerde gegevens de bevestiging dat vergelijkbaarheid en groepsgroottes zijn gecontroleerd.

Het privacyfilter beslist vervolgens welke waarden mogen worden getoond, rondt ze af (RPBD op 1%, veranderingen op 1 pp) en legt de vrijgave vast in het vrijgavelogboek.

### Communicatieweergave

**Rapporten → Communicatieweergave** toont alleen de waarden van de huidige vrijgave, met toelichting over de afronding en over wat ‘niet vrijgegeven’ betekent. Niet-vrijgegeven waarden zijn geen 0 en ook geen ‘geen verandering’. De weergave is geen toegangsgrens: wie de applicatie kan bedienen, kan ook de analistenweergave openen. Deel alleen gegenereerde bestanden, nooit de geopende applicatie.

### Rapporten en exports

**Rapporten → Rapporten en exports** maakt lokaal bestanden uit het voorbeeld, zonder verborgen gegevens, metadata of formules:

- HTML-bestand, tabellen als CSV, tabellen als XLSX, grafieken als PNG en **Afdrukken of als pdf opslaan**;
- **Beschermd rapport** (uit de vrijgave): bedoeld om te delen;
- **Analistenrapport (vertrouwelijk)**: onafgeronde waarden, groepsgroottes en bedragen; alleen voor bevoegde personen;
- **Export van ruwe gegevens (vertrouwelijk)**: alle individuele gegevens; alleen na een afzonderlijke bevestiging.

Elk bestand vermeldt of het beschermd of vertrouwelijk is. De verantwoordelijke persoon beslist over het delen; al gedeelde bestanden kunnen niet worden teruggehaald.

## Privacymechanismen en vrijgavelogboek {#privacy}

- **Lokale verwerking:** alle berekeningen worden in uw browser uitgevoerd. De applicatie verstuurt geen gegevens, gebruikt geen telemetrie en laadt geen externe bronnen. De browser onthoudt alleen uw taalkeuze.
- **Privacyfilter:** in beschermde uitvoer onderdrukt het groepen en jaren onder de minimale omvang, waarden waaruit andere waarden kunnen worden afgeleid, kleine veranderingen in de samenstelling, vergelijkingen over structuurbreuken heen en – bij ID’s die uniek zijn over alle groepen – waarden die personen via vrijwel identieke groepen zouden onthullen.
- **Vrijgavelogboek:** elke vrijgave wordt in het project vastgelegd en met het projectbestand opgeslagen. Nieuwe vrijgaven worden samen met alle eerdere vrijgaven van het project gecontroleerd, zodat combinaties geen beschermde waarden onthullen. Is een groep door eerdere vrijgaven gecompromitteerd, dan worden voor die groep geen verdere waarden vrijgegeven.
- **Grenzen:** het logboek kent alleen vrijgaven uit dit project. Vrijgaven uit andere projectbestanden, externe informatie en al gedeelde rapporten kunnen nog steeds conclusies mogelijk maken. De bescherming is een productregel, geen garantie van anonimiteit.

## AI Advisor: een prompt maken {#advisor}

De **AI Advisor** maakt een tekstprompt voor een externe AI-assistent naar keuze. Er is geen verbinding met een AI-dienst en geen API-sleutel.

1. **Resultaten selecteren:** alleen waarden van de huidige vrijgave worden gebruikt; groepen verschijnen als neutrale codes. Zonder vrijgave is alleen een algemene methodeprompt zonder projectgegevens mogelijk.
2. **Prompt controleren:** de volledige tekst wordt getoond, met lengte en versie. Er is niets verzonden.
3. **Op eigen verantwoordelijkheid delen:** de prompt verlaat de applicatie alleen als u hem kopieert. Een AI-dienst verwerkt hem onder eigen voorwaarden. Controleer vooraf of delen is toegestaan. AI-antwoorden zijn niet geverifieerd en geen resultaten van RPBD INSIGHT.

## Beperkingen van de methode {#limits}

- De RPBD hangt per groep en jaar af van slechts drie waarden: minimum, mediaan en maximum. Afzonderlijke ongebruikelijke salarissen aan de randen kunnen haar sterk veranderen.
- Ze beschrijft spreiding, niet de oorzaken of de redelijkheid ervan. Ze is geen maatstaf voor rechtvaardigheid, discriminatie of naleving van wetgeving.
- Kleine groepen geven instabiele resultaten; de analyse markeert groepen met minder dan tien personen.
- Veranderingen in samenstelling, deeltijd, gedeeltelijke jaren en verschillende beloningscomponenten beïnvloeden de vergelijkbaarheid.
- De tolerantie is een afspraak, geen statistische toets. Simulaties zijn hypothetisch.

## Offline gebruik en gehoste versie {#offline}

De gehoste website en het offlinebestand bevatten dezelfde applicatie. Het offlinebestand `RPBD_INSIGHT.html` werkt zonder internetverbinding en zonder installatie; open het in een actuele browser. Geteste browsers en bekende lacunes staan in de releasenotes.

Deze gebruikershandleiding is offline beschikbaar in de applicatie. Onder **Downloads** bovenaan deze pagina slaat u haar op als pdf in alle zeven talen; de gehoste versie biedt daar ook het volledige offlinepakket met SHA-256-controlesommen aan. In het offlinepakket staan de pdf’s in de map `guide/`. **Afdrukken of als pdf opslaan** maakt een pdf in de huidige taal.

## Veelvoorkomende problemen {#errors}

| Situatie | Wat te doen? |
|---|---|
| Er wordt geen RPBD getoond. | Controleer of er ten minste twee geldige waarden en een positieve mediaan zijn; let bij totale beloning op onbekende toeslagen. |
| RPBD_Q ontbreekt. | Er zijn ten minste tien geldige waarnemingen nodig, in het dynamische cohort en met individuele gegevens. |
| Een verandering (Δ) ontbreekt. | Controleer het direct voorafgaande jaar en of beide jaren berekenbaar zijn; ontbrekende jaren worden nooit door 0 vervangen. |
| Een getal is na het wisselen van taal ongeldig. | Controleer de oorspronkelijke notatie; corrigeer het of neem de aangeboden opnieuw geïnterpreteerde waarde over. |
| Importeren of een project openen mislukt. | Lees de foutcode; controleer bestandsgrootte, kolommen en ID’s; exporteer formules als waarden. |
| Een waarde is ‘niet vrijgegeven’. | Het privacyfilter beschermt personen of de waarde is niet beschikbaar; zie de toelichting in de communicatieweergave. |
| Een vrijgave wordt geweigerd. | Lees de reden, bijvoorbeeld onbevestigde namen, een gewijzigde beloningsbasis of ongeldige instellingen. |
