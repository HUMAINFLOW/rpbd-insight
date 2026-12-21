# RPBD INSIGHT – Korisnički priručnik

_RPBD INSIGHT 1.0 · HUMAINFLOW Research Lab · Svi primjeri koriste sintetičke podatke._

## Čemu alat služi {#purpose}

Plaće mogu ukupno rasti, a da se razlike među njima ne mijenjaju na isti način. RPBD INSIGHT pomaže Vam da istražite strukture plaća unutar usporedivih skupina radnih mjesta, pratite njihov razvoj tijekom više godina i izračunate hipotetske prilagodbe plaća prije donošenja odluke.

Alat uspoređuje razliku između najniže i najviše plaće u skupini s tipičnom razinom plaća te skupine, medijanom. Taj omjer je **Relative Pay Band Development (RPBD)** prema Logari (2026.).

RPBD INSIGHT namijenjen je stručnjacima za ljudske potencijale, stručnjacima za plaće i naknade, rukovoditeljima i istraživačima. Korištenje je besplatno i u potpunosti se odvija u Vašem pregledniku. RPBD INSIGHT je softver otvorenog koda: izvorni kod licenciran je pod licencijom MIT, a ovaj priručnik pod licencijom CC BY 4.0 (stranica **Licencije**).

> Rezultati su povod za stručnu provjeru. Ne ocjenjuju pravednost plaća, diskriminaciju ni pravnu usklađenost i ne preporučuju pojedinačne plaće.

## Početak u pet minuta {#start}

1. **Otvorite alat.** Otvorite web-stranicu ili izvanmrežnu datoteku `RPBD_INSIGHT.html`. Pri prvom korištenju sučelje je na engleskom; drugi jezik odaberite u zaglavlju. Preglednik pamti samo taj odabir.
2. **Učitajte demo podatke.** Na početnoj stranici odaberite **Učitaj demo podatke**. Demo sadrži četiri sintetičke usporedne skupine od 2022. do 2026. s dolascima i odlascima, jednom stršećom vrijednošću, prazninom u podacima i strukturnim prekidom.
3. **Pregled.** Svaka usporedna skupina prikazana je kao niz slojeva, po jedan za svaku godinu. Što je sloj širi, to je relativna raspršenost veća.
4. **Analiza.** Odaberite skupine i razdoblje. Usporedite RPBD, medijan i raspon te pročitajte tumačenje ispod dijagrama.
5. **Simulacija.** Izradite scenarij, primjerice isti iznos za sve, i usporedite ga sa stvarnom godinom. Stvarni podaci ostaju nepromijenjeni.
6. **Izvješća.** Izradite objavu i pogledajte zaštićeni komunikacijski prikaz koji prikazuje samo filtrirane, zaokružene rezultate.

Upitnici pokraj pokazatelja i funkcija otvaraju **RPBD GUIDE** s kratkim objašnjenjima. Stranica **Metoda** sadrži formulu, proširenja, ograničenja i pojmovnik.

## Razumijevanje RPBD-a na primjeru {#example}

Usporedna skupina ima tri osobe. Sljedeće godine svaka od njih zarađuje 10.000 € više. Apsolutni raspon ostaje isti, ali njegov omjer prema medijanu postaje manji.

| Pokazatelj | 2025. | 2026. |
|---|---|---|
| Minimum | 40.000 € | 50.000 € |
| Medijan | 50.000 € | 60.000 € |
| Maksimum | 60.000 € | 70.000 € |
| Raspon (maks. − min.) | 20.000 € | 20.000 € |
| RPBD | 40,0 % | 33,3 % |

RPBD = (maksimum − minimum) / medijan. U 2025. raspon od 20.000 € iznosi točno 40 % medijana; u 2026. isti raspon iznosi samo 33,3 % višeg medijana. RPBD pada za oko 6,7 postotnih bodova (p. b.), iako se nijedna apsolutna razlika nije smanjila.

Razlika dviju vrijednosti RPBD-a izražava se u postotnim bodovima: s 40,0 % na 33,3 % iznosi oko −6,7 p. b., a ne −6,7 % relativno.

