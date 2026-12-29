# Cosmoglotta en fac-similé · 1927

> **Archive du projet.** Ce document conserve les observations et les commandes de l’époque. Pour l’état actuel, consulter le [README](../../README.md), les [tâches en cours](../TODO.md) et la [procédure de publication sur main](../../PUBLICATION.md).

Le pilote de 1927 comporte A 38 à A 43 et cinq suppléments. [Catalogue local](http://127.0.0.1:8338/lectura/) et [catalogue public](https://cosmoglottism.netlify.app/lectura/). Le serveur local ouvre également A 38 à la racine pour conserver les anciens liens.

- `themes/cosmoglotta-facsimile/` contient les modèles Twig et le lecteur statique. Le catalogue classique conserve ses 247 fiches et ajoute les accès aux publications de `data/readers.json` quand cet export est présent.
- `pilot/build.mjs` assemble dans `pilot/.local/` un projet Cecil autonome avec `pilot/cecil.yml`. Il reprend les six pages Markdown et isole les préambules. Les bandeaux des suppléments sont exclus du corps de la revue dans cette copie. La sortie est `pilot/.local/_site/lectura/`.
- `pilot/render.py` vérifie les PDF contre le catalogue, crée des vues WebP de 2 000 pixels de large et des aperçus de 420 pixels. `pilot/import.py` produit les données séparées. Les images du volet proviennent de `static/illustrationes/`.

## Reprendre sur ce poste

Depuis la racine du dépôt, après arrêt du serveur sur le port 8338 si nécessaire, avec le PHAR local du projet, Node, PHP et les dépendances Python de `requirements.txt` disponibles.

```powershell
$deps = "$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies"
$env:PYTHON_BIN = "$deps\python\python.exe"
$env:PHP_BIN = "$HOME\Documents\Codex\2026-09-04\cr-e-un-site-avec-le\work\tools\php\php.exe"
node pilot/build.mjs --serve
```

[Accueil local](http://127.0.0.1:8338/) · [Article bilingue](http://127.0.0.1:8338/#art-6) · [Annonce illustrée](http://127.0.0.1:8338/#art-181) · [Supplément](http://127.0.0.1:8338/lectura/a38/#s7/p-1).

Pour recompiler sans lancer de serveur, omettre `--serve`. Pour servir seulement la dernière compilation, depuis `pilot/.local`, lancer `node ../../scripts/serve.mjs 8338`. Le serveur écoute sur la boucle locale.

Pour reproduire les tests, garder le serveur actif et lancer dans un autre terminal depuis la racine, avec le site classique déjà construit dans `_site` et le port 18338 libre.

```powershell
$env:PLAYWRIGHT_MODULE = "$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\playwright"
$env:CHROMIUM_BIN = (Get-ChildItem "$env:LOCALAPPDATA\ms-playwright" -Filter chrome.exe -Recurse | Select-Object -First 1).FullName
node pilot/test.mjs
node pilot/continuous.mjs
```

## Publications et navigation

`pilot/publications.json` décrit les associations attestées par le [Plan de Aparition](https://occidental-lang.com/cosmoglotta/planDeAparition.html). Chaque tableau peut référencer plusieurs suppléments. Le lecteur charge les clés de `tabs.json` puis les fichiers `issue.json` et `zones.json` de chaque publication. Les listes de transcriptions des suppléments sont vides en l’absence de source.

Les liens utilisent le chemin du numéro et un fragment. Exemple [A 42 en continu](http://127.0.0.1:8338/lectura/a42/#art-11/p-2/strip) ou [supplément 10 en double page](http://127.0.0.1:8338/lectura/a42/#s10/p-4/double). Les anciens liens A 38 des vues 17 à 24 ouvrent les pages 1 à 8 du supplément. La page, le zoom, le cadrage, le mode, la sélection et le défilement du texte sont conservés par onglet pendant la session du lecteur. Après rechargement, le lien restitue la publication, la page, le mode et la sélection.

## Contrat de données v1

- `issue.json` reprend identité, série, date de classement, période publiée, liens, empreinte et réserves du catalogue. Chaque page contient identifiant de vue, dimensions originales, fichier local, source et indicateur de supplément. Les pages d’une publication repartent à 1. Le champ `view` est la position dans le PDF et `label` donne le folio lorsqu’il est identifié. A 41 utilise la position du scan en raison des feuillets intercalés.
- Chaque entrée de lecture possède un identifiant unique dans le numéro, un type, un titre du sommaire, une liste d’auteurs et la clé de sa section HTML. `front` désigne le bandeau. Les 16 identifiants `art-…` viennent de la transcription préparée. Les conserver même si un import change les numéros de blocs. Les signatures sont relevées dans `pilot/<id>/authors.json` sans développer les initiales.
- `pilot/<id>/zones.json` est le fichier maître des tracés. Les champs `issue` et `pdf_sha1` identifient la source. Une zone relie `page` et `article` à une liste ordonnée de sommets `[x,y]`. L’origine est le coin supérieur gauche de la vue entière, chaque axe allant de 0 à 1000. Le polygone se ferme automatiquement. Répéter la clé de l’article pour chaque colonne, bloc ou page. `draft` désigne un tracé provisoire, `reviewed` une relecture et `validated` une validation explicite.
- L’URL du numéro suivie de `#art-82` ouvre le début d’un article. `#art-82/p-8` restaure une vue précise. Les autres thèmes peuvent reprendre ces clés et les JSON indépendamment des contrôles du lecteur.
- Les prochaines étapes sont ordonnées dans [TODO.md](TODO.md).

## Publication séparée du lecteur dans le site classique

Après compilation locale du pilote, exporter la branche dans un répertoire neuf avec git archive. Depuis le dépôt de travail, lancer `node pilot/export.mjs CHEMIN_EXPORT`. Le script ajoute les fichiers statiques à `static/lectura/a38/` et le sommaire `data/readers.json` dans cette copie. L’archive fournit les polices et illustrations. Construire ensuite cette copie avec la configuration Netlify habituelle. Le lecteur est disponible sous `/lectura/` sans changement de thème à la racine. Une publication ultérieure du site depuis main seul omettrait le pilote.

## Série B · B 1 à B 30

- Construire le lecteur avec `node pilot/build.mjs --serve` (PHP, Python avec Pillow et pypdfium2). Consulter `http://127.0.0.1:8338/lectura/#serie-b`. Les ressources de la bibliothèque ÖNB sont déjà dans le dépôt. L’OCR ne participe pas à la compilation.
- Depuis la racine, exécuter `node pilot/test.mjs`, `node pilot/continuous.mjs` et `node pilot/series-b.mjs` avec Chromium et Playwright. Les deux derniers prennent aussi une URL de production dans PUBLIC_URL.
- Préférer l’export dans une copie propre décrit ci-dessus. Il inclut tous les lecteurs, les vignettes et la liste des accès. Les scans B restent dans static/facsimiles. Construire ensuite la copie avec `node scripts/build.mjs`.
- Pour un envoi compact, `node pilot/export.mjs DOSSIER_NEUF --compact` produit lectura et readers.json à placer dans static et data du même commit. Reconstruire les images A et les vignettes B avec `python pilot/render.py` et `python pilot/series_b.py`, puis copier scans et preview depuis pilot/.local/static/lectura dans static/lectura avant la compilation classique. Vérifier 340 fichiers d’images A, 426 vignettes B et 48 publications.

## Série B · B 31 à B 60

La même commande `node pilot/build.mjs --serve` dessert désormais B 1 à B 60. Tester les 60 lecteurs, leurs annexes et les permaliens avec `node pilot/series-b.mjs`. Pour ce lot, l’export complet ou compact doit fournir 786 vignettes B, 340 fichiers d’images A et 78 publications. Les commandes de la section précédente restent valables.

## Série B · B 61 à B 107

Construire avec `node pilot/build.mjs --serve`, puis tester avec `node pilot/series-b.mjs`. L’export comporte 125 publications dont 107 numéros B et sept annexes B, 1 338 vignettes B et 340 fichiers d’images A. Conserver les huit notices de 1949–1950 et les 247 fiches historiques. Le catalogue intégré ajoute les huit accès aux fascicules sans transcription à partir de `data/readers.json`.

## Série A · 1928 à avril 1931

Les lecteurs A 44 à A 75 prolongent les six fascicules de 1927. Les deux livraisons doubles sont classées sous a51 et a62. La liste des publications de `pilot/publications.json` pilote également le rendu autonome des PDF par `python pilot/render.py`. Un export comporte 155 publications, 1 580 images WebP pour la série A (790 vues et leurs aperçus) et 1 338 vignettes B. Tester avec `node pilot/continuous.mjs` après compilation et lancement du serveur local.

## Série A · mai 1931 à décembre 1935

Les 30 lecteurs de A 76 à A 105 utilisent deux sources d’images. Pour reconstruire les aperçus d’un export compact, exécuter `python pilot/render.py` pour les PDF et `python pilot/series_b.py` pour les deux séries de fac-similés IIIF. Le site compte 185 publications dans le lecteur, 1 908 images WebP issues des PDF et 1 674 aperçus IIIF. Vérifier la série A avec `node pilot/continuous.mjs` après `node pilot/build.mjs --serve`.

## Série A · janvier 1936 à janvier 1948

Les 30 lecteurs de A 106 à A 135 reprennent les 454 vues de 23 PDF et les 135 vues de sept fascicules IIIF. Le lecteur compte 215 publications. L’export des images comporte 2 816 fichiers WebP issus des PDF et 1 809 aperçus IIIF. Après compilation, vérifier les 1 879 vues de la série A et leurs 2 386 zones avec `node pilot/continuous.mjs`.

## Série A · 1922 et fin du catalogue historique

A 136 à A 158 terminent la période de Cosmoglotta couverte par le catalogue. Le lot comprend aussi les sept premiers fascicules de Kosmoglott, de A 1 à A 7–8. Il porte le lecteur à 245 publications, suppléments compris. Les 48 nouvelles vues PDF et les 375 nouvelles vues IIIF portent l’export à 2 912 fichiers WebP issus des PDF et 2 184 aperçus IIIF. Le test `node pilot/continuous.mjs` couvre 2 302 vues et 3 056 zones de la série A.

Pour corriger un complément OCR, modifier `data/ocr.json` puis reconstruire le lecteur et le site. Contrôler la concordance des identifiants avec les zones du fascicule. Vérifier la recherche dans les passages OCR et dans le texte de référence.

## Derniers fac-similés disponibles de Kosmoglott

Les 27 fascicules numérisés de 1922 à 1926 ont un lecteur. Les deux notices sans exemplaire, A 13 et A 15, restent dans le catalogue. La prochaine étape éditoriale est la relecture des transcriptions provisoires à partir des fac-similés.
