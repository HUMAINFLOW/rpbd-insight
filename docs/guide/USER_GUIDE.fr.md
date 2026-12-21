# RPBD INSIGHT – Guide d’utilisation

_RPBD INSIGHT 1.0 · HUMAINFLOW Research Lab · Tous les exemples utilisent des données synthétiques._

## À quoi sert l’outil {#purpose}

Les salaires peuvent augmenter dans l’ensemble sans que les écarts entre eux évoluent de la même manière. RPBD INSIGHT vous aide à examiner les structures de rémunération au sein de groupes de postes comparables, à suivre leur évolution sur plusieurs années et à calculer des ajustements salariaux hypothétiques avant toute décision.

L’outil compare l’écart entre le salaire le plus bas et le salaire le plus élevé d’un groupe avec le niveau de rémunération typique de ce groupe, la médiane. Ce rapport est la **Relative Pay Band Development (RPBD)** selon Logara (2026).

RPBD INSIGHT s’adresse aux professionnels RH, aux spécialistes de la rémunération, aux managers et aux chercheurs. Son utilisation est gratuite et se déroule entièrement dans votre navigateur. RPBD INSIGHT est un logiciel open source : le code source est publié sous licence MIT et ce guide sous CC BY 4.0 (page **Licences**).

> Les résultats sont des points de départ pour un examen professionnel. Ils n’évaluent ni l’équité salariale, ni la discrimination, ni la conformité juridique, et ne recommandent aucun salaire individuel.

## Démarrer en cinq minutes {#start}

1. **Ouvrez l’outil.** Ouvrez le site web ou le fichier hors ligne `RPBD_INSIGHT.html`. À la première utilisation, l’interface est en anglais ; choisissez une autre langue dans l’en-tête. Le navigateur ne mémorise que ce choix.
2. **Chargez les données de démonstration.** Sur la page d’accueil, choisissez **Charger les données de démonstration**. La démo contient quatre groupes de comparaison synthétiques de 2022 à 2026 avec des entrées et des sorties, une valeur aberrante, une lacune dans les données et une rupture structurelle.
3. **Vue d’ensemble.** Chaque groupe de comparaison apparaît comme une pile de couches, une par année. Plus une couche est large, plus la dispersion relative est grande.
4. **Analyse.** Sélectionnez des groupes et une période. Comparez la RPBD, la médiane et l’étendue, et lisez l’interprétation sous les graphiques.
5. **Simulation.** Créez un scénario, par exemple le même montant pour tous, et comparez-le à l’année réelle. Les données réelles restent inchangées.
6. **Rapports.** Créez une publication et consultez la vue de communication protégée, qui n’affiche que des résultats filtrés et arrondis.

Les points d’interrogation à côté des indicateurs et des fonctions ouvrent le **RPBD GUIDE** avec de courtes explications. La page **Méthode** contient la formule, les extensions, les limites et le glossaire.

## Comprendre la RPBD par un exemple {#example}

Un groupe de comparaison compte trois personnes. L’année suivante, chacune gagne 10 000 € de plus. L’étendue absolue reste la même, mais son rapport à la médiane diminue.

| Indicateur | 2025 | 2026 |
|---|---|---|
| Minimum | 40 000 € | 50 000 € |
| Médiane | 50 000 € | 60 000 € |
| Maximum | 60 000 € | 70 000 € |
| Étendue (max − min) | 20 000 € | 20 000 € |
| RPBD | 40,0 % | 33,3 % |

RPBD = (maximum − minimum) / médiane. En 2025, l’étendue de 20 000 € représente exactement 40 % de la médiane ; en 2026, la même étendue ne représente plus que 33,3 % d’une médiane plus élevée. La RPBD baisse d’environ 6,7 points de pourcentage (pt), alors qu’aucun écart absolu ne s’est réduit.

La différence entre deux valeurs de RPBD s’exprime en points de pourcentage : passer de 40,0 % à 33,3 % représente environ −6,7 pt, et non −6,7 % en relatif.

