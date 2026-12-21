# RPBD INSIGHT – Guida per l’utente

_RPBD INSIGHT 1.0 · HUMAINFLOW Research Lab · Tutti gli esempi usano dati sintetici._

## A che cosa serve lo strumento {#purpose}

Le retribuzioni possono crescere nel complesso senza che le distanze tra di esse cambino allo stesso modo. RPBD INSIGHT aiuta a esaminare le strutture retributive all’interno di gruppi di ruoli comparabili, a seguirne l’evoluzione su più anni e a calcolare adeguamenti retributivi ipotetici prima di prendere qualsiasi decisione.

Lo strumento confronta la distanza tra la retribuzione più bassa e quella più alta di un gruppo con il livello retributivo tipico del gruppo, la mediana. Questo rapporto è la **Relative Pay Band Development (RPBD)** secondo Logara (2026).

RPBD INSIGHT è pensato per professionisti HR, specialisti delle retribuzioni, manager e ricercatori. L’uso è gratuito e avviene interamente nel browser. RPBD INSIGHT è software open source: il codice sorgente è rilasciato con licenza MIT e questa guida con licenza CC BY 4.0 (pagina **Licenze**).

> I risultati sono spunti per una verifica professionale. Non valutano l’equità retributiva, la discriminazione o la conformità giuridica e non raccomandano retribuzioni individuali.

## Iniziare in cinque minuti {#start}

1. **Aprire lo strumento.** Aprire il sito web o il file offline `RPBD_INSIGHT.html`. Al primo utilizzo l’interfaccia è in inglese; un’altra lingua si sceglie nell’intestazione. Il browser memorizza solo questa scelta.
2. **Caricare i dati dimostrativi.** Nella pagina iniziale scegliere **Carica i dati dimostrativi**. La demo contiene quattro gruppi di confronto sintetici dal 2022 al 2026 con ingressi e uscite, un valore anomalo, una lacuna nei dati e una rottura strutturale.
3. **Panoramica.** Ogni gruppo di confronto appare come una pila di strati, uno per anno. Più uno strato è largo, maggiore è la dispersione relativa.
4. **Analisi.** Selezionare gruppi e un periodo. Confrontare RPBD, mediana e campo di variazione e leggere l’interpretazione sotto i grafici.
5. **Simulazione.** Creare uno scenario, ad esempio lo stesso importo per tutti, e confrontarlo con l’anno effettivo. I dati effettivi restano invariati.
6. **Report.** Creare una pubblicazione e consultare la vista di comunicazione protetta, che mostra solo risultati filtrati e arrotondati.

I punti interrogativi accanto a indicatori e funzioni aprono la **RPBD GUIDE** con brevi spiegazioni. La pagina **Metodo** contiene la formula, le estensioni, i limiti e il glossario.

## Capire la RPBD con un esempio {#example}

Un gruppo di confronto è composto da tre persone. L’anno successivo ciascuna guadagna 10.000 € in più. Il campo di variazione assoluto resta lo stesso, ma il suo rapporto con la mediana diminuisce.

| Indicatore | 2025 | 2026 |
|---|---|---|
| Minimo | 40.000 € | 50.000 € |
| Mediana | 50.000 € | 60.000 € |
| Massimo | 60.000 € | 70.000 € |
| Campo di variazione (max − min) | 20.000 € | 20.000 € |
| RPBD | 40,0% | 33,3% |

RPBD = (massimo − minimo) / mediana. Nel 2025 il campo di variazione di 20.000 € è esattamente il 40% della mediana; nel 2026 lo stesso campo di variazione è solo il 33,3% di una mediana più alta. La RPBD scende di circa 6,7 punti percentuali (p.p.), anche se nessuna distanza assoluta si è ridotta.

La differenza tra due valori di RPBD si esprime in punti percentuali: da 40,0% a 33,3% sono circa −6,7 p.p., non −6,7% in termini relativi.

| Classificazione | Che cosa descrive |
|---|---|
| Convergenza | La RPBD diminuisce più della tolleranza. |
| Stabile | La variazione rientra nella tolleranza (predefinita ±1 p.p.). |
| Divergenza | La RPBD aumenta più della tolleranza. |

> Una RPBD più bassa significa una dispersione minore rispetto alla mediana. Non significa che la retribuzione sia diventata più equa, e «stabile» non significa che le retribuzioni siano rimaste invariate.

## Preparare i dati {#data}

Definire prima un gruppo di confronto motivabile, ad esempio persone con compiti e livelli di responsabilità comparabili. Un reparto dell’organizzazione non è automaticamente un gruppo di confronto adatto. Documentare i criteri, soprattutto se ruoli o definizioni dei gruppi cambiano nel tempo.