| Klasifikacija | Što opisuje |
|---|---|
| Konvergencija | RPBD se smanjuje za više od tolerancije. |
| Stabilno | Promjena je unutar tolerancije (zadano ±1 p. b.). |
| Divergencija | RPBD se povećava za više od tolerancije. |

> Niži RPBD znači manju raspršenost u odnosu na medijan. Ne znači da su plaće postale pravednije, a „stabilno” ne znači da su plaće ostale iste.

## Priprema podataka {#data}

Najprije odredite usporednu skupinu koju možete obrazložiti, primjerice osobe s usporedivim zadacima i razinama odgovornosti. Organizacijski odjel nije automatski prikladna usporedna skupina. Dokumentirajte svoje kriterije, osobito kada se uloge ili definicije skupina s vremenom mijenjaju.

| Stupac (EN / DE) | Sadržaj |
|---|---|
| Group / Gruppe | Usporedna skupina, primjerice A ili Razvoj softvera. |
| Employee ID / Mitarbeiter-ID | Stabilan pseudonim, primjerice P001. Bez imena. |
| Year / Jahr | Kalendarska godina od 2000. do 2100. |
| Base pay / Grundgehalt | Usporediv godišnji iznos za puno radno vrijeme u eurima, veći od 0. |
| Allowances / Zulagen | Godišnji iznos u eurima; 0 znači da ih nema; prazno znači nepoznato. |
| Group ID / Gruppen-ID (neobavezno) | Stabilan ključ skupine neovisan o nazivu skupine. |

Primjer u dugom formatu (jedan redak po osobi, skupini i godini, sintetičke vrijednosti):

| Group | Employee ID | Year | Base pay | Allowances |
|---|---|---|---|---|
| A | P001 | 2025 | 40000 | 0 |
| A | P002 | 2025 | 50000 | 0 |
| A | P001 | 2026 | 50000 | 0 |
| A | P002 | 2026 | 60000 | 0 |

- Koristite točno jedan redak po osobi, skupini i godini. Prepoznaju se engleski i njemački nazivi stupaca.
- Odaberite način identifikacije koji odgovara Vašim pseudonimima: **jedinstven za sve skupine** (preporučeno; tada se mogu otkriti preklapanja među skupinama) ili **jedinstven po skupini**.
- U Excelu oblikujte ćelije s ID-om kao tekst, osobito kod vodećih nula.
- Koristite istu valutu, istu godišnju osnovicu i usporedive ekvivalente punog radnog vremena. Alat ne preračunava rad u nepunom radnom vremenu, dijelove godine ni valute.
- Unesite samo podatke koji su Vam potrebni. Sintetički predlošci za unos (XLSX, CSV i agregirani podaci) dio su izvanmrežnog paketa (mapa `templates/`) koji možete preuzeti na vrhu ove stranice.

## Uvoz, ručni unos i agregirani podaci {#import}

### Uvoz datoteke

1. Odaberite **Podaci → Uvoz** (ili **Uvoz podataka** na početnoj stranici). Podržane su datoteke CSV i XLSX; ako radna knjiga ima više listova, odaberite relevantni.
2. Provjerite i potvrdite format brojeva u datoteci (primjerice 1.234,56 ili 1,234.56) i način identifikacije. Format brojeva u datoteci neovisan je o jeziku sučelja.
3. Pročitajte sve pogreške i upozorenja u pretpregledu. Pogreške se moraju ispraviti. Upozorenja su povod za provjeru, a ne potvrda da su podaci točni.
4. Odlučite hoćete li postojeće podatke zamijeniti ili spojiti, provjerite učinak i potvrdite.

Datoteke su ograničene na 10 MiB i 50.000 redaka podataka. Izvorna datoteka nikad se ne mijenja. Formule, dvostruka opažanja, nevaljani iznosi i određene problematične strukture datoteka odbijaju se; rezultate formula prethodno izvezite kao vrijednosti. Čitanje je provjereno sa sintetičkim datotekama koje su zapisali RPBD INSIGHT i LibreOffice; datoteke iz drugih programa za tablične izračune nisu provjerene.

### Ručni unos i uređivanje