| Classement | Ce qu’il décrit |
|---|---|
| Convergence | La RPBD baisse de plus que la tolérance. |
| Stable | La variation reste dans la tolérance (par défaut ±1 pt). |
| Divergence | La RPBD augmente de plus que la tolérance. |

> Une RPBD plus faible signifie une dispersion plus étroite par rapport à la médiane. Elle ne signifie pas que la rémunération est devenue plus équitable, et « stable » ne signifie pas que les salaires sont restés identiques.

## Préparer les données {#data}

Définissez d’abord un groupe de comparaison justifiable, par exemple des personnes aux tâches et niveaux de responsabilité comparables. Un service de l’organisation n’est pas automatiquement un groupe de comparaison approprié. Documentez vos critères, surtout si les fonctions ou les définitions de groupe évoluent dans le temps.

| Colonne (EN / DE) | Contenu |
|---|---|
| Group / Gruppe | Groupe de comparaison, par exemple A ou Développement logiciel. |
| Employee ID / Mitarbeiter-ID | Pseudonyme stable, par exemple P001. Pas de noms. |
| Year / Jahr | Année civile de 2000 à 2100. |
| Base pay / Grundgehalt | Montant annuel comparable à temps plein en euros, supérieur à 0. |
| Allowances / Zulagen | Montant annuel en euros ; 0 signifie aucune ; vide signifie inconnu. |
| Group ID / Gruppen-ID (facultatif) | Clé de groupe stable, indépendante du nom du groupe. |

Exemple au format long (une ligne par personne, groupe et année, valeurs synthétiques) :

| Group | Employee ID | Year | Base pay | Allowances |
|---|---|---|---|---|
| A | P001 | 2025 | 40000 | 0 |
| A | P002 | 2025 | 50000 | 0 |
| A | P001 | 2026 | 50000 | 0 |
| A | P002 | 2026 | 60000 | 0 |

- Utilisez exactement une ligne par personne, groupe et année. Les en-têtes de colonne en anglais et en allemand sont reconnus.
- Choisissez le mode d’identifiant correspondant à vos pseudonymes : **unique pour tous les groupes** (recommandé ; les chevauchements entre groupes sont alors détectables) ou **unique par groupe**.
- Dans Excel, mettez les cellules d’identifiant au format texte, en particulier en cas de zéros en tête.
- Utilisez la même devise, la même base annuelle et des équivalents temps plein comparables. L’outil ne convertit ni le temps partiel, ni les années incomplètes, ni les devises.
- Ne saisissez que les données nécessaires. Des modèles de saisie synthétiques (XLSX, CSV et données agrégées) font partie du paquet hors ligne (dossier `templates/`), que vous pouvez télécharger en haut de cette page.

## Import, saisie manuelle et données agrégées {#import}

### Importer un fichier

1. Choisissez **Données → Importer** (ou **Importer des données** sur la page d’accueil). Les fichiers CSV et XLSX sont pris en charge ; si un classeur contient plusieurs feuilles, sélectionnez la feuille pertinente.
2. Vérifiez et confirmez le format des nombres du fichier (par exemple 1 234,56 ou 1,234.56) et le mode d’identifiant. Le format des nombres du fichier est indépendant de la langue de l’interface.
3. Lisez toutes les erreurs et tous les avertissements de l’aperçu. Les erreurs doivent être corrigées. Les avertissements invitent à vérifier ; ils ne confirment pas que les données sont correctes.
4. Décidez si les données existantes sont remplacées ou fusionnées, vérifiez l’effet et confirmez.

Les fichiers sont limités à 10 Mio et 50 000 lignes de données. Le fichier source n’est jamais modifié. Les formules, les observations en double, les montants non valides et certaines structures de fichier problématiques sont refusés ; exportez d’abord les résultats des formules sous forme de valeurs. La lecture a été testée avec des fichiers synthétiques écrits par RPBD INSIGHT et par LibreOffice ; les fichiers d’autres tableurs n’ont pas été vérifiés.

