# Suivi de l’expérimentation

> **Archive du projet.** Ce document conserve les observations et les commandes de l’époque. Pour l’état actuel, consulter le [README](../../README.md), les [tâches en cours](../TODO.md) et la [procédure de publication sur main](../../PUBLICATION.md).

## Faisabilité — 12 décembre 2026

Les transcriptions HTML des quatre pilotes sont disponibles. A 38, A 100 et B 1 ont une page dans l’édition mdBook d’Occidental-lang.com. A 158 est accessible sous sa notice individuelle PBworks. Le portail Occidental-lang.com annonce une orthographe actualisée et PBworks affiche une mention d’usage non commercial.

Les deux catalogues ANNO ont renvoyé un écran de vérification Turnstile aux clients HTTPS. Le navigateur a affiché le même écran pour le volume B 1935. Internet Archive fournit les PDF d’A 38 (24 vues) et d’A 100 (16 vues). Les empreintes SHA-1 concordent avec les notices. Le blog de fac-similés a une notice pour A 158, avec seize images publiques incorporées dont l’identité et le chargement restent à vérifier. La source de remplacement de B 1 reste à trouver.

Git, Node 22, PHP 8.4.25 avec les extensions Cecil, Python avec lxml et Pillow, Poppler et Chromium ont été localisés. Cecil 9.38.0 a été téléchargé et la somme SHA-256 officielle vérifiée. Le thème KBooks a été examiné dans le dépôt local en lecture seule au commit `edab71f`, après une réponse 404 du dépôt distant. Le sommaire natif, la navigation précédente/suivante et la typographie du lecteur sont adaptés au projet.

L’ÖNB précise les conditions d’usage des fichiers web et la nécessité de vérifier les droits de tiers. Les notices Internet Archive examinées n’indiquent pas de licence. La validation publique des droits reste ouverte.

## Restauration et vérification — 12 décembre 2026

L’API IIIF publique de l’ÖNB a fourni les vues qui manquaient après le premier contrôle. Les dix vues de B 1 incluent le bulletin de Prague. La vue suivante commence au nº 2. Le volume de 1950 situe A 158 entre les pages imprimées 113 et 126.

| Numéro | Texte | Pages examinées | Éléments graphiques intégrés | Limites éditoriales |
|---|---|---:|---:|---|
| A 38 | HTML importé, parallèle Occidental et Esperanto, deux notes liées | 16 + 8 | 3 | Les huit pages du supplément nº 7 sont en fac-similé. Leur transcription reste à trouver. |
| A 100 | HTML importé, trois écarts confirmés et corrigés | 16 | 11 | Les différences d’orthographe entre transcription et impression restent à relever mot à mot. |
| B 1 | HTML importé, tableau des souscripteurs restructuré, annexe de Prague incluse | 10 | 8 | Plusieurs propositions d’insignes sont conservées dans des groupes tels qu’imprimés. |
| A 158 | HTML PBworks importé, repères aux débuts des pages imprimées | 14 | 2 | La grille des solutions du nº 157 a été rétablie avec son image originale. |

Les 64 vues ont été examinées pour contrôler l’identité du numéro, les limites des cahiers, la mise en page et les éléments graphiques. Les points d’insertion ont été comparés aux scans. Les repères des textes qui démarrent en milieu de paragraphe indiquent le bloc le plus proche. Se reporter au catalogue pour les changements confirmés et les empreintes des transcriptions.

La vérification reproductible compare le texte HTML de Cecil au texte éditorial préparé et contrôle l’ordre des articles, les sommaires, les médias, les ancres, les liens internes et l’index Pagefind. La collation avec les originaux a porté sur la structure, les illustrations et les écarts décrits dans le catalogue. Une collation intégrale des variantes orthographiques n’a pas été réalisée.

La compilation produit 14 fichiers HTML et Pagefind indexe quatre éditions. Le contrôle automatique valide 515 liens et références locales. Les vérifications navigateur couvrent trois tailles émulées dans Chromium, le filtrage, le tri, les sommaires, la navigation, les fac-similés, les résultats de recherche et la page d’erreur. Les captures des ouvertures d’édition sont disponibles pour ordinateur et téléphone.

Le travail reste local. La clarification des droits de réutilisation et la validation de la présentation précèdent l’ouverture publique.