U odjeljku **Podaci → Unos i uređivanje** dodajete ili mijenjate opažanja. Promjene se najprije vode kao nacrt: možete poništiti pojedine korake, odbaciti nacrt ili izričito primijeniti sve promjene.

U odjeljku **Podaci → Usporedne skupine** uređujete nazive i opise skupina te označavate godine strukturnog prekida. Strukturni prekid je promjena definicije skupine koja ograničava usporedbe preko te godine.

### Samo agregirani podaci

Ako imate samo sažetke, na početnoj stranici odaberite **Unos agregiranih podataka**. Za svaku skupinu, godinu i osnovicu plaće unesite broj osoba, minimum, medijan i maksimum. Alat iz toga izračunava RPBD i promjene u odnosu na prethodnu godinu. Fiksne kohorte, kvantilni pokazatelj i simulacija nisu dostupni za agregirane podatke jer sastav skupina nije poznat.

## Projektne datoteke {#project}

U odjeljku **Podaci → Projektna datoteka** spremate potvrđeno stanje projekta kao datoteku `.json`: podatke, nazive skupina, postavke, spremljene scenarije i zapisnik objava. Najprije potvrdite napomenu o povjerljivosti. Datoteka sadrži pojedinačne podatke o plaćama i nije šifrirana; čuvajte je samo na za to ovlaštenom mjestu.

**Odaberi projektnu datoteku** otvara spremljeni projekt. Datoteka se u cijelosti provjerava prije nego što zamijeni trenutačno radno stanje. Projektne datoteke iz ranijih verzija pretvaraju se; alat upozorava ako datoteka nije sadržavala zapisnik objava.

**Postavke → Izbriši sve** uklanja podatke, nacrte, scenarije, rezultate i postavke iz radne memorije. To ne utječe na datoteke koje su već preuzete ili podijeljene.

## Osnovica plaće, kohorta i tolerancija {#settings}

Postavke analize vrijede za sve prikaze i spremaju se s projektnom datotekom.

| Postavka | Značenje |
|---|---|
| Osnovna plaća (BASE) | Samo osnovna plaća. Nepoznati dodaci nisu važni. |
| Ukupna plaća (TOTAL) | Osnovna plaća uz poznate dodatke. Nepoznati dodaci prema zadanim postavkama blokiraju vrijednost; alternativno se retci s nepoznatim dodacima mogu isključiti, što se iskazuje. |
| Dinamička kohorta | Svake godine sve osobe opažene s valjanim vrijednostima u toj godini. |
| Fiksna kohorta | Samo osobe s valjanim vrijednostima u svakoj godini razdoblja. |
| Tolerancija ε | Prag za klasifikaciju, zadano ±1 p. b.; 0 odgovara radu. Nije test značajnosti. |

## RPBD i eksperimentalni kvantilni pokazatelj {#indicators}

RPBD se izračunava točno kao razlomak iz vrijednosti u centima i zaokružuje se samo za prikaz (jedno decimalno mjesto). Potrebne su najmanje dvije valjane vrijednosti i pozitivan medijan.

**RPBD_Q (eksperimentalno)** zamjenjuje minimum i maksimum 10. i 90. percentilom: RPBD_Q = (P90 − P10) / medijan, uz linearnu interpolaciju (Hyndman i Fan, tip 7). Dostupan je od deset valjanih opažanja u dinamičkoj kohorti i uvijek je označen kao eksperimentalan. RPBD_Q nikad nije veći od RPBD-a. Služi kao kontrola: ako se oba razvijaju različito, rubovi distribucije mogu imati ulogu. Ne zamjenjuje RPBD; tumačenje se uvijek temelji na izvornom RPBD-u.

## Apsolutni i relativni raspon {#range}

**Apsolutni raspon** je maksimum minus minimum u eurima. **Relativni raspon** je RPBD: isti raspon u odnosu na medijan. Oba odgovaraju na različita pitanja, zato povjerljivi analitički prikaz prikazuje oba.

**Normirani pojas** prikazuje minimum i maksimum kao postotak medijana (medijan = 100 %). Prema zadanim postavkama prikazuje se gdje je dostupan i može se isključiti.

