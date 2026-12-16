# -*- coding: utf-8 -*-
"""
AP04.1 – neue Oberflächentexte (F-15 Migrationsvermerk, F-17 Hinweis zum Freigabeprotokoll beim Schließen oder Ersetzen, F-19 Wertebereich, F-20 Bestätigung).
Je Schlüssel (de, en, hr, es, nl, fr, it). Muttersprachliche Prüfung von HR, ES, NL, FR und IT bleibt offen (AP05).
"""
AP04_1 = {
"release.labels.changed": (
    "Die Bezeichnungen haben sich seit der Bestätigung geändert oder es sind Gruppen hinzugekommen. Bitte erneut prüfen und bestätigen.",
    "The labels have changed since they were confirmed, or groups have been added. Check and confirm them again.",
    "Nazivi su se promijenili nakon potvrde ili su dodane skupine. Ponovno ih provjerite i potvrdite.",
    "Las denominaciones han cambiado desde la confirmación o se han añadido grupos. Revíselas y confírmelas de nuevo.",
    "De namen zijn sinds de bevestiging gewijzigd of er zijn groepen bijgekomen. Controleer en bevestig ze opnieuw.",
    "Les libellés ont changé depuis la confirmation ou des groupes ont été ajoutés. Vérifiez-les et confirmez-les à nouveau.",
    "Le denominazioni sono cambiate dopo la conferma oppure sono stati aggiunti gruppi. Verificarle e confermarle di nuovo."),
"release.migrated.title": (
    "Keine Freigabehistorie übernommen", "No release history carried over", "Povijest objava nije preuzeta",
    "No se ha trasladado ningún historial de publicaciones", "Geen vrijgavegeschiedenis overgenomen",
    "Aucun historique de publication repris", "Nessuna cronologia delle pubblicazioni ripresa"),
"release.migrated.text": (
    "Dieses Projekt stammt aus einer Projektdatei der Formatversion {version}. Diese Version kannte kein Freigabeprotokoll. Ob und was zuvor weitergegeben wurde, ist hier nicht erfasst und wird bei neuen Freigaben nicht berücksichtigt.",
    "This project comes from a project file of format version {version}. That version had no release log. Whether anything was shared before, and what, is not recorded here and is not taken into account in new releases.",
    "Ovaj projekt potječe iz projektne datoteke verzije formata {version}. Ta verzija nije imala zapisnik objava. Je li i što je prije podijeljeno, ovdje nije zabilježeno i ne uzima se u obzir pri novim objavama.",
    "Este proyecto procede de un archivo de proyecto con la versión de formato {version}. Esa versión no tenía registro de publicaciones. Si antes se compartió algo, y qué, no consta aquí y no se tiene en cuenta en las nuevas publicaciones.",
    "Dit project komt uit een projectbestand met formaatversie {version}. Die versie had geen vrijgavelogboek. Of en wat eerder is gedeeld, is hier niet vastgelegd en wordt bij nieuwe vrijgaven niet meegenomen.",
    "Ce projet provient d’un fichier de projet au format version {version}. Cette version ne disposait pas de journal des publications. Ce qui a éventuellement été partagé auparavant n’est pas enregistré ici et n’est pas pris en compte lors des nouvelles publications.",
    "Questo progetto proviene da un file di progetto con versione di formato {version}. Quella versione non aveva un registro delle pubblicazioni. Se e che cosa sia stato condiviso in precedenza non è registrato qui e non viene considerato nelle nuove pubblicazioni."),
"project.releaseLogNote": (
    "Das aktuelle Projekt enthält Freigaben (Anzahl: {n}). Ein anderes oder neues Projekt beginnt mit seinem eigenen Freigabeprotokoll. Das Protokoll des aktuellen Projekts gilt nur für dieses Projekt und bleibt nur in seiner gespeicherten Projektdatei erhalten. Um Daten des bestehenden Projekts zu ersetzen, im Bereich Daten importieren.",
    "The current project contains releases (count: {n}). Another or a new project starts with its own release log. The current project’s log applies only to that project and is kept only in its saved project file. To replace data in the existing project, import it under Data instead.",
    "Trenutačni projekt sadrži objave (broj: {n}). Drugi ili novi projekt počinje s vlastitim zapisnikom objava. Zapisnik trenutačnog projekta vrijedi samo za taj projekt i čuva se samo u njegovoj spremljenoj projektnoj datoteci. Za zamjenu podataka u postojećem projektu uvezite ih u odjeljku Podaci.",
    "El proyecto actual contiene publicaciones (número: {n}). Otro proyecto o uno nuevo empieza con su propio registro de publicaciones. El registro del proyecto actual solo se aplica a ese proyecto y solo se conserva en su archivo de proyecto guardado. Para sustituir datos del proyecto existente, impórtelos en Datos.",
    "Het huidige project bevat vrijgaven (aantal: {n}). Een ander of nieuw project begint met een eigen vrijgavelogboek. Het logboek van het huidige project geldt alleen voor dat project en blijft alleen in het opgeslagen projectbestand bewaard. Om gegevens van het bestaande project te vervangen, importeert u ze onder Gegevens.",
    "Le projet actuel contient des publications (nombre : {n}). Un autre projet ou un nouveau projet commence avec son propre journal des publications. Le journal du projet actuel ne s’applique qu’à ce projet et n’est conservé que dans son fichier de projet enregistré. Pour remplacer les données du projet existant, importez-les dans Données.",
    "Il progetto attuale contiene pubblicazioni (numero: {n}). Un altro progetto o un nuovo progetto inizia con il proprio registro delle pubblicazioni. Il registro del progetto attuale vale solo per quel progetto ed è conservato solo nel suo file di progetto salvato. Per sostituire i dati del progetto esistente, importarli in Dati."),
"release.reason.VALUE_RANGE": (
    "Wert zu groß für eine exakte Darstellung", "value too large to be shown exactly", "vrijednost je prevelika za točan prikaz",
    "valor demasiado grande para mostrarse con exactitud", "waarde te groot om exact weer te geven",
    "valeur trop grande pour être affichée exactement", "valore troppo grande per essere mostrato esattamente"),
"release.reason.CROSS_GROUP": (
    "nahezu gleiche Personen in einer anderen Gruppe", "almost the same people in another group", "gotovo iste osobe u drugoj skupini",
    "casi las mismas personas en otro grupo", "bijna dezelfde personen in een andere groep",
    "presque les mêmes personnes dans un autre groupe", "quasi le stesse persone in un altro gruppo"),
"release.reason.HISTORY_UNVERIFIABLE": (
    "frühere Freigabe dieses Jahres nicht mehr überprüfbar", "earlier release for this year can no longer be verified",
    "raniju objavu za ovu godinu više nije moguće provjeriti", "la publicación anterior de este año ya no se puede verificar",
    "eerdere vrijgave voor dit jaar niet meer controleerbaar", "la publication antérieure de cette année n’est plus vérifiable",
    "la pubblicazione precedente di quest’anno non è più verificabile"),
"release.warning.HISTORY_UNVERIFIABLE": (
    "Früher veröffentlichte Werte der Jahre {years} lassen sich mit den aktuellen Daten nicht mehr überprüfen (Gruppe entfernt oder Daten geändert). Personen könnten zwischen Gruppen verschoben worden sein. Für diese Jahre werden in keiner Gruppe neue Werte freigegeben.",
    "Values released earlier for {years} can no longer be verified against the current data (group removed or data changed). People may have been moved between groups. No new values are released for these years in any group.",
    "Ranije objavljene vrijednosti za godine {years} više se ne mogu provjeriti s trenutačnim podacima (skupina uklonjena ili podaci promijenjeni). Osobe su možda premještene između skupina. Za te se godine ni u jednoj skupini ne objavljuju nove vrijednosti.",
    "Los valores publicados antes para {years} ya no se pueden verificar con los datos actuales (grupo eliminado o datos modificados). Es posible que se hayan trasladado personas entre grupos. Para estos años no se publican valores nuevos en ningún grupo.",
    "Eerder vrijgegeven waarden voor {years} zijn met de huidige gegevens niet meer te controleren (groep verwijderd of gegevens gewijzigd). Mogelijk zijn personen tussen groepen verplaatst. Voor deze jaren worden in geen enkele groep nieuwe waarden vrijgegeven.",
    "Les valeurs publiées auparavant pour {years} ne sont plus vérifiables avec les données actuelles (groupe supprimé ou données modifiées). Des personnes ont pu être déplacées entre groupes. Pour ces années, aucune nouvelle valeur n’est publiée, quel que soit le groupe.",
    "I valori pubblicati in precedenza per {years} non sono più verificabili con i dati attuali (gruppo rimosso o dati modificati). Alcune persone potrebbero essere state spostate tra gruppi. Per questi anni non vengono pubblicati nuovi valori in nessun gruppo."),
}