| Colonna (EN / DE) | Contenuto |
|---|---|
| Group / Gruppe | Gruppo di confronto, ad esempio A o Sviluppo software. |
| Employee ID / Mitarbeiter-ID | Pseudonimo stabile, ad esempio P001. Nessun nome. |
| Year / Jahr | Anno solare dal 2000 al 2100. |
| Base pay / Grundgehalt | Importo annuo comparabile a tempo pieno in euro, maggiore di 0. |
| Allowances / Zulagen | Importo annuo in euro; 0 significa nessuna; vuoto significa sconosciuto. |
| Group ID / Gruppen-ID (facoltativo) | Chiave di gruppo stabile, indipendente dal nome del gruppo. |

Esempio in formato lungo (una riga per persona, gruppo e anno, valori sintetici):

| Group | Employee ID | Year | Base pay | Allowances |
|---|---|---|---|---|
| A | P001 | 2025 | 40000 | 0 |
| A | P002 | 2025 | 50000 | 0 |
| A | P001 | 2026 | 50000 | 0 |
| A | P002 | 2026 | 60000 | 0 |

- Usare esattamente una riga per persona, gruppo e anno. Sono riconosciute le intestazioni di colonna in inglese e in tedesco.
- Scegliere la modalità ID adatta ai propri pseudonimi: **univoco in tutti i gruppi** (consigliato; così le sovrapposizioni tra gruppi sono rilevabili) oppure **univoco per gruppo**.
- In Excel formattare come testo le celle con gli ID, soprattutto in presenza di zeri iniziali.
- Usare la stessa valuta, la stessa base annua ed equivalenti a tempo pieno comparabili. Lo strumento non converte tempo parziale, anni incompleti o valute.
- Inserire solo i dati necessari. I modelli di inserimento sintetici (XLSX, CSV e dati aggregati) fanno parte del pacchetto offline (cartella `templates/`), scaricabile in cima a questa pagina.

## Importazione, inserimento manuale e dati aggregati {#import}

### Importare un file

1. Scegliere **Dati → Importazione** (oppure **Importare dati** nella pagina iniziale). Sono supportati file CSV e XLSX; se una cartella di lavoro ha più fogli, selezionare quello pertinente.
2. Verificare e confermare il formato numerico del file (ad esempio 1.234,56 o 1,234.56) e la modalità ID. Il formato numerico del file è indipendente dalla lingua dell’interfaccia.
3. Leggere tutti gli errori e gli avvisi nell’anteprima. Gli errori vanno corretti. Gli avvisi sono motivi di verifica, non una conferma che i dati siano corretti.
4. Decidere se sostituire o unire i dati esistenti, verificare l’effetto e confermare.

I file sono limitati a 10 MiB e 50.000 righe di dati. Il file di origine non viene mai modificato. Formule, osservazioni duplicate, importi non validi e alcune strutture di file problematiche vengono respinti; esportare prima i risultati delle formule come valori. La lettura è stata verificata con file sintetici scritti da RPBD INSIGHT e da LibreOffice; i file di altri programmi di fogli di calcolo non sono stati verificati.

### Inserire e modificare manualmente

In **Dati → Inserire e modificare** si aggiungono o si modificano osservazioni. Le modifiche sono tenute prima come bozza: è possibile annullare singoli passaggi, scartare la bozza o applicare espressamente tutte le modifiche.

In **Dati → Gruppi di confronto** si gestiscono denominazioni e descrizioni dei gruppi e si segnano gli anni di rottura strutturale. Una rottura strutturale è una modifica della definizione del gruppo che limita i confronti a cavallo di quell’anno.

### Solo dati aggregati

Se si dispone solo di sintesi, scegliere **Inserire dati aggregati** nella pagina iniziale. Per ogni gruppo, anno e base retributiva inserire il numero di persone, il minimo, la mediana e il massimo. Lo strumento ne ricava la RPBD e le variazioni rispetto all’anno precedente. Coorti fisse, indicatore per quantili e simulazione non sono disponibili con dati aggregati, perché la composizione dei gruppi non è nota.

## File di progetto {#project}

In **Dati → File di progetto** si salva lo stato confermato del progetto come file `.json`: dati, denominazioni dei gruppi, impostazioni, scenari salvati e registro delle pubblicazioni. Confermare prima l’avviso di riservatezza. Il file contiene dati retributivi individuali e non è cifrato; conservarlo solo in un luogo autorizzato.