## Ajustements de lecture

- Les coupes autour du lapin, des insignes du bulletin B 1 et de la grille d’A 158 ont été reprises sur les scans. Les masques des écussons gardent le cadrage d’origine et retirent les lettres voisines du WebP. Les vignettes de l’accueil affichent les illustrations en entier.
- Pagefind repère les numéros pertinents. Chaque extrait conduit à son occurrence dans le texte sélectionnable, la surligne et la place dans la fenêtre de lecture. Le sommaire sert à naviguer entre les articles.
- Le menu de lecture ajoute une vue paginée et un cabinet nocturne. Les coordonnées des illustrations sont tirées des scans. Le texte est recomposé autour des illustrations et les débuts de page approximatifs restent signalés dans le catalogue. Le thème paginé couvre les 56 pages des éditions transcrites. Le supplément d’A 38 est accessible par le fac-similé.
- Les trois profils Chromium ont parcouru les 56 pages et vérifié la position des images ainsi que l’absence de chevauchement avec le texte. Les essais ont également vérifié le surlignage au point d’arrivée, les changements de thème, le retour aux fac-similés et la recherche sans résultat.

## Extension du catalogue

| Numéro ajouté | Pages en lecture numérique | Vues du fac-similé | Recadrages |
|---|---:|---:|---:|
| A 39 | 16 | 24 | 2 |
| A 101 | 16 | 16 | 11 |
| B 2 | 14 | 14 | 8 |
| B 3 | 8 | 8 | 1 |

Le dossier de restauration comprend 54 nouvelles pages transcrites et 62 vues. Les 28 dessins du A 101 sont regroupés comme sur les pages imprimées. Les annexes de Prague du B 2 et du B 3 sont intégrées à la lecture. Le supplément nº 8 du A 39 reste consultable en fac-similé, sa transcription n’ayant pas été retrouvée.

La compilation locale produit 22 fichiers HTML. Le contrôle automatique valide 737 liens et références locales et Pagefind indexe les huit numéros. Les illustrations réservent leur place avant chargement pour que l’occurrence surlignée reste visible. Les annotations conservent les repères approximatifs et les corrections confirmées sur les scans.

## Refonte du lecteur

La page 121 d’A 158 a servi à définir la règle typographique commune. Le lecteur distingue les titres, le corps du texte, les filets, les répliques et les signatures. Les empreintes des textes importés restent les mêmes. Le sommaire suit l’article en cours et la barre de lecture regroupe la pagination et l’accès au scan correspondant.

## Numéros A 40 à A 45

L’extension du 13 décembre 2026 ajoute les six numéros de mai 1927 à février 1928, soit 114 pages en lecture paginée et 158 vues de fac-similé. Elle rétablit les notes encodées dans les transcriptions et le parallèle espéranto–occidental d’A 42. Les suppléments nº 9 à nº 11 sont consultables dans les PDF. Le fac-similé d’A 41 ne contient pas le portrait signalé dans la transcription.

## Numéros A 46 à A 56

L’extension du 15 décembre 2026 ajoute dix fascicules de mars 1928 à janvier 1929, dont le double numéro A 51–52. Elle apporte 194 pages en lecture paginée et 200 vues de fac-similé. L’emblème d’Occidental a été recadré à la page 68 d’A 47. La couverture d’A 56 et les cinq autres vues sans transcription restent dans le fac-similé complet. Les deux feuillets d’*Opiniones* d’A 56 sont également disponibles en lecture paginée.

## Numéros A 84, A 87, A 97, A 106 et A 112

L’extension ajoute 80 pages en lecture paginée et 86 vues de fac-similé. Les fascicules de 1932 et 1933 proviennent des volumes annuels de l’ÖNB. La transcription d’A 84 reprend le numéro 5 imprimé sur son bandeau. Les pages de garde d’A 106 et A 112 et le catalogue final d’A 106 se consultent dans les PDF complets. Les poèmes conservent leurs vers et les tableaux comparatifs restent défilables sur téléphone.

## Numéros A 98–99, A 102–105 et A 107–110

