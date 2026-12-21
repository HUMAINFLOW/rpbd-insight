# -*- coding: utf-8 -*-
"""
AP05 – Oberflächentexte für Startseite, Footer, Markenverweise, Lizenzen-Seite und Benutzerhandbuch-Rahmen.
Je Schlüssel (de, en, hr, es, nl, fr, it). EN und DE sind die Ausgangstexte. HR, ES, NL, FR und IT wurden ohne
muttersprachliche Prüfung erstellt; die Prüfung bleibt offen (siehe docs/I18N_REVIEW_AP05.md).
AP05 = neue Schlüssel; OVERRIDE = Ersetzung bestehender Schlüssel in allen sieben Sprachen.
"""
AP05 = {
"link.newTab": (
    "(öffnet in neuem Tab)", "(opens in a new tab)", "(otvara se u novoj kartici)", "(se abre en una pestaña nueva)",
    "(opent in een nieuw tabblad)", "(s’ouvre dans un nouvel onglet)", "(si apre in una nuova scheda)"),
"nav.guide": (
    "Benutzerhandbuch", "User guide", "Korisnički priručnik", "Guía del usuario", "Gebruikershandleiding",
    "Guide d’utilisation", "Guida per l’utente"),
"footer.byline": (
    "Ein Forschungsprojekt des {lab}.", "A research project of {lab}.", "Istraživački projekt laboratorija {lab}.",
    "Un proyecto de investigación de {lab}.", "Een onderzoeksproject van {lab}.", "Un projet de recherche de {lab}.",
    "Un progetto di ricerca di {lab}."),
"footer.nav": (
    "Rechtliches und Dokumentation", "Legal information and documentation", "Pravne informacije i dokumentacija",
    "Información legal y documentación", "Juridische informatie en documentatie", "Informations légales et documentation",
    "Informazioni legali e documentazione"),
"footer.legal": (
    "Impressum", "Legal notice", "Impresum", "Aviso legal", "Juridische informatie", "Mentions légales", "Note legali"),
"footer.privacy": (
    "Datenschutz", "Privacy policy", "Pravila privatnosti", "Política de privacidad", "Privacyverklaring",
    "Politique de confidentialité", "Informativa sulla privacy"),
"footer.guide": (
    "Benutzerhandbuch", "User guide", "Korisnički priručnik", "Guía del usuario", "Gebruikershandleiding",
    "Guide d’utilisation", "Guida per l’utente"),
"footer.method": (
    "Methodik und Grenzen", "Methodology & limitations", "Metodologija i ograničenja", "Metodología y limitaciones",
    "Methodologie en beperkingen", "Méthodologie et limites", "Metodologia e limiti"),
"footer.licenses": (
    'Lizenzen',
    'Licenses',
    'Licencije',
    'Licencias',
    'Licenties',
    'Licences',
    'Licenze'),
"start.byline": (
    "Ein Forschungsprojekt des {lab}", "A research project of {lab}", "Istraživački projekt laboratorija {lab}",
    "Un proyecto de investigación de {lab}", "Een onderzoeksproject van {lab}", "Un projet de recherche de {lab}",
    "Un progetto di ricerca di {lab}"),
"start.audience": (
    "Ein kostenloses, browserbasiertes Forschungswerkzeug für HR-Fachleute, Vergütungsspezialistinnen und -spezialisten, Führungskräfte und Forschende.",
    "A free, browser-based research tool for HR professionals, compensation specialists, managers and researchers.",
    "Besplatan istraživački alat koji radi u pregledniku, namijenjen stručnjacima za ljudske potencijale, stručnjacima za plaće i naknade, rukovoditeljima i istraživačima.",
    "Una herramienta de investigación gratuita que funciona en el navegador, para profesionales de RR. HH., especialistas en compensación, responsables de equipo e investigadores.",
    "Een gratis onderzoekstool die in de browser werkt, voor hr-professionals, beloningsspecialisten, leidinggevenden en onderzoekers.",
    "Un outil de recherche gratuit, utilisable dans le navigateur, destiné aux professionnels RH, aux spécialistes de la rémunération, aux managers et aux chercheurs.",
    "Uno strumento di ricerca gratuito, utilizzabile nel browser, per professionisti HR, specialisti delle retribuzioni, manager e ricercatori."),
"start.cta.demo": (
    "Mit Demodaten ausprobieren", "Try it with demo data", "Isprobajte s demo podacima", "Probar con datos de demostración",
    "Uitproberen met demogegevens", "Essayer avec des données de démonstration", "Provare con dati dimostrativi"),
"start.cta.own": (
    "Eigene Daten verwenden", "Use your own data", "Upotrijebite vlastite podatke", "Usar datos propios",
    "Eigen gegevens gebruiken", "Utiliser vos propres données", "Usare dati propri"),
"start.cta.guide": (
    "Benutzerhandbuch lesen", "Read the user guide", "Pročitajte korisnički priručnik", "Leer la guía del usuario",
    "Gebruikershandleiding lezen", "Lire le guide d’utilisation", "Leggere la guida per l’utente"),
"start.templates": (
    "Datenstruktur und Beispiele im Benutzerhandbuch", "Data structure and examples in the user guide",
    "Struktura podataka i primjeri u korisničkom priručniku", "Estructura de datos y ejemplos en la guía del usuario",
    "Gegevensstructuur en voorbeelden in de gebruikershandleiding", "Structure des données et exemples dans le guide d’utilisation",
    "Struttura dei dati ed esempi nella guida per l’utente"),
"start.example.badge": (
    "Synthetisches Methodenbeispiel", "Synthetic method example", "Sintetički primjer metode", "Ejemplo sintético del método",
    "Synthetisch methodevoorbeeld", "Exemple synthétique de la méthode", "Esempio sintetico del metodo"),
"start.example.title": (
    "Gleiche Spannweite, andere Spreizung", "Same range, different spread", "Isti raspon, drukčija raspršenost",
    "Mismo rango, distinta dispersión", "Zelfde bereik, andere spreiding", "Même étendue, dispersion différente",
    "Stesso campo di variazione, dispersione diversa"),
"start.example.text": (
    "Drei Personen in einer Vergleichsgruppe. 2026 verdient jede von ihnen {inc} mehr als 2025. Die Spannweite bleibt bei {range}. Weil der Median steigt, sinkt die RPBD trotzdem von {a} auf {b}. RPBD INSIGHT macht solche Verschiebungen sichtbar, zeigt, welcher Teil einer Veränderung aus der Spannweite und welcher aus dem Median kommt, und lässt geplante Anpassungen vorab durchrechnen.",
    "Three people in one comparison group. In 2026 each of them earns {inc} more than in 2025. The range stays at {range}. Because the median rises, the RPBD still falls from {a} to {b}. RPBD INSIGHT makes such shifts visible, shows how much of a change comes from the range and how much from the median, and lets you work through planned adjustments in advance.",
    "Tri osobe u jednoj usporednoj skupini. U 2026. svaka od njih zarađuje {inc} više nego u 2025. Raspon ostaje {range}. Budući da medijan raste, RPBD ipak pada s {a} na {b}. RPBD INSIGHT čini takve pomake vidljivima, pokazuje koliki dio promjene potječe od raspona, a koliki od medijana, te omogućuje da se planirane prilagodbe unaprijed izračunaju.",
    "Tres personas en un grupo de comparación. En 2026 cada una gana {inc} más que en 2025. El rango se mantiene en {range}. Como la mediana sube, la RPBD baja igualmente de {a} a {b}. RPBD INSIGHT hace visibles estos desplazamientos, muestra qué parte de un cambio procede del rango y qué parte de la mediana, y permite calcular de antemano los ajustes previstos.",
    "Drie personen in één vergelijkingsgroep. In 2026 verdient ieder van hen {inc} meer dan in 2025. Het bereik blijft {range}. Omdat de mediaan stijgt, daalt de RPBD toch van {a} naar {b}. RPBD INSIGHT maakt zulke verschuivingen zichtbaar, laat zien welk deel van een verandering uit het bereik en welk deel uit de mediaan komt, en laat geplande aanpassingen vooraf doorrekenen.",
    "Trois personnes dans un groupe de comparaison. En 2026, chacune gagne {inc} de plus qu’en 2025. L’étendue reste de {range}. Comme la médiane augmente, la RPBD baisse malgré tout de {a} à {b}. RPBD INSIGHT rend ces glissements visibles, montre quelle part d’une évolution provient de l’étendue et quelle part de la médiane, et permet de calculer à l’avance les ajustements prévus.",
    "Tre persone in un gruppo di confronto. Nel 2026 ciascuna guadagna {inc} in più rispetto al 2025. Il campo di variazione resta di {range}. Poiché la mediana sale, la RPBD scende comunque da {a} a {b}. RPBD INSIGHT rende visibili questi spostamenti, mostra quanta parte di una variazione deriva dal campo di variazione e quanta dalla mediana, e consente di calcolare in anticipo gli adeguamenti previsti."),
"start.example.note": (
    "Synthetisches Beispiel zur Erklärung der Methode, keine realen Daten. Mit echten Daten zeigen die geschützte Kommunikationsansicht und Berichte Ergebnisse nur für Gruppen mit mindestens {k} Personen; eine Gruppe aus drei Personen bleibt in der vertraulichen Analystenansicht.",
    "Synthetic example to explain the method, not real data. With real data, the protected communication view and reports show results only for groups of at least {k} people; a group of three stays in the confidential analyst view.",
    "Sintetički primjer za objašnjenje metode, a ne stvarni podaci. Sa stvarnim podacima zaštićeni komunikacijski prikaz i izvješća prikazuju rezultate samo za skupine od najmanje {k} osoba; skupina od tri osobe ostaje u povjerljivom analitičkom prikazu.",
    "Ejemplo sintético para explicar el método, no son datos reales. Con datos reales, la vista de comunicación protegida y los informes solo muestran resultados de grupos de al menos {k} personas; un grupo de tres personas permanece en la vista confidencial de analista.",
    "Synthetisch voorbeeld ter uitleg van de methode, geen echte gegevens. Met echte gegevens tonen de beschermde communicatieweergave en rapporten alleen resultaten voor groepen van ten minste {k} personen; een groep van drie personen blijft in de vertrouwelijke analistenweergave.",
    "Exemple synthétique destiné à expliquer la méthode, il ne s’agit pas de données réelles. Avec des données réelles, la vue de communication protégée et les rapports n’affichent des résultats que pour les groupes d’au moins {k} personnes ; un groupe de trois personnes reste dans la vue analyste confidentielle.",
    "Esempio sintetico per spiegare il metodo, non dati reali. Con dati reali, la vista di comunicazione protetta e i report mostrano risultati solo per gruppi di almeno {k} persone; un gruppo di tre persone resta nella vista analista riservata."),
"start.example.chartTitle": (
    "Gehaltsspanne der Beispielgruppe 2025 und 2026", "Pay range of the example group, 2025 and 2026",
    "Raspon plaća primjerne skupine 2025. i 2026.", "Rango salarial del grupo de ejemplo, 2025 y 2026",
    "Salarisbereik van de voorbeeldgroep, 2025 en 2026", "Fourchette de salaires du groupe d’exemple, 2025 et 2026",
    "Fascia retributiva del gruppo di esempio, 2025 e 2026"),
"start.example.chartDesc": (
    "Spannweite von Minimum bis Maximum mit Median je Jahr; RPBD {a} im Jahr 2025 und {b} im Jahr 2026.",
    "Range from minimum to maximum with the median for each year; RPBD {a} in 2025 and {b} in 2026.",
    "Raspon od minimuma do maksimuma s medijanom za svaku godinu; RPBD {a} u 2025. i {b} u 2026.",
    "Rango de mínimo a máximo con la mediana de cada año; RPBD {a} en 2025 y {b} en 2026.",
    "Bereik van minimum tot maximum met de mediaan per jaar; RPBD {a} in 2025 en {b} in 2026.",
    "Étendue du minimum au maximum avec la médiane de chaque année ; RPBD {a} en 2025 et {b} en 2026.",
    "Campo di variazione dal minimo al massimo con la mediana di ogni anno; RPBD {a} nel 2025 e {b} nel 2026."),
"start.example.rangeLabel": (
    "Spannweite {v}", "range {v}", "raspon {v}", "rango {v}", "bereik {v}", "étendue {v}", "campo di variazione {v}"),
"start.example.legendRange": (
    "Spannweite (Minimum bis Maximum)", "Range (minimum to maximum)", "Raspon (od minimuma do maksimuma)",
    "Rango (de mínimo a máximo)", "Bereik (minimum tot maximum)", "Étendue (du minimum au maximum)",
    "Campo di variazione (dal minimo al massimo)"),
"start.example.legendMedian": ("Median", "Median", "Medijan", "Mediana", "Mediaan", "Médiane", "Mediana"),
"start.example.measure": ("Kennzahl", "Measure", "Pokazatelj", "Indicador", "Maatstaf", "Indicateur", "Indicatore"),
"start.example.min": ("Minimum", "Minimum", "Minimum", "Mínimo", "Minimum", "Minimum", "Minimo"),
"start.example.median": ("Median", "Median", "Medijan", "Mediana", "Mediaan", "Médiane", "Mediana"),
"start.example.max": ("Maximum", "Maximum", "Maksimum", "Máximo", "Maximum", "Maximum", "Massimo"),
"start.example.range": (
    "Spannweite (Max − Min)", "Range (max − min)", "Raspon (maks. − min.)", "Rango (máx. − mín.)",
    "Bereik (max − min)", "Étendue (max − min)", "Campo di variazione (max − min)"),
"start.example.rpbd": ("RPBD", "RPBD", "RPBD", "RPBD", "RPBD", "RPBD", "RPBD"),
"start.example.takeaway": (
    "Veränderung: {delta}. Eine niedrigere RPBD beschreibt eine geringere Spreizung im Verhältnis zum Median. Sie zeigt nicht, dass die Vergütung gerechter geworden ist.",
    "Change: {delta}. A lower RPBD describes a narrower spread relative to the median. It does not show that pay has become fairer.",
    "Promjena: {delta}. Niži RPBD opisuje manju raspršenost u odnosu na medijan. Ne pokazuje da su plaće postale pravednije.",
    "Variación: {delta}. Una RPBD más baja describe una dispersión menor en relación con la mediana. No demuestra que la retribución se haya vuelto más justa.",
    "Verandering: {delta}. Een lagere RPBD beschrijft een kleinere spreiding ten opzichte van de mediaan. Ze laat niet zien dat de beloning rechtvaardiger is geworden.",
    "Évolution : {delta}. Une RPBD plus faible décrit une dispersion plus étroite par rapport à la médiane. Elle ne montre pas que la rémunération est devenue plus équitable.",
    "Variazione: {delta}. Una RPBD più bassa descrive una dispersione minore rispetto alla mediana. Non dimostra che la retribuzione sia diventata più equa."),
"start.areas.title": (
    "Was Sie damit tun können", "What you can do with it", "Što možete raditi s alatom", "Qué puede hacer con la herramienta",
    "Wat u ermee kunt doen", "Ce que vous pouvez faire", "Che cosa si può fare"),
"start.areas.analyze.t": ("Analysieren", "Analyze", "Analizirati", "Analizar", "Analyseren", "Analyser", "Analizzare"),
"start.areas.analyze.d": (
    "Die RPBD je Vergleichsgruppe und Jahr berechnen: mit Grundgehalt (BASE) oder Gesamtvergütung (TOTAL), dynamischer oder fester Kohorte und dem experimentellen Quantilsindikator. Sehen, welcher Teil einer Veränderung aus der Spannweite und welcher aus dem Median stammt.",
    "Calculate the RPBD per comparison group and year: with base pay (BASE) or total pay (TOTAL), a dynamic or fixed cohort and the experimental quantile indicator. See how much of a change comes from the range and how much from the median.",
    "Izračunajte RPBD po usporednoj skupini i godini: s osnovnom plaćom (BASE) ili ukupnom plaćom (TOTAL), dinamičkom ili fiksnom kohortom i eksperimentalnim kvantilnim pokazateljem. Pogledajte koliki dio promjene potječe od raspona, a koliki od medijana.",
    "Calcule la RPBD por grupo de comparación y año: con salario base (BASE) o retribución total (TOTAL), cohorte dinámica o fija y el indicador experimental de cuantiles. Vea qué parte de un cambio procede del rango y qué parte de la mediana.",
    "Bereken de RPBD per vergelijkingsgroep en jaar: met basissalaris (BASE) of totale beloning (TOTAL), een dynamisch of vast cohort en de experimentele kwantielindicator. Zie welk deel van een verandering uit het bereik en welk deel uit de mediaan komt.",
    "Calculez la RPBD par groupe de comparaison et par année : sur le salaire de base (BASE) ou la rémunération totale (TOTAL), avec une cohorte dynamique ou fixe et l’indicateur expérimental par quantiles. Voyez quelle part d’une évolution provient de l’étendue et quelle part de la médiane.",
    "Calcolare la RPBD per gruppo di confronto e anno: con retribuzione base (BASE) o retribuzione totale (TOTAL), coorte dinamica o fissa e l’indicatore sperimentale per quantili. Vedere quanta parte di una variazione deriva dal campo di variazione e quanta dalla mediana."),
"start.areas.simulate.t": ("Simulieren", "Simulate", "Simulirati", "Simular", "Simuleren", "Simuler", "Simulare"),
"start.areas.simulate.d": (
    "Geplante Anpassungen hypothetisch durchrechnen: prozentual oder als Betrag je Person, für alle Gruppen gleich oder je Gruppe verschieden, mit hypothetischen Neueinstellungen. Szenarien speichern und mit dem Ist-Jahr vergleichen.",
    "Work through planned adjustments hypothetically: as a percentage or an amount per person, the same for all groups or different per group, with hypothetical new hires. Save scenarios and compare them with the actual year.",
    "Hipotetski izračunajte planirane prilagodbe: postotno ili kao iznos po osobi, jednako za sve skupine ili različito po skupini, s hipotetskim novim zapošljavanjima. Spremite scenarije i usporedite ih sa stvarnom godinom.",
    "Calcule de forma hipotética los ajustes previstos: en porcentaje o como importe por persona, igual para todos los grupos o distinto por grupo, con nuevas contrataciones hipotéticas. Guarde escenarios y compárelos con el año real.",
    "Reken geplande aanpassingen hypothetisch door: als percentage of als bedrag per persoon, gelijk voor alle groepen of per groep verschillend, met hypothetische nieuwe medewerkers. Sla scenario’s op en vergelijk ze met het werkelijke jaar.",
    "Calculez de manière hypothétique les ajustements prévus : en pourcentage ou en montant par personne, identiques pour tous les groupes ou différents par groupe, avec des embauches hypothétiques. Enregistrez des scénarios et comparez-les à l’année réelle.",
    "Calcolare in modo ipotetico gli adeguamenti previsti: in percentuale o come importo per persona, uguali per tutti i gruppi o diversi per gruppo, con nuove assunzioni ipotetiche. Salvare gli scenari e confrontarli con l’anno effettivo."),
"start.areas.understand.t": ("Verstehen", "Understand", "Razumjeti", "Comprender", "Begrijpen", "Comprendre", "Comprendere"),
"start.areas.understand.d": (
    "Regelbasierte Erläuterungen in klarer Sprache zu jedem Ergebnis: Beobachtungen, rechnerische Zusammenhänge und mögliche Erklärungen sind getrennt gekennzeichnet. Es arbeitet keine KI im Hintergrund.",
    "Rule-based explanations in plain language for every result: observations, arithmetic relationships and possible explanations are labelled separately. No AI works in the background.",
    "Objašnjenja temeljena na pravilima, jasnim jezikom, za svaki rezultat: zapažanja, računski odnosi i moguća objašnjenja zasebno su označeni. U pozadini ne radi nikakva umjetna inteligencija.",
    "Explicaciones basadas en reglas y en lenguaje claro para cada resultado: las observaciones, las relaciones aritméticas y las posibles explicaciones se señalan por separado. No trabaja ninguna IA en segundo plano.",
    "Op regels gebaseerde uitleg in heldere taal bij elk resultaat: waarnemingen, rekenkundige verbanden en mogelijke verklaringen worden apart aangeduid. Er werkt geen AI op de achtergrond.",
    "Des explications fondées sur des règles, en langage clair, pour chaque résultat : observations, relations arithmétiques et explications possibles sont signalées séparément. Aucune IA ne travaille en arrière-plan.",
    "Spiegazioni basate su regole, in linguaggio chiaro, per ogni risultato: osservazioni, relazioni aritmetiche e possibili spiegazioni sono indicate separatamente. Nessuna IA lavora in background."),
"start.areas.learn.t": ("Lernen", "Learn", "Učiti", "Aprender", "Leren", "Apprendre", "Imparare"),
"start.areas.learn.d": (
    "Methodenseite, RPBD GUIDE, Glossar und Benutzerhandbuch erklären Formel, Erweiterungen und Grenzen mit Rechenbeispielen – in sieben Sprachen und auch offline.",
    "The method page, the RPBD GUIDE, the glossary and the user guide explain the formula, its extensions and its limits with worked examples – in seven languages and offline too.",
    "Stranica o metodi, RPBD GUIDE, pojmovnik i korisnički priručnik objašnjavaju formulu, proširenja i ograničenja na računskim primjerima – na sedam jezika i izvan mreže.",
    "La página del método, la RPBD GUIDE, el glosario y la guía del usuario explican la fórmula, sus extensiones y sus límites con ejemplos de cálculo, en siete idiomas y también sin conexión.",
    "De methodepagina, de RPBD GUIDE, de woordenlijst en de gebruikershandleiding leggen de formule, de uitbreidingen en de beperkingen uit met rekenvoorbeelden – in zeven talen en ook offline.",
    "La page Méthode, le RPBD GUIDE, le glossaire et le guide d’utilisation expliquent la formule, ses extensions et ses limites à l’aide d’exemples chiffrés, en sept langues et aussi hors ligne.",
    "La pagina del metodo, la RPBD GUIDE, il glossario e la guida per l’utente spiegano la formula, le estensioni e i limiti con esempi di calcolo, in sette lingue e anche offline."),
"start.share.title": (
    "Ergebnisse geschützt kommunizieren", "Communicate results with protection", "Zaštićeno priopćavanje rezultata",
    "Comunicar resultados de forma protegida", "Resultaten beschermd communiceren", "Communiquer les résultats de manière protégée",
    "Comunicare i risultati in modo protetto"),
"start.share.text": (
    "Kommunikationsansicht und Berichte zeigen nur Ergebnisse, die der Datenschutzfilter freigegeben hat: Kleine Gruppen und Werte, die auf Einzelpersonen schließen lassen könnten, werden unterdrückt, freigegebene Werte gerundet. Exporte sind als geschützt oder vertraulich gekennzeichnet, und jede Freigabe wird im Freigabeprotokoll des Projekts festgehalten. Ein Prompt für einen externen KI-Assistenten kann aus freigegebenen Ergebnissen erstellt werden; übertragen wird er nur, wenn Sie ihn selbst kopieren.",
    "The communication view and reports show only results released by the privacy filter: small groups and values that could point to individuals are suppressed, and released values are rounded. Exports are labelled as protected or confidential, and every release is recorded in the project’s release log. A prompt for an external AI assistant can be created from released results; it leaves the app only if you copy it yourself.",
    "Komunikacijski prikaz i izvješća prikazuju samo rezultate koje je objavio filtar zaštite privatnosti: male skupine i vrijednosti koje bi mogle upućivati na pojedince potiskuju se, a objavljene vrijednosti zaokružuju. Izvozi su označeni kao zaštićeni ili povjerljivi, a svaka se objava bilježi u zapisniku objava projekta. Iz objavljenih rezultata može se izraditi upit za vanjskog AI asistenta; aplikaciju napušta samo ako ga sami kopirate.",
    "La vista de comunicación y los informes solo muestran resultados publicados por el filtro de privacidad: se suprimen los grupos pequeños y los valores que podrían remitir a personas concretas, y los valores publicados se redondean. Las exportaciones se marcan como protegidas o confidenciales, y cada publicación queda registrada en el registro de publicaciones del proyecto. A partir de resultados publicados puede crearse un prompt para un asistente de IA externo; solo sale de la aplicación si usted mismo lo copia.",
    "De communicatieweergave en rapporten tonen alleen resultaten die door het privacyfilter zijn vrijgegeven: kleine groepen en waarden die naar individuele personen kunnen verwijzen worden onderdrukt, vrijgegeven waarden worden afgerond. Exports zijn gemarkeerd als beschermd of vertrouwelijk, en elke vrijgave wordt vastgelegd in het vrijgavelogboek van het project. Uit vrijgegeven resultaten kan een prompt voor een externe AI-assistent worden gemaakt; die verlaat de app alleen als u hem zelf kopieert.",
    "La vue de communication et les rapports n’affichent que les résultats publiés par le filtre de confidentialité : les petits groupes et les valeurs susceptibles de renvoyer à des personnes sont supprimés, les valeurs publiées sont arrondies. Les exports sont marqués comme protégés ou confidentiels, et chaque publication est consignée dans le journal des publications du projet. Un prompt destiné à un assistant d’IA externe peut être créé à partir des résultats publiés ; il ne quitte l’application que si vous le copiez vous-même.",
    "La vista di comunicazione e i report mostrano solo i risultati pubblicati dal filtro privacy: i gruppi piccoli e i valori che potrebbero ricondurre a singole persone vengono soppressi, i valori pubblicati vengono arrotondati. Le esportazioni sono contrassegnate come protette o riservate e ogni pubblicazione viene annotata nel registro delle pubblicazioni del progetto. Dai risultati pubblicati si può creare un prompt per un assistente di IA esterno; esce dall’applicazione solo se lo si copia personalmente."),
"start.method.title": (
    "Die Methode: Relative Pay Band Development", "The method: Relative Pay Band Development",
    "Metoda: Relative Pay Band Development", "El método: Relative Pay Band Development",
    "De methode: Relative Pay Band Development", "La méthode : Relative Pay Band Development",
    "Il metodo: Relative Pay Band Development"),
"start.method.text": (
    "Die RPBD teilt die Spannweite einer Vergleichsgruppe – Maximum minus Minimum – durch ihren Median. Sie beschreibt damit, wie weit die Vergütung relativ zum typischen Niveau auseinanderliegt und wie sich diese Spreizung von Jahr zu Jahr entwickelt. RPBD INSIGHT berechnet die Originalformel exakt und kennzeichnet alle Erweiterungen als solche.",
    "The RPBD divides the range of a comparison group – maximum minus minimum – by its median. It thus describes how widely pay is spread relative to the typical level, and how that spread develops from year to year. RPBD INSIGHT calculates the original formula exactly and labels every extension as such.",
    "RPBD dijeli raspon usporedne skupine – maksimum minus minimum – njezinim medijanom. Time opisuje koliko se plaće razilaze u odnosu na tipičnu razinu i kako se ta raspršenost razvija iz godine u godinu. RPBD INSIGHT točno izračunava izvornu formulu i sva proširenja označava kao takva.",
    "La RPBD divide el rango de un grupo de comparación –máximo menos mínimo– entre su mediana. Describe así cuánto se dispersa la retribución respecto al nivel típico y cómo evoluciona esa dispersión de un año a otro. RPBD INSIGHT calcula la fórmula original de forma exacta y señala cada extensión como tal.",
    "De RPBD deelt de spreidingsbreedte van een vergelijkingsgroep – maximum min minimum – door de mediaan. Zo beschrijft ze hoe ver de beloning uiteenligt ten opzichte van het gangbare niveau en hoe die spreiding zich van jaar tot jaar ontwikkelt. RPBD INSIGHT berekent de oorspronkelijke formule exact en markeert elke uitbreiding als zodanig.",
    "La RPBD divise l’étendue d’un groupe de comparaison – maximum moins minimum – par sa médiane. Elle décrit ainsi l’écart des rémunérations par rapport au niveau typique et l’évolution de cette dispersion d’une année à l’autre. RPBD INSIGHT calcule la formule originale de manière exacte et signale chaque extension comme telle.",
    "La RPBD divide il campo di variazione di un gruppo di confronto – massimo meno minimo – per la sua mediana. Descrive così quanto le retribuzioni si discostano dal livello tipico e come questa dispersione evolve di anno in anno. RPBD INSIGHT calcola la formula originale in modo esatto e indica ogni estensione come tale."),
"start.method.paper": (
    "Veröffentlicht von Logara (2026) in IJPREMS 6(1), 126–138:", "Published by Logara (2026) in IJPREMS 6(1), 126–138:",
    "Objavio Logara (2026.) u časopisu IJPREMS 6(1), 126–138:", "Publicado por Logara (2026) en IJPREMS 6(1), 126–138:",
    "Gepubliceerd door Logara (2026) in IJPREMS 6(1), 126–138:", "Publié par Logara (2026) dans IJPREMS 6(1), 126–138 :",
    "Pubblicato da Logara (2026) in IJPREMS 6(1), 126–138:"),
"start.method.pdf": (
    "Artikel (PDF, englisch)", "Article (PDF)", "Članak (PDF, na engleskom)", "Artículo (PDF, en inglés)",
    "Artikel (pdf, Engelstalig)", "Article (PDF, en anglais)", "Articolo (PDF, in inglese)"),
"start.method.more": (
    "Methode, Erweiterungen und Grenzen im Detail", "Method, extensions and limits in detail",
    "Metoda, proširenja i ograničenja detaljno", "Método, extensiones y límites en detalle",
    "Methode, uitbreidingen en beperkingen in detail", "Méthode, extensions et limites en détail",
    "Metodo, estensioni e limiti nel dettaglio"),
"method.lab": (
    "RPBD INSIGHT ist ein Forschungsprojekt des {lab}.", "RPBD INSIGHT is a research project of {lab}.",
    "RPBD INSIGHT istraživački je projekt laboratorija {lab}.", "RPBD INSIGHT es un proyecto de investigación de {lab}.",
    "RPBD INSIGHT is een onderzoeksproject van {lab}.", "RPBD INSIGHT est un projet de recherche de {lab}.",
    "RPBD INSIGHT è un progetto di ricerca di {lab}."),
"licenses.title": (
    "Lizenzen",
    "Licenses",
    "Licencije",
    "Licencias",
    "Licenties",
    "Licences",
    "Licenze"),
"licenses.lead": (
    "Lizenzen von RPBD INSIGHT selbst, seiner Dokumentation und der enthaltenen Komponenten von Drittanbietern. Die Lizenztexte der Software sind unten vollständig wiedergegeben; alle Lizenztexte liegen jedem Paket bei.",
    "Licences of RPBD INSIGHT itself, of its documentation and of the third-party components it includes. The licence texts of the software are reproduced in full below; all licence texts are included in every package.",
    "Licencije same aplikacije RPBD INSIGHT, njezine dokumentacije i sadržanih komponenti trećih strana. Tekstovi licencija softvera u cijelosti su navedeni u nastavku; svi tekstovi licencija priloženi su svakom paketu.",
    "Licencias de RPBD INSIGHT, de su documentación y de los componentes de terceros que incluye. Los textos de licencia del software se reproducen íntegramente a continuación; todos los textos de licencia se incluyen en cada paquete.",
    "Licenties van RPBD INSIGHT zelf, van de documentatie en van de meegeleverde componenten van derden. De licentieteksten van de software staan hieronder volledig weergegeven; alle licentieteksten worden met elk pakket meegeleverd.",
    "Licences de RPBD INSIGHT lui-même, de sa documentation et des composants tiers qu’il contient. Les textes de licence du logiciel sont reproduits intégralement ci-dessous ; tous les textes de licence sont joints à chaque paquet.",
    "Licenze di RPBD INSIGHT, della sua documentazione e dei componenti di terze parti inclusi. I testi delle licenze del software sono riportati integralmente qui sotto; tutti i testi delle licenze sono inclusi in ogni pacchetto."),
"licenses.shipped": (
    "Komponenten in der Anwendung", "Components in the application", "Komponente u aplikaciji", "Componentes de la aplicación",
    "Componenten in de applicatie", "Composants de l’application", "Componenti dell’applicazione"),
"licenses.col.component": ("Komponente", "Component", "Komponenta", "Componente", "Component", "Composant", "Componente"),
"licenses.col.version": ("Version", "Version", "Verzija", "Versión", "Versie", "Version", "Versione"),
"licenses.col.license": ("Lizenz", "Licence", "Licencija", "Licencia", "Licentie", "Licence", "Licenza"),
"licenses.col.use": ("Verwendung", "Used for", "Namjena", "Uso", "Gebruikt voor", "Utilisation", "Utilizzo"),
"licenses.use.ui": (
    "Benutzeroberfläche (Darstellung)", "User interface (rendering)", "Korisničko sučelje (prikaz)", "Interfaz de usuario (representación)",
    "Gebruikersinterface (weergave)", "Interface utilisateur (rendu)", "Interfaccia utente (visualizzazione)"),
"licenses.use.zip": (
    "Lesen und Schreiben von XLSX-Dateien (ZIP-Kompression)", "Reading and writing XLSX files (ZIP compression)",
    "Čitanje i pisanje datoteka XLSX (ZIP kompresija)", "Lectura y escritura de archivos XLSX (compresión ZIP)",
    "Lezen en schrijven van XLSX-bestanden (ZIP-compressie)", "Lecture et écriture de fichiers XLSX (compression ZIP)",
    "Lettura e scrittura di file XLSX (compressione ZIP)"),
"licenses.use.fontSerif": (
    "Schrift für Überschriften", "Typeface for headings", "Pismo za naslove", "Tipografía de los títulos",
    "Lettertype voor koppen", "Police des titres", "Carattere per i titoli"),
"licenses.use.fontSans": (
    "Schrift für Text", "Typeface for text", "Pismo za tekst", "Tipografía del texto", "Lettertype voor tekst",
    "Police du texte", "Carattere per il testo"),
"licenses.fonts": (
    "Die Schriften sind die von Adobe veröffentlichten Original-Schriftdateien (Variable Fonts), unverändert und mit vollständigem Zeichensatz eingebettet. „Source“ ist ein reservierter Schriftname (Reserved Font Name) von Adobe.",
    "The typefaces are the original variable font files published by Adobe, embedded unchanged with their full character set. “Source” is a Reserved Font Name of Adobe.",
    "Pisma su izvorne datoteke varijabilnih fontova koje je objavio Adobe, ugrađene bez izmjena i s potpunim skupom znakova. „Source” je rezervirani naziv pisma (Reserved Font Name) tvrtke Adobe.",
    "Las tipografías son los archivos originales de fuentes variables publicados por Adobe, incorporados sin cambios y con el juego de caracteres completo. «Source» es un nombre de fuente reservado (Reserved Font Name) de Adobe.",
    "De lettertypen zijn de originele variabele fontbestanden die Adobe heeft gepubliceerd, ongewijzigd en met de volledige tekenset ingesloten. ‘Source’ is een gereserveerde lettertypenaam (Reserved Font Name) van Adobe.",
    "Les polices sont les fichiers de polices variables originaux publiés par Adobe, intégrés sans modification avec leur jeu de caractères complet. « Source » est un nom de police réservé (Reserved Font Name) d’Adobe.",
    "I caratteri sono i file originali dei font variabili pubblicati da Adobe, incorporati senza modifiche e con il set di caratteri completo. «Source» è un nome di carattere riservato (Reserved Font Name) di Adobe."),
"licenses.dev": (
    'Entwicklungs- und Testwerkzeuge (z. B. TypeScript, Vite, Vitest, Playwright) sind nicht Teil der Anwendung. Sie sind in der Stückliste (SBOM) des Quellcodes aufgeführt.',
    'Development and test tools (such as TypeScript, Vite, Vitest and Playwright) are not part of the application. They are listed in the software bill of materials (SBOM) of the source code.',
    'Alati za razvoj i testiranje (npr. TypeScript, Vite, Vitest, Playwright) nisu dio aplikacije. Navedeni su u popisu softverskih komponenti (SBOM) izvornog koda.',
    'Las herramientas de desarrollo y prueba (p. ej., TypeScript, Vite, Vitest, Playwright) no forman parte de la aplicación. Figuran en la lista de componentes de software (SBOM) del código fuente.',
    'Ontwikkel- en testtools (zoals TypeScript, Vite, Vitest en Playwright) maken geen deel uit van de applicatie. Ze staan in de softwarestuklijst (SBOM) van de broncode.',
    'Les outils de développement et de test (par ex. TypeScript, Vite, Vitest, Playwright) ne font pas partie de l’application. Ils figurent dans la nomenclature logicielle (SBOM) du code source.',
    'Gli strumenti di sviluppo e di test (ad es. TypeScript, Vite, Vitest, Playwright) non fanno parte dell’applicazione. Sono elencati nella distinta dei componenti software (SBOM) del codice sorgente.'),
"licenses.own": (
    "RPBD INSIGHT ist Open-Source-Software unter der MIT-Lizenz. Copyright (c) 2026 Tomislav Logara.",
    "RPBD INSIGHT is open-source software under the MIT License. Copyright (c) 2026 Tomislav Logara.",
    "RPBD INSIGHT je softver otvorenog koda pod licencijom MIT. Copyright (c) 2026 Tomislav Logara.",
    "RPBD INSIGHT es software de código abierto bajo la licencia MIT. Copyright (c) 2026 Tomislav Logara.",
    "RPBD INSIGHT is opensourcesoftware onder de MIT-licentie. Copyright (c) 2026 Tomislav Logara.",
    "RPBD INSIGHT est un logiciel open source sous licence MIT. Copyright (c) 2026 Tomislav Logara.",
    "RPBD INSIGHT è software open source con licenza MIT. Copyright (c) 2026 Tomislav Logara."),
"licenses.textOf": (
    "Lizenztext: {name}", "Licence text: {name}", "Tekst licencije: {name}", "Texto de la licencia: {name}",
    "Licentietekst: {name}", "Texte de la licence : {name}", "Testo della licenza: {name}"),
"guide.dl.title": ("Downloads", "Downloads", "Preuzimanja", "Descargas", "Downloads", "Téléchargements", "Download"),
"guide.dl.pdf": (
    "Benutzerhandbuch als PDF", "User guide as PDF", "Korisnički priručnik kao PDF", "Guía del usuario en PDF",
    "Gebruikershandleiding als pdf", "Guide d’utilisation en PDF", "Guida per l’utente in PDF"),
"guide.dl.pdfOffline": (
    "In der Offline-Fassung liegen die PDF-Dateien im Ordner guide neben RPBD_INSIGHT.html.",
    "In the offline version, the PDF files are in the guide folder next to RPBD_INSIGHT.html.",
    "U izvanmrežnoj verziji PDF datoteke nalaze se u mapi guide pokraj datoteke RPBD_INSIGHT.html.",
    "En la versión sin conexión, los archivos PDF están en la carpeta guide junto a RPBD_INSIGHT.html.",
    "In de offlineversie staan de pdf-bestanden in de map guide naast RPBD_INSIGHT.html.",
    "Dans la version hors ligne, les fichiers PDF se trouvent dans le dossier guide à côté de RPBD_INSIGHT.html.",
    "Nella versione offline i file PDF si trovano nella cartella guide accanto a RPBD_INSIGHT.html."),
"guide.dl.offline": (
    "Offline-Paket", "Offline package", "Izvanmrežni paket", "Paquete sin conexión", "Offlinepakket", "Paquet hors ligne",
    "Pacchetto offline"),
"guide.dl.offlineText": (
    "Die vollständige Anwendung als eine HTML-Datei, dazu das Benutzerhandbuch als PDF in sieben Sprachen, synthetische Eingabevorlagen und die Lizenztexte. Funktioniert ohne Internetverbindung und ohne Installation.",
    "The complete application as a single HTML file, plus the user guide as PDF in seven languages, synthetic input templates and the licence texts. Works without an internet connection and without installation.",
    "Cijela aplikacija kao jedna HTML datoteka, uz korisnički priručnik kao PDF na sedam jezika, sintetičke predloške za unos i tekstove licencija. Radi bez internetske veze i bez instalacije.",
    "La aplicación completa en un único archivo HTML, además de la guía del usuario en PDF en siete idiomas, plantillas de entrada sintéticas y los textos de licencia. Funciona sin conexión a internet y sin instalación.",
    "De volledige applicatie als één HTML-bestand, plus de gebruikershandleiding als pdf in zeven talen, synthetische invoersjablonen en de licentieteksten. Werkt zonder internetverbinding en zonder installatie.",
    "L’application complète sous forme d’un seul fichier HTML, avec le guide d’utilisation en PDF en sept langues, des modèles de saisie synthétiques et les textes de licence. Fonctionne sans connexion internet et sans installation.",
    "L’applicazione completa come unico file HTML, insieme alla guida per l’utente in PDF in sette lingue, ai modelli di inserimento sintetici e ai testi delle licenze. Funziona senza connessione a internet e senza installazione."),
"guide.dl.offlineHere": (
    "Sie verwenden bereits die Offline-Fassung.", "You are already using the offline version.", "Već koristite izvanmrežnu verziju.",
    "Ya está usando la versión sin conexión.", "U gebruikt al de offlineversie.", "Vous utilisez déjà la version hors ligne.",
    "Si sta già usando la versione offline."),
"guide.dl.offlineAction": (
    "Offline-Paket herunterladen", "Download offline package", "Preuzmite izvanmrežni paket", "Descargar el paquete sin conexión",
    "Offlinepakket downloaden", "Télécharger le paquet hors ligne", "Scaricare il pacchetto offline"),
"guide.dl.sums": (
    "SHA-256-Prüfsummen", "SHA-256 checksums", "SHA-256 kontrolni zbrojevi", "Sumas de comprobación SHA-256",
    "SHA-256-controlesommen", "Sommes de contrôle SHA-256", "Checksum SHA-256"),
"licenses.docs": (
    "Die Dokumentation einschließlich des Benutzerhandbuchs und seiner PDF-Fassungen steht unter Creative Commons Namensnennung 4.0 International (CC BY 4.0). Die vollständigen Lizenztexte stehen in den Dateien LICENSE und LICENSE-docs des Quellcodes und der Pakete.",
    "The documentation, including this user guide and its PDF versions, is licensed under Creative Commons Attribution 4.0 International (CC BY 4.0). The full licence texts are in the files LICENSE and LICENSE-docs of the source code and the packages.",
    "Dokumentacija, uključujući korisnički priručnik i njegove PDF verzije, licencirana je pod licencijom Creative Commons Imenovanje 4.0 međunarodna (CC BY 4.0). Potpuni tekstovi licencija nalaze se u datotekama LICENSE i LICENSE-docs izvornog koda i paketa.",
    "La documentación, incluida la guía del usuario y sus versiones en PDF, se publica bajo Creative Commons Atribución 4.0 Internacional (CC BY 4.0). Los textos completos de las licencias figuran en los archivos LICENSE y LICENSE-docs del código fuente y de los paquetes.",
    "De documentatie, inclusief de gebruikershandleiding en de pdf-versies daarvan, valt onder Creative Commons Naamsvermelding 4.0 Internationaal (CC BY 4.0). De volledige licentieteksten staan in de bestanden LICENSE en LICENSE-docs van de broncode en de pakketten.",
    "La documentation, y compris le guide d’utilisation et ses versions PDF, est publiée sous licence Creative Commons Attribution 4.0 International (CC BY 4.0). Les textes complets des licences figurent dans les fichiers LICENSE et LICENSE-docs du code source et des paquets.",
    "La documentazione, compresa la guida per l’utente e le sue versioni PDF, è rilasciata con licenza Creative Commons Attribuzione 4.0 Internazionale (CC BY 4.0). I testi completi delle licenze si trovano nei file LICENSE e LICENSE-docs del codice sorgente e dei pacchetti."),
"licenses.marks": (
    "Die Namen HUMAINFLOW, HUMAINFLOW Research Lab und RPBD INSIGHT sowie das Logo sind von diesen Lizenzen nicht erfasst.",
    "The names HUMAINFLOW, HUMAINFLOW Research Lab and RPBD INSIGHT and the logo are not covered by these licences.",
    "Nazivi HUMAINFLOW, HUMAINFLOW Research Lab i RPBD INSIGHT te logotip nisu obuhvaćeni ovim licencijama.",
    "Los nombres HUMAINFLOW, HUMAINFLOW Research Lab y RPBD INSIGHT y el logotipo no están cubiertos por estas licencias.",
    "De namen HUMAINFLOW, HUMAINFLOW Research Lab en RPBD INSIGHT en het logo vallen niet onder deze licenties.",
    "Les noms HUMAINFLOW, HUMAINFLOW Research Lab et RPBD INSIGHT ainsi que le logo ne sont pas couverts par ces licences.",
    "I nomi HUMAINFLOW, HUMAINFLOW Research Lab e RPBD INSIGHT e il logo non sono coperti da queste licenze."),
}

