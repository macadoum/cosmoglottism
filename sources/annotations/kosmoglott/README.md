# Kosmoglott, 1922–1926

Les fascicules disponibles des numéros 1 à 32 occupent 217 vues dans 22 PDF. Les numéros 13 et 15 restent des notices, faute de fac-similé identifié. Les vues 9 à 12 du numéro 32 sont celles du supplément. Les fichiers sources et les notices du catalogue historique restent inchangés.

Cette passe utilise les PDF référencés dans le catalogue et les transcriptions antérieures, notamment les extraits de PBworks des numéros 1 et 32. Une nouvelle reconnaissance des lignes par PaddleOCR a été rapprochée du texte existant, avec contrôle du vocabulaire et du contexte. La vérification visuelle a porté en priorité sur les césures, titres, tableaux, changements de langue, notes et passages difficiles. La transcription reste à relire, notamment les noms, exemples phonétiques, listes et notations artificielles. Les passages rayés des annonces des numéros 30 et 31 sont signalés par des crochets.

Les corrections sont faites dans les fichiers aN.json de ce dossier. Chaque entrée contient les articles dans l’ordre de lecture. Les régions sont des listes donnant le rang de l’article à partir de zéro, le numéro de vue à partir de un, puis les bords gauche, haut, droit et bas en millièmes. Les notes conservent leur vue d’origine en fin d’article. Le numéro 16, vue 2, illustre le cas de trois notes de trois articles différents. La vue 4 du même fascicule juxtapose les textes en Ido et en Occidental. La vue 7 du numéro 6 comporte trois versions en regard. Les poèmes voisins du supplément conservent leurs entrées distinctes.

Régénérer avec `python scripts/import_kosmoglott.py`. Contrôler avec `python scripts/import_kosmoglott.py --check --verify-pdf` lorsque les scans sont en cache. Les deux modes de lecture et les index sont construits à partir du même texte.