### Saisir et modifier manuellement

Sous **Données → Saisir et modifier**, vous ajoutez ou modifiez des observations. Les modifications sont d’abord tenues comme brouillon : vous pouvez annuler des étapes, abandonner le brouillon ou appliquer explicitement toutes les modifications.

Sous **Données → Groupes de comparaison**, vous gérez les libellés et descriptions des groupes et marquez les années de rupture structurelle. Une rupture structurelle est une modification de la définition du groupe qui limite les comparaisons au-delà de cette année.

### Données agrégées uniquement

Si vous ne disposez que de synthèses, choisissez **Saisir des données agrégées** sur la page d’accueil. Pour chaque groupe, année et base de rémunération, saisissez le nombre de personnes, le minimum, la médiane et le maximum. L’outil en déduit la RPBD et les variations par rapport à l’année précédente. Les cohortes fixes, l’indicateur par quantiles et la simulation ne sont pas disponibles pour les données agrégées, car la composition des groupes est inconnue.

## Fichiers de projet {#project}

Sous **Données → Fichier de projet**, vous enregistrez l’état confirmé du projet dans un fichier `.json` : données, libellés de groupe, paramètres, scénarios enregistrés et journal des publications. Confirmez d’abord l’avertissement de confidentialité. Le fichier contient des données de rémunération individuelles et n’est pas chiffré ; conservez-le uniquement dans un emplacement autorisé.

**Choisir un fichier de projet** ouvre un projet enregistré. Le fichier est entièrement vérifié avant de remplacer l’état de travail actuel. Les fichiers de projet de versions antérieures sont convertis ; l’outil signale si un fichier ne contenait pas de journal des publications.

**Paramètres → Tout supprimer** efface de la mémoire les données, brouillons, scénarios, résultats et paramètres. Les fichiers déjà téléchargés ou partagés ne sont pas concernés.

## Base de rémunération, cohorte et tolérance {#settings}

Les paramètres d’analyse s’appliquent à toutes les vues et sont enregistrés avec le fichier de projet.

| Paramètre | Signification |
|---|---|
| Salaire de base (BASE) | Le salaire de base uniquement. Les primes inconnues n’ont pas d’effet. |
| Rémunération totale (TOTAL) | Salaire de base plus primes connues. Par défaut, des primes inconnues bloquent la valeur ; à défaut, les lignes avec primes inconnues peuvent être exclues, ce qui est signalé. |
| Cohorte dynamique | Chaque année, toutes les personnes observées avec des valeurs valides cette année-là. |
| Cohorte fixe | Uniquement les personnes ayant des valeurs valides chaque année de la période. |
| Tolérance ε | Seuil de classement, par défaut ±1 pt ; 0 correspond à l’article. Ce n’est pas un test de significativité. |

## La RPBD et l’indicateur expérimental par quantiles {#indicators}

La RPBD est calculée exactement sous forme de fraction à partir des valeurs en centimes et n’est arrondie que pour l’affichage (une décimale). Il faut au moins deux valeurs valides et une médiane positive.

**RPBD_Q (expérimental)** remplace le minimum et le maximum par les 10e et 90e centiles : RPBD_Q = (P90 − P10) / médiane, avec interpolation linéaire (Hyndman et Fan, type 7). Il est disponible à partir de dix observations valides dans la cohorte dynamique et toujours signalé comme expérimental. RPBD_Q n’est jamais supérieur à la RPBD. Il sert de contrôle : si les deux évoluent différemment, les extrémités de la distribution peuvent jouer un rôle. Il ne remplace pas la RPBD ; l’interprétation repose toujours sur la RPBD d’origine.

## Étendue absolue et relative {#range}

L’**étendue absolue** est le maximum moins le minimum en euros. L’**étendue relative** est la RPBD : la même étendue rapportée à la médiane. Les deux répondent à des questions différentes ; c’est pourquoi la vue analyste confidentielle affiche les deux.