L’extension complète la suite de fascicules A 97 à A 110. Elle ajoute 152 pages en lecture paginée et 170 vues de fac-similés. Le PDF d’A 110 conserve quatre pages sans transcription entre les pages imprimées 70 et 71. Les pages de garde des éditions de 1936 et les catalogues finaux d’A 107, A 109 et A 110 sont également consultables dans les PDF. L’annexe musicale annoncée dans A 99 ne figure pas dans l’exemplaire d’Internet Archive ni dans le volume annuel de l’ÖNB consulté.

## Numéros A 111 et A 113 à A 117

L’extension complète la suite de fascicules A 97 à A 117 et ajoute 95 pages en lecture paginée et 119 vues de fac-similés. Les pages de garde et les catalogues finaux sont consultables dans les PDF. La numérotation des couvertures d’A 113 et A 114 a été retenue dans le catalogue et les transcriptions. L’index annuel de 1936 est signalé dans les sources, à partir de sa numérisation distincte.

## Numéros B 4 à B 13

Les dix fascicules parus d’octobre 1935 à octobre 1937 ajoutent 152 vues en fac-similé et autant de pages en lecture paginée. Les bulletins de Prague et la revue pédagogique sont rattachés au B 4. Le dessin coté de l’insigne d’Occidental, les bons de l’Institute Occidental et les bandeaux des chroniques ont été recadrés sur les scans. Le tableau des dimensions du B 5 est lisible dans le fac-similé et dans son recadrage. Quand une page commence au milieu d’un mot ou d’une liste, le repère suit le mot entier ou le bloc de texte le plus proche.

## Numéros B 14 et B 15

Les fascicules de décembre 1937 et février 1938 ajoutent 31 pages en lecture paginée et 32 vues en fac-similé. L’index alphabétique de 1937, imprimé page 108, est accessible avec les scans du B 14. La partition en couverture du B 14, son poème imprimé en miroir et les prix des collections peuvent être lus dans leurs recadrages. L’ordre des suites à la page 102 suit le fac-similé. Le bandeau du B 15 donne le numéro 15 (1) et la page 4 permet de rétablir le prénom de Meredith Knox Gardner.

## Numéros B 16 à B 30

Les quinze fascicules d’avril 1938 à janvier 1942 ajoutent 203 pages en lecture paginée et 210 vues en fac-similé. Les huit pages de *Conversationes inter instructores* accompagnent le B 16. Six couvertures issues de recueils séparés et l’index de 1938 complètent les fac-similés. Les schémas de B 18 et B 24 sont recadrés sur les originaux. Les variantes de numérotation des B 20 et B 21 et les corrections des B 28 et B 29 sont consignées dans les annotations. Les repères des continuations et des listes suivent parfois le bloc le plus proche.

## Numéros B 31 à B 45

Les fascicules de février 1942 à avril 1943 ajoutent 180 pages en lecture paginée et 180 vues en fac-similé. Les schémas étymologiques du B 35, les tableaux statistiques suisses du B 34 et les exemples de calcul du B 43 conservent leur disposition dans les recadrages des scans. Certains débuts de page ont été calés sur le bloc de texte le plus proche.

## Numéros B 46 à B 65

Les fascicules de mai 1943 à décembre 1944 ajoutent 240 pages en lecture paginée et 240 vues en fac-similé. Les recadrages restituent les tableaux de définitions du B 46, la liste des membres de l’Académie intérimaire du B 54 et les tableaux linguistiques des B 59 et B 62. Certains débuts de page ont été calés sur le bloc de texte le plus proche.

## Numéros B 66 à B 99

Les 34 fascicules de janvier 1945 à novembre 1948 ajoutent 394 vues en fac-similé. Le lecteur reprend les folios des volumes imprimés, y compris les lacunes des volumes de 1946 et 1947 et le saut à la page 97 du B 99. Les encadrés de B 80, B 81, B 83 et B 93 ont été recadrés sur leurs scans. Les repères qui traversent des tableaux et des listes suivent parfois le bloc le plus proche.

Le plan de parution rétrospectif recense huit autres fascicules de février 1949 à novembre 1950. Les B 100 à B 107 ont une notice publique. Le recueil de transcriptions et les volumes numérisés vérifiés s’arrêtent au B 99. Les exemplaires imprimés des B 101, B 103, B 105 et B 107 sont signalés au catalogue de la Biblioteca Ramon Molera.

## Numéros A 57 à A 77

