# Suivi de l’expérimentation

## Faisabilité — 12 décembre 2026

Les transcriptions HTML des quatre pilotes sont disponibles. A 38, A 100 et B 1 ont une page dans l’édition mdBook d’Occidental-lang.com. A 158 est accessible sous sa notice individuelle PBworks. Le portail Occidental-lang.com annonce une orthographe actualisée et PBworks affiche une mention d’usage non commercial.

Les deux catalogues ANNO ont renvoyé un écran de vérification Turnstile aux clients HTTPS. Le navigateur a affiché le même écran pour le volume B 1935. Internet Archive fournit les PDF d’A 38 (24 vues) et d’A 100 (16 vues). Les empreintes SHA-1 concordent avec les notices. Le blog de fac-similés a une notice pour A 158, avec seize images publiques incorporées dont l’identité et le chargement restent à vérifier. La source de remplacement de B 1 reste à trouver.

Git, Node 22, PHP 8.4.25 avec les extensions Cecil, Python avec lxml et Pillow, Poppler et Chromium ont été localisés. Cecil 9.38.0 a été téléchargé et la somme SHA-256 officielle vérifiée. Le thème KBooks a été examiné dans le dépôt local en lecture seule au commit `edab71f`, après une réponse 404 du dépôt distant. Le sommaire natif, la navigation précédente/suivante et la typographie du lecteur sont adaptés au projet.

L’ÖNB précise les conditions d’usage des fichiers web et la nécessité de vérifier les droits de tiers. Les notices Internet Archive examinées n’indiquent pas de licence. La validation publique des droits reste ouverte.