Kako povećanje djeluje, ovisi o njegovu obliku:

| Polazište | Scenarij | RPBD |
|---|---|---|
| 50.000 € i 70.000 € | Stvarno | 33,3 % |
| 50.000 € i 70.000 € | +10 %: 55.000 € / 77.000 € | 33,3 % |
| 50.000 € i 70.000 € | +5.000 €: 55.000 € / 75.000 € | 30,8 % |

Postotno povećanje cijele promatrane plaće ostavlja RPBD u biti nepromijenjenim (osim zaokruživanja na cente). Fiksni iznos podiže medijan dok raspon ostaje isti pa RPBD pada.

## Dinamička i fiksna kohorta {#cohorts}

**Dinamička kohorta** opisuje skupinu onakvom kakva je stvarno bila svake godine, uključujući dolaske i odlaske. Promjene stoga mogu proizlaziti i iz drukčijeg sastava.

**Fiksna kohorta** prati samo osobe koje su bile prisutne s valjanim vrijednostima u svakoj godini odabranog razdoblja. Pokazuje kako su se razvijale plaće istih osoba. Pazite na obuhvat: ako ostane samo nekoliko osoba, rezultat malo govori o cijeloj skupini. Fiksna kohorta zahtijeva najmanje dvije godine i nije dostupna za agregirane podatke.

## Čitanje dijagrama {#charts}

- **Pregled (slojevi):** jedan sloj po godini; širina je RPBD. Godine koje nedostaju ostaju vidljive kao praznine.
- **RPBD po godini:** razvoj kroz vrijeme; praznine se ne popunjavaju.
- **Promjena u odnosu na prethodnu godinu:** razlika prema neposredno prethodnoj kalendarskoj godini; nikad preko praznine.
- **Δ intervala:** za razdoblje od više godina promjena između prve i posljednje godine. Promjena po godini je ta razlika podijeljena brojem godina. Kumulativna promjena od nule može skriti suprotne korake.
- **Normirani pojas:** minimum i maksimum u odnosu na medijan (= 100 %).
- **Dinamička i fiksna kohorta:** obje kohorte jedna uz drugu, svaka s brojem osoba.
- **Tablica rezultata** i **sažetak riječima:** sve vrijednosti dijagrama kao tekst, za provjeru i za čitače zaslona.

## Simulacija {#simulation}

Simulacija pokazuje kako bi hipotetske prilagodbe plaća ili nova zapošljavanja mogli utjecati na usporednu skupinu. To je modelni izračun, a ne prognoza ni odluka o plaći.

1. Otvorite **Simulacija** i odaberite **Novi scenarij**. Dajte mu jasan naziv i odaberite stvarnu godinu i usporedne skupine.
2. Odaberite povećanje osnovne plaće u postotku (0,01 do 100) ili kao iznos po osobi godišnje, jednako za sve skupine ili različito po skupini. Smanjenja plaća nisu predviđena.
3. Po potrebi dodajte hipotetska nova zapošljavanja sa skupinom, osnovnom plaćom i dodacima. Dodaju se nakon prilagodbe i sama se ne prilagođavaju.
4. Dodaci postojećih osoba ostaju nepromijenjeni; prazni dodaci ostaju nepoznati.
5. Usporedite stvarno stanje i scenarij: medijan, raspon, RPBD, promjenu u postotnim bodovima, kvantilni pokazatelj ako je dostupan i modelni iznos normiran na FTE.
6. Izričito spremite ili odbacite scenarij. Da biste ga zadržali nakon zatvaranja preglednika, spremite i projektnu datoteku.

Modelni iznos normiran na FTE zbroj je usporedivih godišnjih iznosa za puno radno vrijeme. Nije stvarni trošak osoblja ni proračun. Ako se stvarni podaci promijene, spremljeni scenarij označava se kao zasnovan na zastarjeloj osnovici; ponovno se izračunava tek kada ga izričito ponovno povežete.

## Tumačenje i RPBD GUIDE {#interpretation}

