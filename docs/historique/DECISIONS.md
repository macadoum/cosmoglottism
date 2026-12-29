# Choix du pilote A 38

> **Archive du projet.** Ce document conserve les observations et les commandes de l’époque. Pour l’état actuel, consulter le [README](../../README.md), les [tâches en cours](../TODO.md) et la [procédure de publication sur main](../../PUBLICATION.md).

- Isoler la compilation et les commits sur une branche locale. Le thème courant est défini par les modèles à la racine du projet. Les charger dans le pilote introduirait des collisions. Le sous-projet copie uniquement la page et les ressources nécessaires. Aucun changement de configuration Netlify.
- Préférer le [PDF BitArkivo](https://archive.org/details/Kosmoglott-Cosmoglotta_1927_n038_jan-feb) déjà vérifié. ANNO a renvoyé un écran de sécurité pour la série A de 1927. Le [manifeste IIIF](https://iiif.archive.org/iiif/3/Kosmoglott-Cosmoglotta_1927_n038_jan-feb/manifest.json) expose 24 vues. La [notice technique](https://archive.org/metadata/Kosmoglott-Cosmoglotta_1927_n038_jan-feb) liste du DjVu XML, ABBYY et scandata, sans fichier ALTO identifié. DjVu XML répond en HTTP 200. Ces ressources pourront aider l’alignement futur. Les coordonnées actuelles se rapportent uniquement au PDF identifié par son empreinte.
- Le PDF et ses 24 pages restent intacts. Des rendus WebP de 2 000 pixels de large permettent une consultation locale sans requêtes IIIF. Le zoom maximal agrandit ces pixels. Un rendu en tuiles pourra être évalué avec des originaux de définition supérieure.
- Une transformation commune au scan et au SVG suffit pour une ou deux pages chargées à la fois. Les polygones utilisent un repère normalisé et sont indépendants du zoom. Aucun composant externe n’est nécessaire dans le navigateur.
- La [transcription source](https://occidental-lang.com/cosmoglotta/nro/038.html) a déjà été importée. Conserver les choix de l’édition Markdown, y compris les deux notes et le texte parallèle. Retirer seulement les repères de pagination de la copie affichée dans le volet. L’OCR du PDF a servi au contrôle géométrique.
- Les notices consultées ne donnent pas de licence explicite de rediffusion pour le PDF et le texte. Les [conditions ÖNB](https://www.onb.ac.at/nutzung) concernent ses propres fichiers et réservent les droits de tiers. Voir aussi [SOURCES.md](../../SOURCES.md). La diffusion publique reste à examiner séparément.

## Extension aux six fascicules de 1927

- Le [plan de parution](https://occidental-lang.com/cosmoglotta/planDeAparition.html) fournit les associations. Les bandeaux confirment les dates et le titre « Supplement al Cosmoglotta ». Les publications partagent un PDF de provenance mais leurs métadonnées, numéros, pages, zones et liens sont distincts.
- Le lecteur d’origine utilise des transformations CSS et des calques SVG. La bande continue réutilise le même composant par page et les mêmes polygones. Les scans proches du centre passent en pleine résolution si nécessaire, avec au plus cinq vues détaillées simultanées. Les autres utilisent les aperçus.
- Le déplacement libre met à jour le repère de page à partir du centre visible sans aimantation. Un changement d’onglet restaure aussi la position dans le plan du livre. Les entrées sans zone restent disponibles dans le sommaire sans créer d’association géométrique.
- Le catalogue général affiche les liens grâce aux données d’export, sans remplacer le lecteur classique. L’index Pagefind continue de privilégier la transcription classique.

## Repérage et annexes de la série B

- Les clés de pilot/series-b/bN.json suivent les vues du manifeste de l’édition. Chaque rectangle contient la section puis les coordonnées gauche, haut, droite, bas sur 1 000. Le lecteur numérote les pages par onglet et conserve la clé de provenance et le lien IIIF de chaque image. Les couvertures peuvent venir d’un autre manifeste.
- L’OCR local et l’inspection des scans ont servi au repérage initial. Les textes viennent des transcriptions existantes. La position des sommaires et les reprises d’articles ont priorité sur les repères approximatifs. Dans la copie destinée au lecteur, B 2 reprend « SVISSIA. » après le bulletin de Prague et B 19 réunit la suite de « Progreso » avec son début, en laissant les notes APIS dans leur section.
- Les bandeaux de l’Occidental-Bulletin identifient les numéros 1, 3, 7, 10 et 11, joints respectivement à B 1, B 2, B 3 et B 4 pour les deux derniers. B 4 contient également International revúe pedagogic (vues 43 à 46, sans numéro attribué). B 16 annonce « Conversationes inter instructores », série III, feuille 5 (vues 101 à 108). Voir pilot/publications.json.

## Encarts et reprises · B 31 à B 60

Les scans de février 1942 à juillet 1944 montrent trente fascicules de douze pages. Les annonces imprimées dans les fascicules restent dans le même onglet. Une section autonome du lecteur isole l’encart SCOED de B 31, 32, 34, 35, 37 et 38. B 36 possède déjà sa propre section. Dans B 37, l’annonce du manuel de Matejka se poursuit à la page 86. Le lecteur la sépare du bandeau et de l’encart.

Les rectangles suivent l’ordre imprimé, notamment pour les suites de B 35, B 54, B 55, B 59 et B 60. Le lecteur reprend les sections existantes et conserve l’ordre du texte. Les éditions classiques restent intactes. L’OCR Windows a servi au repérage local sur les scans en cache et ne fournit aucun texte au lecteur.

## Série B · fin de série

Les numéros B 61 à B 99 reprennent les textes existants. Les titres « Ambition mal plazzat » (B 66) et « Rimarium in Occidental » (B 69) ouvrent des sections distinctes dans le lecteur. Les lacunes des volumes de 1946 et 1947 figurent dans les notices et les sommaires. Les folios absents de B 86 sont bien les pages 7 et 8.

Les fascicules B 100 à B 107 sont décrits individuellement dans ÖNB Digital. Leurs sommaires et contours proviennent des images. Faute de transcription de référence, le panneau réunit les extraits imprimés du même article dans l’ordre des vues et donne accès aux originaux. Les résultats de reconnaissance automatique restent hors du site. L’encart « Ne omisse… » est conservé entre les pages 14 et 15 de B 105. Son verso sans texte reste visible. Deux polygones suivent les colonnes décalées des poèmes de la page 18.

## Série A · pagination et sommaires des 30 fascicules suivants

L’ordre des vues suit chaque PDF, couverture et encarts compris. Les folios imprimés de 1929 démarrent à la vue 5 dans A 56 et à la vue 3 dans les numéros suivants. Les deux feuillets « Opiniones » de A 56 gardent leurs propres libellés. La page 60 du catalogue imprimé en fin de A 58 reste accessible en image.

Les sommaires du lecteur réunissent les titres, préfaces ou signatures isolés de leur article dans A 53, 61 et 67. Dans A 75, ils distinguent le sommaire, « Anglic » et les quatre annonces finales. Ces ajustements sont limités à la copie de lecture. Les textes et les identifiants classiques sont conservés. Les titres lus sur les scans et le texte de positionnement des PDF servent à placer les zones. Aucune transcription n’est remplacée par l’OCR.

## Série A · sources et encarts de 1931 à 1935

Les fascicules A 77 à A 96 réutilisent les images de l’ÖNB avec leur ordre dans le volume IIIF et leurs folios imprimés. Les 336 vues comprennent les feuillets insérés dans A 91 à A 94. Ces documents en espéranto, anglais, allemand et espagnol occupent les vues 9 à 12. Ils gardent les libellés de l’édition classique et restent en image seule. Les 164 autres vues du lot proviennent des PDF de A 76 et A 97 à A 105.

Le sommaire de lecture distingue 17 rubriques supplémentaires, dont « Complet grammatica » dans A 77, les vues de villes et « Heróes » dans A 82, ainsi que « Li equip de Vienna » dans A 99. Les titres imprimés, les signatures et les sommaires des originaux servent de repères. La reconnaissance de caractères aide au placement des zones sans modifier les transcriptions. Les mentions de reproduction de A 101 et A 104 restent dans le texte.

## Série A · assemblages et pagination de A 106 à A 135

Dans A 110, quatre pages intercalées suivent le folio 70. Dans A 126, la planche des figures 4 et 5 se situe entre les folios 44 et 45. La numérotation reprend après chaque encart. A 132 conserve les fragments des folios 61 et 62 entre les pages 60 et 63.

A 127 et A 128 partagent un PDF original. Les deux PDF locaux ont leur propre empreinte `published_pdf_sha1`. Les liens vers les originaux suivent les vues sélectionnées et, pour A 127, les couvertures du fichier complémentaire. Les libellés de période et les crédits ÖNB mal encodés ont été corrigés dans le registre des sources.

La copie de lecture regroupe les signatures isolées avec leur texte et distingue notamment les poèmes de A 106, la lettre à la rédaction de A 133 et la chanson de A 135. Dans le menu, « Occidental 1939–1945 » et « Li crocodil » suivent les titres imprimés. Les transcriptions classiques restent inchangées.

## Compléments de lecture · A 1 à A 7–8 et A 136 à A 158

La série A est celle du catalogue. Le lot réunit les 23 fascicules suivants jusqu’à décembre 1950 et les sept premiers de 1922, dont le double 7–8. Les images et PDF sont ceux du fonds existant. Les textes OCR provisoires ont leur propre source dans `data/ocr.json`. Les éditions et empreintes des transcriptions historiques restent indépendantes de ces ajouts.

La reconnaissance des pages de Kosmoglott a été effectuée localement avec Tesseract sur les régions du PDF, en séparant notamment les colonnes en parallèle. Les rubriques ont été rapprochées des scans. Les corrections ponctuelles portent notamment sur les noms, les fins de page, la comparaison des alphabets et les passages cyrilliques. A 1 reprend les passages existants et complète le texte de Pinth et les pages finales. Le lecteur reproduit le bandeau des numéros sans édition de référence en image.

Les ajouts modernes suivent les originaux de l’ÖNB. A 139 reçoit le début de « Qui es Barnum ? » avant le passage conservé, A 151 l’article de Karl Krogstad et les légendes, A 156 « Nor future » et la brève en pied de page. La table manuscrite du folio 93 est liée à la rubrique de sténographie, en conservant ses signes en image. Dans le catalogue classique, les compléments sont regroupés sous une mention OCR et inclus dans la recherche. Les lecteurs distinguent les passages OCR des transcriptions existantes.

## Kosmoglott · fascicules principaux et suppléments de 1926

- Les numéros doubles restent regroupés. Les 22 fiches de A 9 à A 37 représentent 29 numéros, dont deux sans scan. On conserve pour ces derniers le lien vers la notice historique.
- Les étiquettes de vue dans `data/ocr.json` distinguent les couvertures, les pages liminaires, la pagination des cahiers principaux et celle des six suppléments. La vue PDF reste la référence pour les coordonnées et les liens vers l’original.
- Le texte de référence des suppléments suit les articles OCR dans le lecteur. Les intitulés isolés accompagnent les poèmes et articles concernés. La transcription de référence, sa pagination et ses ancres restent intactes dans les éditions classiques.
