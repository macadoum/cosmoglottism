# Seconde lecture des textes provisoires

Les corrections, titres, paragraphes, notes et zones sont conservés dans
`data/relectures.json`. Cette édition indépendante est appliquée par
`scripts/relectures.mjs` après import et avant indexation. La comparaison
reste possible avec les textes bruts des imports et les fac-similés inchangés.

## Périmètre

- Kosmoglott 33 à 37, uniquement les articles marqués OCR. Les suppléments déjà transcrits restent dans leur édition précédente.
- Cosmoglotta B100 à B107, sans transcription PBworks. Le verso blanc du feuillet de B105 reste sans texte. Les autres numéros A et B déjà transcrits sont exclus.
- Cosmoglotta 326 et 331 à 338, Cosmoglotta Comunité 1 à 3. Les passages provenant du PDF conservent leur texte. Le n° 3 de Comunité conserve aussi la grille transcrite manuellement.
- 57 titres de la bibliothèque avec au moins une feuille OCR. Pour les quatre livres mixtes, seuls les blocs OCR ont été retranscrits. Les passages issus du PDF sont regroupés sans réécriture.

## Témoins et limites

Seconde reconnaissance des vues par lignes, comparaison avec les sorties Tesseract et Windows disponibles, rapprochement lexical selon les mots voisins du corpus et vérifications ponctuelles sur les scans. Lecture séparée des demi-pages sur les doubles vues difficiles. Les corrections sont assistées et ne constituent pas une collation manuelle exhaustive. Conserver le renvoi aux fac-similés, particulièrement pour les petits caractères du dictionnaire danois, les tableaux et les lettres.

- Kosmoglott 33, début de « Un stran’i miscomprense » rétabli sur la page 9, conclusion et signature sur la page 10. Dans le 34, Friedrich Schneeberger et Charles Lemaire. Dans le 37, le renvoi de rédaction en bas de la neuvième vue se rapporte à « Rectification ».
- B101, « Cronica » reprend à la vue 8. B104, la note commençant par « Talmen on di in Esperanto » passe des vues 3 à 4. B105, le feuillet « Ne omisse… » est indépendant. « Il me amat » et « Eros » occupent chacun leur colonne sur la vue 8.
- Le sommaire de 332 occupe le bord droit jusque sous la mention de Dom Pérignon. Pour 333, la partition reste consultable sur le fac-similé avec son attribution dans le texte.
- Dans les lettres, les copies 23/24, 59/60 et 71/72 permettent de lire le texte sous les feuillets. La première vue conserve sa lecture manuelle. Les 83 vues en fac-similé seul n’ont pas de transcription antérieure à reprendre. Pas de reconnaissance automatique publiée pour ces manuscrits.
- Žalosti reprend le texte bilingue existant aligné avec chaque vue. La page 24 de Mathematica retrouve les fractions de la démonstration. Les schémas non textuels renvoient à leur image.

Chaque bloc garde la vue de sa source même quand il est déplacé en fin d’article. Les anciens liens des pages regroupées sont conservés par des ancres et des alias. La compilation contrôle les correspondances bidirectionnelles entre zones et blocs, et la position finale des notes dans les deux lecteurs.