Ispod analize i simulacije tumačenje temeljeno na pravilima objašnjava rezultat jasnim jezikom. Razlikuje četiri vrste iskaza: **opažanje**, **računski odnos**, **moguće objašnjenje** i **ograničenje**. Proširite stavku da biste vidjeli vrijednosti na kojima se temelji.

Moguća objašnjenja su hipoteze koje treba provjeriti uz poznavanje organizacije, a ne dokazani uzroci. Provjerite kvalitetu podataka, raspodjelu u skupine i strukturne prekide. Umjetna inteligencija nije uključena: tekstovi slijede fiksna, verzionirana pravila opisana u dokumentaciji metode.

## Objave, komunikacijski prikaz i izvješća {#reports}

Analitički prikaz je povjerljiv: prikazuje nezaokružene vrijednosti, veličine skupina i iznose, i za male skupine. Sve što je namijenjeno dijeljenju nastaje iz **objave**.

### Izrada objave

Otvorite **Izvješća → Objava** i odredite:

- razdoblje (najviše 10 godina) i skupine;
- najmanju veličinu k po skupini i godini (najmanje 10; može se samo povećati);
- toleranciju u cijelim postotnim bodovima;
- za svaku skupinu točno jedan prikaz (dinamička ili fiksna kohorta); utvrđuje se prvom objavom skupine;
- potvrdu da nazivi skupina ne sadrže osobne ni povjerljive podatke; inače se prikazuju neutralne oznake;
- za agregirane podatke potvrdu da su usporedivost i veličine skupina provjerene.

Filtar zaštite privatnosti zatim odlučuje koje se vrijednosti smiju prikazati, zaokružuje ih (RPBD na 1 %, promjene na 1 p. b.) i bilježi objavu u zapisnik objava.

### Komunikacijski prikaz

**Izvješća → Komunikacijski prikaz** prikazuje samo vrijednosti trenutačne objave, s napomenama o zaokruživanju i o tome što znači „nije objavljeno”. Neobjavljene vrijednosti nisu ni 0 ni „bez promjene”. Prikaz nije granica pristupa: tko može upravljati aplikacijom, može otvoriti i analitički prikaz. Dijeliti treba samo izrađene datoteke, nikad otvorenu aplikaciju.

### Izvješća i izvoz

**Izvješća → Izvješća i izvoz** lokalno izrađuje datoteke iz pretpregleda, bez skrivenih podataka, metapodataka ili formula:

- HTML datoteka, tablice kao CSV, tablice kao XLSX, dijagrami kao PNG te **Ispis ili spremanje kao PDF**;
- **Zaštićeno izvješće** (iz objave): namijenjeno dijeljenju;
- **Analitičko izvješće (povjerljivo)**: nezaokružene vrijednosti, veličine skupina i iznosi; samo za ovlaštene osobe;
- **Izvoz izvornih podataka (povjerljivo)**: svi pojedinačni podaci; samo nakon zasebne potvrde.

Svaka datoteka navodi je li zaštićena ili povjerljiva. O dijeljenju odlučuje odgovorna osoba; već podijeljene datoteke ne mogu se povući.

## Mehanizmi zaštite privatnosti i zapisnik objava {#privacy}

- **Lokalna obrada:** svi se izračuni izvode u Vašem pregledniku. Aplikacija ne prenosi podatke, ne koristi telemetriju i ne učitava vanjske resurse. Preglednik pamti samo odabir jezika.
- **Filtar zaštite privatnosti:** u zaštićenim izlazima potiskuje skupine i godine ispod najmanje veličine, vrijednosti iz kojih bi se mogle izvesti druge vrijednosti, male promjene sastava, usporedbe preko strukturnih prekida i – uz ID-ove jedinstvene za sve skupine – vrijednosti koje bi otkrile osobe putem gotovo istovjetnih skupina.
- **Zapisnik objava:** svaka se objava bilježi u projektu i sprema s projektnom datotekom. Nove objave provjeravaju se zajedno sa svim ranijim objavama projekta kako kombinacije ne bi otkrile zaštićene vrijednosti. Ako je skupina ugrožena ranijim objavama, za nju se ne objavljuju daljnje vrijednosti.
- **Ograničenja:** zapisnik poznaje samo objave iz ovog projekta. Objave iz drugih projektnih datoteka, vanjske informacije i već podijeljena izvješća i dalje mogu omogućiti zaključivanje. Zaštita je pravilo proizvoda, a ne jamstvo anonimnosti.

