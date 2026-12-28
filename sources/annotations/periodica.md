# Cosmoglotta moderne et IE-Munde

## Identification

- [Fonds de l’Interlingue-Union](https://archive.org/search?query=creator%3A%22Interlingue-Union%22&sort=-date). Le numéro et la période inscrits sur le fascicule déterminent l’ordre des douze éditions semestrielles. Les dates de dépôt sont parfois postérieures. Ainsi le n° 330 relève du second semestre 2022 et le n° 336 du second semestre 2025.
- [IE-Munde, page du 11 décembre 2023](https://web.archive.org/web/20231211032038/https://www.ie-munde.com/jurnal-ie-munde.html). Les onze intitulés correspondent aux pages de titre de septembre 2010 à octobre 2015. Les liens de cette capture ne fournissaient pas les fichiers attendus. Les PDF viennent du [dépôt iemunde11](https://archive.org/details/iemunde11). Le lien archivé et le lien utilisé figurent dans chaque notice.
- Les adresses de chaque PDF et les empreintes SHA-256 sont conservées dans [le manifeste](../periodica.json). Le site affiche la mention de licence ou de statut quand Internet Archive l’indique. Les références et les reproductions sont présentées avec leur source, sans licence supplémentaire.

## Collation des pages

- N° 330, les six doubles pages sont séparées de gauche à droite et correspondent aux pages imprimées 17 à 28. Les liens vers l’original gardent la vue du PDF.
- N° 332, le [nom du fichier](https://archive.org/details/cg-331-2-2023-pdf) indique 331. L’en-tête donne 332. Plusieurs paragraphes extraits du PDF sont illisibles, notamment aux pages 10 et 14. La transcription OCR porte donc sur l’ensemble de ce numéro.
- N° 333, les huit dernières pages reproduisent les huit premières. Seule la première série est présentée et indexée. Les portées ne sont pas transcrites.
- N° 334, le dérivé XML est dépourvu de texte. Les huit pages ont été traitées avec le moteur OCR de Windows. La page 9 confirme « Costalago », « Karl May » et « heróe » dans le sommaire.
- N° 336, le logo en page 9 donne « COSMOGLOTTA COMUNITÉ ».
- N° 338, [premier dépôt](https://archive.org/details/cg-338-2026-2) et [second dépôt](https://archive.org/details/cg-338-2026-2_202612) ont des fichiers distincts mais donnent les mêmes huit pages à la résolution de lecture. Le second a été retenu. La salutation manuscrite de la première page est « Car letores ».
- Les sommaires d’IE-Munde sont repérés sur les pages du corps. Le premier numéro donne par exemple la page 4 pour les deux légendes de Lyø, dont le titre est sur la page 5. Dans le n° 11, la rubrique poétique commence en page 11, malgré le renvoi à la page 10.

Les 11 numéros d’IE-Munde et les nos 327 à 330 ont un texte extrait du PDF. Les nos 331 à 338 utilisent un OCR provisoire. Les colonnes, les tableaux et les sauts de ligne peuvent perturber la transcription. Les zones de lecture indiquent le début et la suite de chaque rubrique. Les signatures sont relevées partiellement, avec les traductions identifiées. Les signatures Valodnieks et Thomas Schmidt restent distinctes.

## Numéros 309, 318 et 319

Les trois PDF fournis pour publication sont conservés sans modification dans
`static/periodica/cmNNN/original.pdf`. Les transcriptions sources
[309](cm309.json), [318](cm318.json) et [319](cm319.json) indiquent le nom original,
le SHA-256, l'ordre des vues PDF, les signatures et les zones par article.
Aucune licence supplémentaire n'est attribuée. Les vues de lecture et les
aperçus sont des rendus de ces PDF.

Les 24 vues ont été soumises à l'OCR de Windows. La transcription combine la couche
texte, les lignes retrouvées par OCR et une comparaison avec les fac-similés.
Les colonnes sont lues séparément, les césures ordinaires réunies et les ligatures
fi et fl développées. Les pieds de page courants sont représentés par les folios.
Les rubriques conservent les légendes, les vers et les signatures, sans développer les initiales.

- 309, janvier–juin 2010. Les quatre planches 8/1, 2/7, 6/3 et 4/5 sont séparées
  et remises en ordre. La page 2 porte bien « aco- » suivi de « aconosse ».
  La signature de la traduction de Toine reste « R. B. ». Le poème allemand et
  sa traduction de F. R. Pope sont lus l'un après l'autre.
- 318, juillet–décembre 2014, pages 9 à 16. L'OCR restitue la fin de la mention
  de la bibliothèque de St. Gallen dans le sommaire, le début du paragraphe
  « Li plan consiste » en page 14 et le titre sur Shakespeare en page 16.
- 319, janvier–juin 2015. Rétablissement de « Un superdimensionat, max » en
  couverture et de la fin de la deuxième hypothèse en page 6 (« pos-se monstrar
  li premie… »). Les deux poèmes de Jaroslav Podobský en page 7 ont leurs
  propres zones. Les mentions de rédaction des numéros 318 et 319 ont été
  relevées sur les dernières pages.

Exécuter `python scripts/import_modern_pdf.py` pour reconstruire les notices,
les pages, les zones et les références sans toucher aux autres sources.