**Scegli il file di progetto** apre un progetto salvato. Il file viene verificato completamente prima di sostituire lo stato di lavoro attuale. I file di progetto di versioni precedenti vengono convertiti; lo strumento segnala se un file non conteneva un registro delle pubblicazioni.

**Impostazioni → Elimina tutto** rimuove dalla memoria dati, bozze, scenari, risultati e impostazioni. I file già scaricati o condivisi non sono interessati.

## Base retributiva, coorte e tolleranza {#settings}

Le impostazioni di analisi valgono per tutte le viste e vengono salvate con il file di progetto.

| Impostazione | Significato |
|---|---|
| Retribuzione base (BASE) | Solo la retribuzione base. Le indennità sconosciute non contano. |
| Retribuzione totale (TOTAL) | Retribuzione base più indennità note. Per impostazione predefinita le indennità sconosciute bloccano il valore; in alternativa le righe con indennità sconosciute possono essere escluse, e ciò viene indicato. |
| Coorte dinamica | Ogni anno tutte le persone osservate con valori validi in quell’anno. |
| Coorte fissa | Solo le persone con valori validi in ogni anno del periodo. |
| Tolleranza ε | Soglia per la classificazione, predefinita ±1 p.p.; 0 corrisponde all’articolo. Non è un test di significatività. |

## La RPBD e l’indicatore sperimentale per quantili {#indicators}

La RPBD viene calcolata esattamente come frazione dai valori in centesimi e arrotondata solo per la visualizzazione (un decimale). Servono almeno due valori validi e una mediana positiva.

**RPBD_Q (sperimentale)** sostituisce minimo e massimo con il 10° e il 90° percentile: RPBD_Q = (P90 − P10) / mediana, con interpolazione lineare (Hyndman e Fan, tipo 7). È disponibile a partire da dieci osservazioni valide nella coorte dinamica ed è sempre indicato come sperimentale. RPBD_Q non è mai maggiore della RPBD. Serve da controllo: se i due evolvono diversamente, gli estremi della distribuzione possono avere un ruolo. Non sostituisce la RPBD; l’interpretazione si basa sempre sulla RPBD originale.

## Campo di variazione assoluto e relativo {#range}

Il **campo di variazione assoluto** è il massimo meno il minimo in euro. Il **campo di variazione relativo** è la RPBD: lo stesso campo di variazione rapportato alla mediana. I due rispondono a domande diverse; per questo la vista analista riservata li mostra entrambi.

La **banda normalizzata** mostra minimo e massimo in percentuale della mediana (mediana = 100%). È visualizzata per impostazione predefinita, dove disponibile, e può essere disattivata.

L’effetto di un aumento dipende dalla sua forma:

| Situazione di partenza | Scenario | RPBD |
|---|---|---|
| 50.000 € e 70.000 € | Effettivo | 33,3% |
| 50.000 € e 70.000 € | +10%: 55.000 € / 77.000 € | 33,3% |
| 50.000 € e 70.000 € | +5.000 €: 55.000 € / 75.000 € | 30,8% |

Un aumento percentuale dell’intera retribuzione considerata lascia la RPBD sostanzialmente invariata (salvo l’arrotondamento ai centesimi). Un importo fisso alza la mediana mentre il campo di variazione resta uguale; la RPBD scende.

## Coorte dinamica e coorte fissa {#cohorts}

La **coorte dinamica** descrive il gruppo così com’era realmente in ogni anno, compresi ingressi e uscite. Le variazioni possono quindi derivare anche da una composizione diversa.

La **coorte fissa** segue solo le persone presenti con valori validi in ogni anno del periodo scelto. Mostra come è evoluta la retribuzione delle stesse persone. Prestare attenzione alla copertura: se restano solo poche persone, il risultato dice poco sull’intero gruppo. La coorte fissa richiede almeno due anni e non è disponibile con dati aggregati.

## Leggere i grafici {#charts}

- **Panoramica (strati):** uno strato per anno; la larghezza è la RPBD. Gli anni mancanti restano visibili come lacune.
- **RPBD per anno:** l’evoluzione nel tempo; le lacune non vengono colmate.
- **Variazione rispetto all’anno precedente:** la differenza con l’anno solare immediatamente precedente; mai a cavallo di una lacuna.
- **Δ di intervallo:** per un periodo di più anni, la variazione tra il primo e l’ultimo anno. La variazione annua è questa differenza divisa per il numero di anni. Una variazione cumulata pari a zero può nascondere passaggi di segno opposto.
- **Banda normalizzata:** minimo e massimo rispetto alla mediana (= 100%).
- **Coorte dinamica e fissa:** le due coorti affiancate, ciascuna con il numero di persone.
- **Tabella dei risultati** e **sintesi in parole:** tutti i valori dei grafici come testo, per la verifica e per i lettori di schermo.