OVERRIDE = {
"start.claim": (
    "Verstehen, wie sich Vergütungsstrukturen entwickeln.", "Understand how pay structures evolve.",
    "Razumite kako se razvijaju strukture plaća.", "Comprenda cómo evolucionan las estructuras retributivas.",
    "Begrijp hoe beloningsstructuren zich ontwikkelen.", "Comprendre l’évolution des structures de rémunération.",
    "Comprendere come evolvono le strutture retributive."),
"start.lead": (
    "Untersuchen Sie, wie sich Gehaltsspannen im Zeitverlauf verändern, verstehen Sie die Faktoren hinter diesen Veränderungen und simulieren Sie die Wirkung künftiger Gehaltsanpassungen.",
    "Explore how salary ranges change over time, understand the factors behind those changes and simulate the impact of future pay adjustments.",
    "Istražite kako se rasponi plaća mijenjaju tijekom vremena, razumite čimbenike koji stoje iza tih promjena i simulirajte učinak budućih prilagodbi plaća.",
    "Explore cómo cambian los rangos salariales a lo largo del tiempo, comprenda los factores que hay detrás de esos cambios y simule el impacto de futuros ajustes salariales.",
    "Onderzoek hoe salarisbandbreedtes in de loop van de tijd veranderen, begrijp de factoren achter die veranderingen en simuleer het effect van toekomstige salarisaanpassingen.",
    "Explorez l’évolution des fourchettes de salaires dans le temps, comprenez les facteurs à l’origine de ces changements et simulez l’impact de futurs ajustements salariaux.",
    "Esplorare come cambiano le fasce retributive nel tempo, comprendere i fattori alla base di questi cambiamenti e simulare l’impatto di futuri adeguamenti salariali."),
"start.p.confidential.d": (
    "Die Analystenansicht mit Einzeldaten ist vertraulich. Für Berichte und Weitergabe gibt es eine geschützte Ansicht, die nur gefilterte, gerundete Ergebnisse zeigt.",
    "The analyst view with individual records is confidential. For reports and sharing there is a protected view that shows only filtered, rounded results.",
    "Analitički prikaz s pojedinačnim podacima povjerljiv je. Za izvješća i dijeljenje postoji zaštićeni prikaz koji prikazuje samo filtrirane, zaokružene rezultate.",
    "La vista de analista con datos individuales es confidencial. Para informes y difusión existe una vista protegida que solo muestra resultados filtrados y redondeados.",
    "De analistenweergave met individuele gegevens is vertrouwelijk. Voor rapportages en delen is er een beschermde weergave die alleen gefilterde, afgeronde resultaten toont.",
    "La vue analyste avec des données individuelles est confidentielle. Pour les rapports et la diffusion, une vue protégée n’affiche que des résultats filtrés et arrondis.",
    "La vista analista con dati individuali è riservata. Per report e condivisione esiste una vista protetta che mostra solo risultati filtrati e arrotondati."),
"start.p.local.d": (
    "Ihre Daten verlassen dieses Browserfenster nicht. Die Anwendung sendet nichts an einen Server, verwendet keine Telemetrie und hat keine Verbindung zu einem KI-Dienst.",
    "Your data never leave this browser window. The application sends nothing to a server, uses no telemetry and has no connection to an AI service.",
    "Vaši podaci ne napuštaju ovaj prozor preglednika. Aplikacija ništa ne šalje poslužitelju, ne upotrebljava telemetriju i nije povezana ni s jednom uslugom umjetne inteligencije.",
    "Sus datos no salen de esta ventana del navegador. La aplicación no envía nada a ningún servidor, no utiliza telemetría y no tiene conexión con ningún servicio de IA.",
    "Uw gegevens verlaten dit browservenster niet. De applicatie stuurt niets naar een server, gebruikt geen telemetrie en heeft geen verbinding met een AI-dienst.",
    "Vos données ne quittent pas cette fenêtre du navigateur. L’application n’envoie rien à un serveur, n’utilise aucune télémétrie et n’est reliée à aucun service d’IA.",
    "I dati non lasciano questa finestra del browser. L’applicazione non invia nulla a un server, non usa telemetria e non è collegata ad alcun servizio di IA."),
"app.localOnly": (
    "Alle Berechnungen laufen lokal in diesem Browser. Die Anwendung überträgt keine Daten.",
    "All calculations run locally in this browser. The application transmits no data.",
    "Svi se izračuni izvode lokalno u ovom pregledniku. Aplikacija ne prenosi nikakve podatke.",
    "Todos los cálculos se realizan localmente en este navegador. La aplicación no transmite ningún dato.",
    "Alle berekeningen worden lokaal in deze browser uitgevoerd. De applicatie verstuurt geen gegevens.",
    "Tous les calculs sont effectués localement dans ce navigateur. L’application ne transmet aucune donnée.",
    "Tutti i calcoli vengono eseguiti localmente in questo browser. L’applicazione non trasmette alcun dato."),
"method.versions.preview": (
    "Freigabekandidat", "release candidate", "kandidat za izdanje", "versión candidata", "releasekandidaat",
    "version candidate", "versione candidata"),
"app.version": (
    "Version {version}", "Version {version}", "Verzija {version}", "Versión {version}", "Versie {version}",
    "Version {version}", "Versione {version}"),
}