La **bande normalisée** montre le minimum et le maximum en pourcentage de la médiane (médiane = 100 %). Elle s’affiche par défaut lorsqu’elle est disponible et peut être désactivée.

L’effet d’une augmentation dépend de sa forme :

| Situation de départ | Scénario | RPBD |
|---|---|---|
| 50 000 € et 70 000 € | Réel | 33,3 % |
| 50 000 € et 70 000 € | +10 % : 55 000 € / 77 000 € | 33,3 % |
| 50 000 € et 70 000 € | +5 000 € : 55 000 € / 75 000 € | 30,8 % |

Une augmentation en pourcentage de l’ensemble de la rémunération considérée laisse la RPBD pratiquement inchangée (hormis l’arrondi au centime). Un montant fixe relève la médiane tandis que l’étendue reste identique ; la RPBD baisse.

## Cohorte dynamique et cohorte fixe {#cohorts}

La **cohorte dynamique** décrit le groupe tel qu’il était réellement chaque année, entrées et sorties comprises. Les évolutions peuvent donc aussi provenir d’une composition différente.

La **cohorte fixe** ne suit que les personnes présentes avec des valeurs valides chaque année de la période choisie. Elle montre comment la rémunération des mêmes personnes a évolué. Attention à la couverture : s’il ne reste que quelques personnes, le résultat dit peu de chose sur l’ensemble du groupe. La cohorte fixe nécessite au moins deux années et n’est pas disponible pour les données agrégées.

## Lire les graphiques {#charts}

- **Vue d’ensemble (couches) :** une couche par année ; la largeur est la RPBD. Les années manquantes restent visibles sous forme de lacunes.
- **RPBD par année :** l’évolution dans le temps ; les lacunes ne sont pas comblées.
- **Variation par rapport à l’année précédente :** la différence avec l’année civile immédiatement précédente ; jamais par-dessus une lacune.
- **Δ d’intervalle :** pour une période de plusieurs années, la variation entre la première et la dernière année. La variation par an est cette différence divisée par le nombre d’années. Une variation cumulée nulle peut masquer des mouvements en sens contraire.
- **Bande normalisée :** minimum et maximum rapportés à la médiane (= 100 %).
- **Cohorte dynamique et fixe :** les deux cohortes côte à côte, chacune avec le nombre de personnes.
- **Tableau des résultats** et **résumé en mots :** toutes les valeurs des graphiques sous forme de texte, pour vérification et pour les lecteurs d’écran.

## Simulation {#simulation}

La simulation montre comment des ajustements salariaux ou des embauches hypothétiques pourraient affecter un groupe de comparaison. Il s’agit d’un calcul de modèle, ni d’une prévision ni d’une décision salariale.

1. Ouvrez **Simulation** et choisissez **Nouveau scénario**. Donnez-lui un nom clair et sélectionnez une année réelle et les groupes de comparaison.
2. Choisissez une augmentation du salaire de base en pourcentage (0,01 à 100) ou en montant par personne et par an, identique pour tous les groupes ou différente par groupe. Les baisses de salaire ne sont pas prévues.
3. Ajoutez si nécessaire des embauches hypothétiques avec groupe, salaire de base et primes. Elles sont ajoutées après l’ajustement et ne sont pas elles-mêmes ajustées.
4. Les primes des personnes existantes restent inchangées ; les primes vides restent inconnues.
5. Comparez l’année réelle et le scénario : médiane, étendue, RPBD, variation en points de pourcentage, indicateur par quantiles lorsqu’il est disponible et montant modèle normalisé en ETP.
6. Enregistrez ou abandonnez explicitement le scénario. Pour le conserver après la fermeture du navigateur, enregistrez aussi le fichier de projet.

Le montant modèle normalisé en ETP est la somme de montants annuels comparables à temps plein. Ce n’est ni un coût de personnel réel ni un budget. Si les données réelles changent, un scénario enregistré est signalé comme fondé sur une base obsolète ; il n’est recalculé qu’après un nouveau rattachement explicite.

