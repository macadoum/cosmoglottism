# Reprendre le chantier Cosmoglotta

- Conserver les 247 fiches du catalogue historique (1922–1950) et les notices des huit derniers numéros de la série B. Le premier commit contient le contrôle de faisabilité des quatre pilotes.
- Lire `PROGRESS.md`, `SOURCES.md` et `CATALOGUE.json` avant tout changement éditorial.
- Conserver les sources HTML et les scans en cache. Recourir à l’API publique IIIF de l’ÖNB et aux fichiers listés dans les notices d’Internet Archive. Reprendre uniquement les fichiers manquants.
- Comparer les transcriptions aux scans originaux. Documenter les corrections attestées dans `sources/annotations/`. Conserver les signatures, les langues, l’ordre et la présentation significative. L’orthographe des transcriptions reste la base de travail et les écarts avec le papier restent à relever.
- Conserver les informations de provenance, de page et de placement de chaque image. Modifier les coordonnées dans `sources/illustrations.json`, puis relancer `scripts/restore_images.py`.
- Réserver les fichiers générés aux scripts et intégrer les corrections en amont. L’import signale les fichiers modifiés à la main.
- Appliquer la règle typographique commune du README. Réserver les mises en relief du corps aux marques présentes dans la transcription ou attestées au fac-similé.
- En fin d’intervention, compiler Cecil puis Pagefind, vérifier les ancres, les médias et le texte construit. Vérifier également l’affichage étroit, le sommaire et la recherche.
- Le dépôt KBooks sert de référence en lecture seule. Conserver les crédits et vérifier les conditions de réutilisation de toute nouvelle source avant de l’ajouter au site public.