L’extension ajoute 20 fascicules de février 1929 à août 1931, dont le double numéro A 62–63. Elle apporte 395 pages en lecture paginée et 424 vues en fac-similé. Les couvertures de 1929, les deux portraits, la grille de la charade d’A 74 et les tableaux et annonces recadrés proviennent des scans. Les notes des tableaux et du texte conservent leurs appels. Certains débuts de page ont été calés sur le bloc de texte le plus proche.

Les documents qui suivent la page 44 d’A 57, ainsi que la grammaire de couverture et le catalogue final d’A 58, restent consultables dans les PDF. Le spécimen de *Die Auslese* annoncé dans A 73 manque au fac-similé consulté. Le bandeau imprimé confirme le numéro 3 de l’année 1931 pour le fascicule A 76.

## Numéros A 78 à A 96 et A 118 à A 120

L’extension complète la suite d’A 38 à A 120. Les 20 nouveaux fascicules ajoutent 319 pages en lecture paginée et 347 vues en fac-similé. Les vues des volumes autrichiens ont été recoupées avec les folios de la revue. Les illustrations de Ric Berger, les portraits, les cartes, les propositions d’insigne et les timbres reprennent leurs positions sur les scans en mode paginé.

Le document nº 134 en espéranto d’A 91 et les suppléments en anglais, allemand et espagnol d’A 92 à A 94 sont consultables en fac-similé. Ces quatre séries de quatre vues sont intercalées dans les volumes sans modifier la pagination imprimée. La pagination du cahier littéraire A 96 reprend la séquence déduite des fascicules adjacents. Les couvertures et catalogues d’A 118 à A 120 figurent dans les PDF complets.

## Numéros A 121 à A 140

Les 20 fascicules de 1938–1939 et 1946–1948 ajoutent 312 pages en lecture paginée, 387 vues en fac-similé et 74 éléments graphiques. Les pages originales du PDF commun d’A 127 et A 128 ont été réparties entre les deux fac-similés. Les couvertures du nº 127 proviennent du PDF de juillet 1939.

Le PDF d’A 123 passe du folio 79 aux annonces. Dans A 132, les folios 55–58 et 64 sont absents des sources consultées. Deux fragments des folios 61–62, retrouvés dans les annexes de l’ÖNB, figurent dans le fac-similé.

## Kosmoglott A 1 à A 37 et Cosmoglotta A 141 à A 157

L’extension complète le catalogue de la série A pour la période 1922–1950. Elle ajoute 46 fiches, dont huit fascicules doubles, 44 fac-similés (554 vues) et 286 pages en lecture paginée. Les 27 PDF de Kosmoglott comprennent la transcription partielle du premier fascicule et les six suppléments scientifiques et littéraires de 1926 en lecture numérique. Les fac-similés conservent les textes des autres langues et des fascicules principaux. Le plan de parution atteste A 13 et A 15, dont aucun scan ou texte n’a été retrouvé dans les fonds consultés.

Les dix-sept fascicules A 141 à A 157 suivent les transcriptions de PBworks et les volumes de l’ÖNB. Les catalogues et annonces écartés de la transcription restent accessibles dans les fac-similés. Le numéro spécial A 155 conserve ses folios 1 à 16 dans le volume de 1950. Les volumes consultés se terminent aux folios 127 pour A 142 et 126 pour A 150.

## 17 décembre 2026 — Pilote local cosmoglotta-facsimile

Branche locale `cosmoglotta-facsimile` depuis `c29fb7c`. Montage et commandes dans [PLAN.md](PLAN.md), choix et droits dans [DECISIONS.md](DECISIONS.md), suite dans [TODO.md](TODO.md). L’archive classique, ses sources et son déploiement restent inchangés.