## Simulazione {#simulation}

La simulazione mostra come adeguamenti retributivi o nuove assunzioni ipotetici potrebbero influire su un gruppo di confronto. È un calcolo modellistico, non una previsione né una decisione retributiva.

1. Aprire **Simulazione** e scegliere **Nuovo scenario**. Dargli un nome chiaro e selezionare un anno effettivo e i gruppi di confronto.
2. Scegliere un aumento della retribuzione base in percentuale (da 0,01 a 100) o come importo per persona all’anno, uguale per tutti i gruppi o diverso per gruppo. Le riduzioni retributive non sono previste.
3. Se necessario, aggiungere nuove assunzioni ipotetiche con gruppo, retribuzione base e indennità. Vengono aggiunte dopo l’adeguamento e non sono a loro volta adeguate.
4. Le indennità delle persone esistenti restano invariate; le indennità vuote restano sconosciute.
5. Confrontare anno effettivo e scenario: mediana, campo di variazione, RPBD, variazione in punti percentuali, indicatore per quantili se disponibile e importo modello normalizzato FTE.
6. Salvare o scartare espressamente lo scenario. Per conservarlo dopo la chiusura del browser, salvare anche il file di progetto.

L’importo modello normalizzato FTE è la somma di importi annui comparabili a tempo pieno. Non è un costo del personale effettivo né un budget. Se i dati effettivi cambiano, uno scenario salvato viene contrassegnato come basato su una base superata; viene ricalcolato solo dopo un nuovo collegamento esplicito.

## Interpretazione e RPBD GUIDE {#interpretation}

Sotto l’analisi e la simulazione un’interpretazione basata su regole spiega il risultato in linguaggio chiaro. Distingue quattro tipi di affermazione: **osservazione**, **relazione aritmetica**, **spiegazione possibile** e **limite**. Espandere una voce per vedere i valori su cui si basa.

Le spiegazioni possibili sono ipotesi da verificare con la conoscenza dell’organizzazione, non cause dimostrate. Verificare la qualità dei dati, l’assegnazione ai gruppi e le rotture strutturali. Non interviene alcuna IA: i testi seguono regole fisse e versionate, descritte nella documentazione del metodo.

## Pubblicazioni, vista di comunicazione e report {#reports}

La vista analista è riservata: mostra valori non arrotondati, dimensioni dei gruppi e importi, anche per gruppi piccoli. Tutto ciò che è destinato alla condivisione nasce da una **pubblicazione**.

### Creare una pubblicazione

Aprire **Report → Pubblicazione** e stabilire:

- il periodo (al massimo 10 anni) e i gruppi;
- la dimensione minima k per gruppo e anno (almeno 10; può solo essere aumentata);
- la tolleranza in punti percentuali interi;
- per ogni gruppo esattamente una vista (coorte dinamica o fissa); viene fissata con la prima pubblicazione del gruppo;
- la conferma che le denominazioni dei gruppi non contengono informazioni personali o riservate; altrimenti compaiono codici neutri;
- per i dati aggregati, la conferma che comparabilità e dimensioni dei gruppi sono state verificate.

Il filtro privacy decide quindi quali valori possono essere mostrati, li arrotonda (RPBD all’1%, variazioni a 1 p.p.) e annota la pubblicazione nel registro delle pubblicazioni.

### Vista di comunicazione

**Report → Vista di comunicazione** mostra solo i valori della pubblicazione corrente, con note sull’arrotondamento e sul significato di «non pubblicato». I valori non pubblicati non sono né 0 né «nessuna variazione». La vista non è un limite di accesso: chi può usare l’applicazione può aprire anche la vista analista. Vanno condivisi solo i file generati, mai l’applicazione aperta.

### Report ed esportazioni

**Report → Report ed esportazioni** crea file localmente a partire dall’anteprima, senza dati nascosti, metadati o formule:

- file HTML, tabelle in CSV, tabelle in XLSX, grafici in PNG e **Stampa o salva come PDF**;
- **Report protetto** (dalla pubblicazione): destinato alla condivisione;
- **Report dell’analista (riservato)**: valori non arrotondati, dimensioni dei gruppi e importi; solo per persone autorizzate;
- **Esportazione dei dati grezzi (riservato)**: tutti i dati individuali; solo dopo una conferma separata.

Ogni file indica se è protetto o riservato. La persona responsabile decide sulla condivisione; i file già condivisi non possono essere richiamati.

## Meccanismi di tutela della privacy e registro delle pubblicazioni {#privacy}