## AI Advisor: izrada upita {#advisor}

**AI Advisor** izrađuje tekstualni upit (prompt) za vanjskog AI asistenta po Vašem izboru. Ne postoji veza ni s jednom uslugom umjetne inteligencije ni API ključ.

1. **Odaberite rezultate:** koriste se samo vrijednosti trenutačne objave; skupine se pojavljuju kao neutralne oznake. Bez objave moguć je samo opći upit o metodi bez podataka projekta.
2. **Provjerite upit:** prikazuje se cijeli tekst s duljinom i verzijom. Ništa nije poslano.
3. **Dijelite na vlastitu odgovornost:** upit napušta aplikaciju samo ako ga kopirate. AI usluga obrađuje ga prema vlastitim uvjetima. Prethodno provjerite je li dijeljenje dopušteno. Odgovori umjetne inteligencije nisu provjereni i nisu rezultati alata RPBD INSIGHT.

## Ograničenja metode {#limits}

- RPBD po skupini i godini ovisi o samo tri vrijednosti: minimumu, medijanu i maksimumu. Pojedinačne neuobičajene plaće na rubovima mogu ga znatno promijeniti.
- Opisuje raspršenost, a ne njezine uzroke ni primjerenost. Nije mjera pravednosti, diskriminacije ni pravne usklađenosti.
- Male skupine daju nestabilne rezultate; analiza označava skupine s manje od deset osoba.
- Promjene sastava, nepuno radno vrijeme, rad tijekom dijela godine i različite sastavnice plaće utječu na usporedivost.
- Tolerancija je konvencija, a ne statistički test. Simulacije su hipotetske.

## Izvanmrežno korištenje i hostirana verzija {#offline}

Hostirana web-stranica i izvanmrežna datoteka sadrže istu aplikaciju. Izvanmrežna datoteka `RPBD_INSIGHT.html` radi bez internetske veze i bez instalacije; otvorite je u ažurnom pregledniku. Provjereni preglednici i poznate praznine navedeni su u bilješkama o izdanju.

Ovaj korisnički priručnik dostupan je izvan mreže u aplikaciji. U odjeljku **Preuzimanja** na vrhu ove stranice možete ga spremiti kao PDF na svih sedam jezika; hostirana verzija ondje nudi i cijeli izvanmrežni paket sa SHA-256 kontrolnim zbrojevima. U izvanmrežnom paketu PDF datoteke nalaze se u mapi `guide/`. **Ispis ili spremanje kao PDF** izrađuje PDF na trenutačnom jeziku.

## Česti problemi {#errors}

| Situacija | Što učiniti? |
|---|---|
| RPBD se ne prikazuje. | Provjerite postoje li najmanje dvije valjane vrijednosti i pozitivan medijan; kod ukupne plaće provjerite nepoznate dodatke. |
| RPBD_Q nedostaje. | Potrebno je najmanje deset valjanih opažanja, u dinamičkoj kohorti i s pojedinačnim podacima. |
| Promjena (Δ) nedostaje. | Provjerite neposredno prethodnu godinu i mogu li se obje godine izračunati; godine koje nedostaju nikad se ne zamjenjuju s 0. |
| Broj je nakon promjene jezika nevaljan. | Provjerite izvorni format; ispravite ga ili prihvatite ponuđenu ponovno protumačenu vrijednost. |
| Uvoz ili otvaranje projekta ne uspijeva. | Pročitajte kôd pogreške; provjerite veličinu datoteke, stupce i ID-ove; formule izvezite kao vrijednosti. |
| Vrijednost „nije objavljena”. | Filtar zaštite privatnosti štiti pojedince ili vrijednost nije dostupna; pogledajte napomene u komunikacijskom prikazu. |
| Objava je odbijena. | Pročitajte razlog, primjerice nepotvrđene nazive, promijenjenu osnovicu plaće ili nevaljane postavke. |