## Interprétation et RPBD GUIDE {#interpretation}

Sous l’analyse et la simulation, une interprétation fondée sur des règles explique le résultat en langage clair. Elle distingue quatre types d’énoncés : **observation**, **lien arithmétique**, **explication possible** et **limite**. Dépliez une entrée pour voir les valeurs sur lesquelles elle repose.

Les explications possibles sont des hypothèses à vérifier avec la connaissance de l’organisation, et non des causes démontrées. Vérifiez la qualité des données, l’affectation aux groupes et les ruptures structurelles. Aucune IA n’intervient : les textes suivent des règles fixes et versionnées, décrites dans la documentation de la méthode.

## Publications, vue de communication et rapports {#reports}

La vue analyste est confidentielle : elle affiche des valeurs non arrondies, des tailles de groupe et des montants, y compris pour les petits groupes. Tout ce qui est destiné à être partagé est créé à partir d’une **publication**.

### Créer une publication

Ouvrez **Rapports → Publication** et définissez :

- la période (10 ans au maximum) et les groupes ;
- la taille minimale k par groupe et par année (au moins 10 ; peut seulement être relevée) ;
- la tolérance en points de pourcentage entiers ;
- pour chaque groupe exactement une vue (cohorte dynamique ou fixe) ; elle est fixée lors de la première publication du groupe ;
- la confirmation que les libellés des groupes ne contiennent aucune information personnelle ou confidentielle ; à défaut, des codes neutres s’affichent ;
- pour les données agrégées, la confirmation que la comparabilité et les tailles de groupe ont été vérifiées.

Le filtre de confidentialité décide alors quelles valeurs peuvent être affichées, les arrondit (RPBD à 1 %, variations à 1 pt) et consigne la publication dans le journal des publications.

### Vue de communication

**Rapports → Vue de communication** n’affiche que les valeurs de la publication en cours, avec des notes sur l’arrondi et sur la signification de « non publié ». Les valeurs non publiées ne sont ni 0 ni « aucune variation ». La vue n’est pas une barrière d’accès : toute personne qui peut utiliser l’application peut aussi ouvrir la vue analyste. Seuls les fichiers générés doivent être partagés, jamais l’application ouverte.

### Rapports et exports

**Rapports → Rapports et exports** crée des fichiers localement à partir de l’aperçu, sans données cachées, métadonnées ni formules :

- fichier HTML, tableaux en CSV, tableaux en XLSX, graphiques en PNG et **Imprimer ou enregistrer en PDF** ;
- **Rapport protégé** (issu de la publication) : destiné à être partagé ;
- **Rapport analyste (confidentiel)** : valeurs non arrondies, tailles de groupe et montants ; réservé aux personnes autorisées ;
- **Export des données brutes (confidentiel)** : toutes les données individuelles ; uniquement après une confirmation distincte.

Chaque fichier indique s’il est protégé ou confidentiel. La personne responsable décide du partage ; les fichiers déjà partagés ne peuvent pas être récupérés.

## Mécanismes de confidentialité et journal des publications {#privacy}

- **Traitement local :** tous les calculs sont effectués dans votre navigateur. L’application ne transmet aucune donnée, n’utilise aucune télémétrie et ne charge aucune ressource externe. Le navigateur ne mémorise que votre choix de langue.
- **Filtre de confidentialité :** dans les sorties protégées, il supprime les groupes et années sous la taille minimale, les valeurs à partir desquelles d’autres valeurs pourraient être déduites, les petites variations de composition, les comparaisons par-dessus des ruptures structurelles et – avec des identifiants uniques pour tous les groupes – les valeurs qui révéleraient des personnes au moyen de groupes presque identiques.
- **Journal des publications :** chaque publication est consignée dans le projet et enregistrée avec le fichier de projet. Les nouvelles publications sont vérifiées avec toutes les publications antérieures du projet, afin que des combinaisons ne révèlent pas de valeurs protégées. Si un groupe a été compromis par des publications antérieures, aucune autre valeur n’est publiée pour lui.
- **Limites :** le journal ne connaît que les publications de ce projet. Les publications issues d’autres fichiers de projet, des informations externes et des rapports déjà partagés peuvent encore permettre des déductions. La protection est une règle du produit, pas une garantie d’anonymat.