- **Elaborazione locale:** tutti i calcoli vengono eseguiti nel browser. L’applicazione non trasmette dati, non usa telemetria e non carica risorse esterne. Il browser memorizza solo la scelta della lingua.
- **Filtro privacy:** nelle uscite protette sopprime gruppi e anni sotto la dimensione minima, valori da cui si potrebbero dedurre altri valori, piccole variazioni di composizione, confronti a cavallo di rotture strutturali e – con ID univoci in tutti i gruppi – valori che rivelerebbero persone tramite gruppi quasi identici.
- **Registro delle pubblicazioni:** ogni pubblicazione viene annotata nel progetto e salvata con il file di progetto. Le nuove pubblicazioni vengono verificate insieme a tutte le pubblicazioni precedenti del progetto, affinché le combinazioni non rivelino valori protetti. Se un gruppo è stato compromesso da pubblicazioni precedenti, per esso non vengono pubblicati ulteriori valori.
- **Limiti:** il registro conosce solo le pubblicazioni di questo progetto. Pubblicazioni da altri file di progetto, informazioni esterne e report già condivisi possono comunque consentire deduzioni. La protezione è una regola del prodotto, non una garanzia di anonimato.

## AI Advisor: creare un prompt {#advisor}

L’**AI Advisor** crea un prompt testuale per un assistente di IA esterno a scelta. Non esiste alcun collegamento a un servizio di IA né una chiave API.

1. **Selezionare i risultati:** si usano solo i valori della pubblicazione corrente; i gruppi compaiono come codici neutri. Senza pubblicazione è possibile solo un prompt generale sul metodo senza dati di progetto.
2. **Verificare il prompt:** viene mostrato il testo completo con lunghezza e versione. Non è stato inviato nulla.
3. **Condividere sotto la propria responsabilità:** il prompt esce dall’applicazione solo se lo si copia. Un servizio di IA lo elabora secondo le proprie condizioni. Verificare prima se la condivisione è consentita. Le risposte dell’IA non sono verificate e non sono risultati di RPBD INSIGHT.

## Limiti del metodo {#limits}

- La RPBD dipende da soli tre valori per gruppo e anno: minimo, mediana e massimo. Singole retribuzioni insolite agli estremi possono modificarla molto.
- Descrive la dispersione, non le sue cause né la sua adeguatezza. Non è una misura di equità, discriminazione o conformità giuridica.
- I gruppi piccoli danno risultati instabili; l’analisi segnala i gruppi con meno di dieci persone.
- Variazioni di composizione, tempo parziale, anni incompleti e componenti retributive diverse incidono sulla comparabilità.
- La tolleranza è una convenzione, non un test statistico. Le simulazioni sono ipotetiche.

## Uso offline e versione ospitata {#offline}

Il sito web ospitato e il file offline contengono la stessa applicazione. Il file offline `RPBD_INSIGHT.html` funziona senza connessione a internet e senza installazione; aprirlo in un browser aggiornato. I browser testati e le lacune note sono elencati nelle note di rilascio.

Questa guida per l’utente è disponibile offline nell’applicazione. In **Download**, in cima a questa pagina, si può salvarla in PDF in tutte e sette le lingue; la versione ospitata offre lì anche il pacchetto offline completo con checksum SHA-256. Nel pacchetto offline i PDF si trovano nella cartella `guide/`. **Stampa o salva come PDF** crea un PDF nella lingua corrente.

## Problemi frequenti {#errors}

| Situazione | Che cosa fare |
|---|---|
| Non viene mostrata alcuna RPBD. | Verificare che ci siano almeno due valori validi e una mediana positiva; con la retribuzione totale controllare le indennità sconosciute. |
| Manca RPBD_Q. | Servono almeno dieci osservazioni valide, nella coorte dinamica e con dati individuali. |
| Manca una variazione (Δ). | Verificare l’anno immediatamente precedente e se entrambi gli anni sono calcolabili; gli anni mancanti non vengono mai sostituiti da 0. |
| Un numero non è valido dopo il cambio di lingua. | Verificare il formato originale; correggerlo o accettare il valore reinterpretato proposto. |
| L’importazione o l’apertura di un progetto non riesce. | Leggere il codice di errore; verificare dimensione del file, colonne e ID; esportare le formule come valori. |
| Un valore risulta «non pubblicato». | Il filtro privacy protegge le persone oppure il valore non è disponibile; vedere le note nella vista di comunicazione. |
| Una pubblicazione viene rifiutata. | Leggere il motivo, ad esempio denominazioni non confermate, una base retributiva modificata o impostazioni non valide. |
