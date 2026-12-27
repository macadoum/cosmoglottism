# Cosmoglotta · révision du lecteur, décembre 2026

Le contrôle porte sur les 253 numéros accessibles en fac-similé et leurs 12 suppléments. Les notices A13 et A15 restent sans exemplaire numérisé dans les sources du projet. Les encarts étrangers, les feuillets absents et les images isolées des éditions déjà transcrites ne sont pas assimilés à des numéros sans transcription.

## Découpage

La passe initiale a comparé 3 441 entrées. Le comptage du corps sans le titre et les repères de folio, les intitulés successifs, les fins de paragraphes, les signatures et les sommaires ont servi à sélectionner les cas à relire. Un texte court peut être une annonce, une citation ou un récit autonome. Aucune fusion n'est fondée sur sa seule longueur.

Les 19 groupes de `data/article_groups.json` rattachent 82 entrées secondaires à leur contexte. Les coordonnées restent exprimées sur 1 000. Les anciens identifiants sont conservés comme points d'entrée et les intertitres restent dans la transcription. La table de l'édition continue masque les entrées secondaires sans retirer de paragraphes du texte historique.

- A136, A140, A145, A152 et A155. Le titre de l'étude, la continuité de l'argument et la signature délimitent l'ensemble. Dans A155, la couverture et l'introduction annoncent un numéro thématique. La vue 7 porte notamment « Li odie e li colere », « Li malinitá » et « Li atention ». Le groupe commence à l'introduction et se termine à l'étude des dessinateurs.
- A136, A140, A141, A143, A144 et A155. Rattachement de mentions de couverture au bandeau. Pour A140 le titre de la vue 3 appartient à l'étude qui suit les énigmes.
- A143, vue 9. Les noms des trois collaborateurs légendent leurs portraits. « Pensas », signé Multatuli, reste autonome. A144, vues 13 à 15. Regroupement des nouvelles scientifiques et séparation de l'anecdote qui suit le filet et de la page illustrée sur Juliette Récamier. L'intitulé de l'anecdote reprend son incipit.
- A138, A148, A153, A154, A156, A157 et B65. Rattachement de l'exemple cité, du concours, des suffixes et préfixes, du titre répété, de l'extrait introduit, des comités et de la citation de Nietzsche.
- B102, vue 4 et B107, vue 9. La note aux collaborateurs et l'annonce du fermier ont chacune leur propre titre et leur propre zone. B105, vue 8. Séparation des colonnes des deux poèmes sous les signatures.

## Transcriptions

`data/facsimile_ocr.json` conserve le texte par article et par vue. Il contient 156 entrées pour les B100 à B107 et 47 pour les cinq suppléments de 1927, bandeaux et sommaires compris. Les numéros B reprennent les 98 vues ÖNB documentées dans `pilot/series-b/`. Le verso du feuillet rouge de B105 (vue 4) ne porte pas de texte imprimé propre. Les autres 97 vues et les 60 pages des suppléments S7 à S11, annexés à A38, A39, A40, A42 et A43, ont du texte. Les sources et les droits des scans restent ceux de [SOURCES.md](../../SOURCES.md).

Lecture provisoire par Tesseract 5, modèle français. Pour la série B, comparaison avec une deuxième lecture redressée et avec Windows OCR. La première vue de B102, le feuillet et les deux poèmes de B105 ont fait l'objet d'une reprise manuelle. Les sommaires imprimés des cinq suppléments ont été utilisés pour établir leurs divisions. La reconnaissance des caractères, des accents, des noms, des tableaux et des césures reste à relire sur les originaux. Les coordonnées des nouvelles zones sont provisoires.

## Régénération

La compilation intégrée utilise l'export compact original du pilote. `scripts/review-readers.mjs` applique les corrections après Cecil, avant l'indexation. Ne pas réinjecter un export déjà corrigé. Les fichiers d'entrée PBworks, les images et le catalogue historique ne sont pas modifiés. Les huit pages de lecture continue B sont produites à partir des données OCR. Les suppléments sont rattachés au texte continu de leur numéro parent.

Après `node scripts/build.mjs`, exécuter `node scripts/check_readers.mjs` sur la compilation intégrée. Ce contrôle vérifie les zones, les articles, les renvois et la présence de chaque partie reconnue dans le lecteur et l'index de recherche.