- Cecil 9.38.0 a produit le site isolé. Le PDF local de BitArkivo correspond à l’empreinte du catalogue. 24 rendus WebP, environ 15 Mo. Les 16 pages principales ont 37 polygones provisoires couvrant 16 sections et le bandeau. Les 8 pages du supplément sont consultables sans transcription.
- Relevé manuel sur les vues, puis contrôle des centres des caractères de la couche OCR du PDF sur le corps des pages. Ajustements sur les vues 2, 5, 6 et 10. Les débuts et fins des groupes ont été rapprochés des sections. Aucune validation éditoriale exhaustive.
- `pilot/test.mjs` a réussi dans Chromium. Décodage des 24 images, clic des 37 zones, comparaison des 16 sections HTML avant affichage avec le site classique, zoom, déplacement, superposition SVG, double page, volet redimensionnable, clavier, copie, permalien rechargé, note p. 8, plein écran et menus. Sélection et pincement simulés, largeurs 320, 390, 430, 768 et 1366 px. Aucun échec HTTP ni exception JavaScript observés pendant ces essais.
- Contrôle ciblé du site classique déjà construit sur écran étroit, sommaire A 38 et recherche « transtemporanes ». Pagefind a aussi réindexé une copie isolée de cette page (2 259 mots). Aucun traitement global du fonds, aucun envoi distant.
- Derniers jalons de développement avant documentation — `675a923`, `9187983`, `a73b520`, `96d83b8`.

## Lecteur de 1927 · A 38 à A 43

- 110 vues de revue et 60 vues de supplément. Associations A 38 / 7, A 39 / 8, A 40 / 9, A 42 / 10 et A 43 / 11 confirmées par le plan de parution et les cinq bandeaux « Supplement al Cosmoglotta ». A 41 n’a aucun supplément identifié.
- Les 86 sections du Markdown rendu conservent le texte classique après exclusion des bandeaux de suppléments. Sept entrées accessibles uniquement par le sommaire, dont les cinq « Contenete » des nouvelles éditions, A 39 art-203 et A 41 art-171. Aucun texte inventé pour les suppléments.
- 37 zones existantes conservées et 154 nouvelles zones provisoires relevées sur les scans. Contrôle des transitions d’article avec les coordonnées du texte des PDF. Les vues 2 et 19 d’A 41 partagent art-16. La vue 19 interrompt la suite de l’article art-236.
- Chromium local a décodé les 170 images et contrôlé les 191 sélections. Tests des trois modes, du retour à chaque onglet, du glissement sans sélection, du zoom et de la vue générale, du volet, des permaliens, des superpositions et des gestes simulés. Le catalogue classique compilé avec l’export propose 11 accès. Commandes dans PLAN.md.
- Jalons Git 6743642 et ae3a15a sur la branche cosmoglotta-facsimile.
Le badge Netlify occupe 197 × 64 px en bas à droite. La barre réserve cet espace en présence du badge. Vérification des chevauchements de 320 à 1280 px et test navigateur des commandes visibles.

## Série B · 1935–1942

- Les 30 premiers numéros et sept publications jointes utilisent 426 scans. Les huit vues sans section transcrite restent accessibles sans zone. Les 647 rectangles provisoires desservent 386 sections, en comptant les en-têtes.
- Contrôle local des 30 transcriptions par comparaison des occurrences de mots avec les éditions classiques. Tests Chromium des 647 sélections, décodage de toutes les images, quatre tailles d’écran pour les onglets de B 4 et tests de régression de la série A. Aucune validation philologique ne découle de ces tests.
- Compilation intégrée de 247 fiches, 48 accès, 225 pages indexées par Pagefind et 21 129 liens locaux vérifiés. Les sources classiques et leurs repères sont conservés.
- Jalons 50cbde6 et ba129e0 sur cosmoglotta-facsimile.

## Série B · février 1942 à juillet 1944

- Le jalon f33a11f ajoute les trente lecteurs B 31 à B 60, leurs 360 scans et 558 zones provisoires couvrant 335 sections, en-têtes et encarts compris. Les textes rendus correspondent à ceux des éditions classiques après retrait des repères de page, des titres ajoutés par le lecteur et des espaces.
- La bibliothèque propose désormais 78 accès depuis le catalogue de 247 fiches. Validation de 566 pages HTML et 21 714 liens locaux. Pagefind indexe 225 pages de transcription. Tests de recherche et de navigation en vue mobile sur B 31, B 37, B 42, B 54 et B 60.
- Le test Chromium de la série B couvre 786 scans, 1 205 zones et 67 publications annexes comprises. Les cas de permaliens ajoutés concernent l’encart SCOED de B 31, le manuel de B 37 et la fin du second article de B 60.

## Série B · août 1944 à novembre 1950