## AI Advisor : créer un prompt {#advisor}

L’**AI Advisor** crée un prompt textuel pour un assistant d’IA externe de votre choix. Il n’y a aucune connexion à un service d’IA ni clé d’API.

1. **Sélectionner les résultats :** seules les valeurs de la publication en cours sont utilisées ; les groupes apparaissent sous forme de codes neutres. Sans publication, seul un prompt général sur la méthode, sans données du projet, est possible.
2. **Vérifier le prompt :** le texte complet s’affiche avec sa longueur et sa version. Rien n’a été envoyé.
3. **Transmettre sous sa propre responsabilité :** le prompt ne quitte l’application que si vous le copiez. Un service d’IA le traite selon ses propres conditions. Vérifiez au préalable si le partage est autorisé. Les réponses de l’IA ne sont pas vérifiées et ne sont pas des résultats de RPBD INSIGHT.

## Limites de la méthode {#limits}

- La RPBD ne dépend que de trois valeurs par groupe et par année : minimum, médiane et maximum. Des salaires inhabituels isolés aux extrémités peuvent la modifier fortement.
- Elle décrit la dispersion, ni ses causes ni son caractère approprié. Ce n’est pas une mesure de l’équité, de la discrimination ou de la conformité juridique.
- Les petits groupes donnent des résultats instables ; l’analyse signale les groupes de moins de dix personnes.
- Les changements de composition, le temps partiel, les années incomplètes et des composantes de rémunération différentes affectent la comparabilité.
- La tolérance est une convention, pas un test statistique. Les simulations sont hypothétiques.

## Utilisation hors ligne et version hébergée {#offline}

Le site web hébergé et le fichier hors ligne contiennent la même application. Le fichier hors ligne `RPBD_INSIGHT.html` fonctionne sans connexion internet et sans installation ; ouvrez-le dans un navigateur récent. Les navigateurs testés et les lacunes connues figurent dans les notes de version.

Ce guide d’utilisation est disponible hors ligne dans l’application. Sous **Téléchargements**, en haut de cette page, vous pouvez l’enregistrer en PDF dans les sept langues ; la version hébergée y propose aussi le paquet hors ligne complet avec sommes de contrôle SHA-256. Dans le paquet hors ligne, les PDF se trouvent dans le dossier `guide/`. **Imprimer ou enregistrer en PDF** crée un PDF dans la langue actuelle.

## Problèmes fréquents {#errors}

| Situation | Que faire ? |
|---|---|
| Aucune RPBD n’est affichée. | Vérifiez qu’il y a au moins deux valeurs valides et une médiane positive ; pour la rémunération totale, vérifiez les primes inconnues. |
| RPBD_Q est absent. | Il faut au moins dix observations valides, dans la cohorte dynamique et avec des données individuelles. |
| Une variation (Δ) manque. | Vérifiez l’année immédiatement précédente et si les deux années sont calculables ; les années manquantes ne sont jamais remplacées par 0. |
| Un nombre devient non valide après un changement de langue. | Vérifiez le format d’origine ; corrigez-le ou acceptez la valeur réinterprétée proposée. |
| L’import ou l’ouverture d’un projet échoue. | Lisez le code d’erreur ; vérifiez la taille du fichier, les colonnes et les identifiants ; exportez les formules sous forme de valeurs. |
| Une valeur est « non publiée ». | Le filtre de confidentialité protège des personnes ou la valeur n’est pas disponible ; voir les notes de la vue de communication. |
| Une publication est refusée. | Lisez le motif, par exemple des libellés non confirmés, une base de rémunération modifiée ou des paramètres non valides. |