- Ajout des 47 derniers lecteurs. B 61 à B 99 comptent 454 vues et 741 zones pour 502 sections. Le texte en ordre de lecture a été comparé aux éditions classiques, hors repères et titres du lecteur. B 100 à B 107 ajoutent 98 vues et 186 zones pour 154 entrées, bandeaux compris, avec le texte en image.
- Compilation intégrée de 613 pages HTML et vérification de 22 511 liens locaux. Le catalogue comporte 255 entrées et 125 accès au lecteur. Pagefind indexe les 225 pages de transcription. Contrôles mobiles sur les filtres B, 1949 et 1950, sur six recherches de B 61 à B 99 et sur les extraits de B 105 et B 107.
- Test Chromium de la série B sur 1 338 vues, 2 132 zones et 114 publications, annexes comprises. Contrôles complémentaires des lecteurs A et de la navigation tactile. Les zones restent provisoires.

## Série A · janvier 1928 à avril 1931

- A 44 à A 75 ajoutent 30 fascicules, 620 vues, 334 sections et 821 zones provisoires. Les numéros 51–52 et 62–63 sont doubles. Les 30 textes rendus dans le lecteur conservent le texte des éditions classiques dans le même ordre, hors espaces, titres ajoutés et repères de page. Les 45 notes et les illustrations restent présentes.
- Les essais Chromium couvrent les 790 vues et 1 012 zones de la série A, suppléments compris. Les contrôles mobiles utilisent les recherches dans A 44, 51, 56, 58, 61, 62, 67, 70 et 75. Compilation intégrée de 643 pages HTML, 23 411 liens locaux contrôlés et 225 pages de transcription indexées.
- Les PDF et les transcriptions historiques restent intacts. Les fichiers d’auteurs et de zones sont rangés par fascicule dans `pilot/a44/` à `pilot/a75/`.

## Série A · mai 1931 à décembre 1935

- A 76 à A 105 ajoutent 500 vues, 415 rubriques, bandeaux compris, et 706 zones provisoires. Les 30 transcriptions gardent le texte des éditions classiques dans le même ordre, hors espaces, titres ajoutés et repères de page. Les 13 notes et les illustrations restent présentes. Les fichiers d’auteurs documentent 137 rubriques.
- Compilation intégrée de 673 pages HTML, 24 269 liens locaux vérifiés, 225 pages de transcription indexées. Les 13 recherches sur écran étroit ouvrent les éditions attendues et leurs lecteurs. Le catalogue contient 255 entrées et 185 accès aux publications interactives.
- Le contrôle de la série A couvre désormais 1 290 vues et 1 718 zones, suppléments compris. Les contrôles portent aussi sur les quatre langues des encarts et sur la reprise de la pagination à la vue 13.

## Série A · janvier 1936 à janvier 1948

- A 106 à A 135 ajoutent 589 vues et 404 rubriques, bandeaux compris. Les 668 zones provisoires couvrent les 466 vues numérotées avec transcription. Les autres vues restent accessibles en image. Les fichiers d’auteurs renseignent 148 rubriques.
- Les 30 textes du lecteur concordent avec les éditions classiques après retrait des espaces, des repères de page et du titre du bandeau. Les 23 notes, les illustrations et les identifiants sont conservés. Le catalogue régénéré passe le contrôle de `scripts/import_editions.py --check`.
- Cecil a produit 703 pages HTML. Le contrôle porte sur 25 066 liens locaux. Pagefind indexe 225 pages de transcription. Les tests sur écran étroit couvrent 14 recherches, les encarts de A 110 et A 126, les renvois aux originaux de A 127 et A 128 et les fragments de A 132.

## Série A · Kosmoglott de 1922 et Cosmoglotta de mars 1948 à décembre 1950

- 30 fascicules ajoutés, 423 vues, 469 rubriques incluant les bandeaux et 670 zones provisoires. Les fichiers d’auteurs renseignent 112 rubriques. Les 21 vues sans zone sont des couvertures et pages annexes de catalogue, de grammaire ou d’annonces.
- Le texte des 24 éditions existantes a été comparé aux lecteurs après retrait des ajouts OCR, des espaces et des éléments de navigation. Les 65 compléments OCR de dix fascicules sont distincts des sources historiques. Les crédits ÖNB de A 136 à A 140 et le mois de A 139 ont été rétablis dans les métadonnées.
- Cecil a produit 733 pages HTML. Le contrôle porte sur 25 721 liens locaux. Pagefind indexe 231 pages. Les essais mobiles couvrent les 245 accès du catalogue, 15 recherches dont les compléments OCR, les sommaires et les liens directs.

## Série A · Kosmoglott d’octobre 1922 à novembre 1926

- 20 lecteurs ajoutés pour 27 numéros, avec 237 vues et 350 rubriques, bandeaux compris. Les 510 zones sont provisoires. Les fichiers d’auteurs renseignent 68 rubriques.
- Les 215 vues des fascicules principaux ont été traitées par OCR. Les 287 rubriques provisoires sont indexées. Les 22 pages des six suppléments conservent leur texte de référence, vérifié hors espaces et repères de navigation.
- Le catalogue conserve 255 entrées. Les 265 accès aux publications comprennent 146 fascicules A, 107 fascicules B et 12 suppléments distincts. Les deux lacunes de 1923 restent documentées.
- Tests de navigation sur les 2 539 vues et les 3 566 zones de la série A, avec les suppléments. Les contrôles mobiles portent aussi sur une recherche par nouveau fascicule, le sommaire, les liens profonds et l’ouverture des transcriptions OCR.

## Helvetia et Svissia — 1928 à 1933

- 34 fascicules et 883 vues dans une chronologie séparée, accessible depuis l’accueil, le menu et le lecteur. Les 255 entrées du tableau de Kosmoglott et Cosmoglotta restent inchangées.
- 426 sections issues de PBworks, 466 sections OCR provisoires et 1 072 zones de lecture. Les 14 sources textuelles, les 32 manifestes IIIF et les repères de collation sont documentés dans SOURCES.md et sources/annotations/helvetia.md.
- L’index de recherche inclut 279 fascicules avec texte. Les tests de la collection sont dans scripts/validate_helvetia.py et scripts/test_helvetia.mjs. La relecture des transcriptions et des tracés reste à poursuivre.

## Cosmoglotta moderne et IE-Munde

- 12 numéros de Cosmoglotta, du n° 327 au n° 338, et 11 numéros d’IE-Munde, du n° 1 au n° 11. Les deux chronologies reprennent la présentation d’Helvetia. Le tableau historique conserve ses 255 entrées.
- 296 pages, 330 zones de lecture et 175 sections dont 122 extraites des PDF et 53 en OCR provisoire. Les 15 nouvelles entrées de l’index des auteurs correspondent à des signatures relevées dans les fascicules. Les notices biographiques et les attributions restent à compléter.
- La recherche porte sur 302 fascicules répartis sur 40 années. Les contrôles sont dans scripts/validate_periodica.py et scripts/test_periodica.mjs.

## Salute, Jonathan!

100 chapitres et 100 narrations, 285 sections et 430 figures pour 424 images distinctes. La bibliothèque et l’accueil donnent accès au sommaire. L’index propre au livre conserve les 302 fascicules de la recherche des revues dans leur périmètre historique. La durée mesurée des MP3 est de 11 h 11 min 10 s. Le lecteur mémorise le chapitre, la position d’écoute et la vitesse sur l’appareil.

## Cosmoglotta après 1950 et Cosmoglotta Comunité

Ajout de 28 numéros de 1951 à 1972, du n° 326 de 2020 et de trois numéros de Comunité. La recherche des périodiques couvre désormais 334 fascicules sur 48 années. Les 490 vues supplémentaires ont une transcription provisoire avec repérage par page. L’index partiel des auteurs comprend 110 nouveaux renvois. Les 12 numéros modernes déjà publiés et les 255 entrées du tableau de 1922 à 1950 sont conservés.

## Bibliothèque thématique

Les 110 fichiers du répertoire resources sont répertoriés. Les 69 PDF supplémentaires donnent 1 623 vues, dont 191 redressées. Le texte parallèle de Žalosti complète le fac-similé. Les 40 fichiers de périodiques sont accessibles avec 37 renvois aux numéros déjà publiés. Les ouvrages restent en dehors du tableau historique et des décomptes de la presse. Voir [le bilan éditorial](../../sources/annotations/biblioteca.md).
