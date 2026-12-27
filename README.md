# Cosmoglotta — Archives numériques

Archives historiques de la revue en Occidental-Interlingue, de 1922 à 1950. Le catalogue couvre les 148 fascicules de la série A, de *Kosmoglott* à *Cosmoglotta*, et les 99 premiers fascicules de la série B. Il signale les transcriptions partielles, les éditions en fac-similé seul et les deux notices d’A 13 et A 15 dont les sources restent à trouver. Les [notices des B 100 à B 107](https://cosmoglottism.netlify.app/serie-b-1949-1950/) recensent les huit fascicules de 1949–1950 dont le lecteur intégré présente des extraits en fac-similé sans transcription.

[Consulter l’édition en ligne](https://cosmoglottism.netlify.app/).

## Cosmoglotta moderne et IE-Munde

Les deux collections disposent d’une chronologie illustrée par année, d’une recherche dédiée et du lecteur commun. Le menu Revúes permet de passer d’une collection à l’autre. Les identifiants de série `M` et `I` désignent [Cosmoglotta moderne](https://cosmoglottism.netlify.app/cosmoglotta-modern/) et [IE-Munde](https://cosmoglottism.netlify.app/ie-munde/). Le tableau des publications historiques conserve son périmètre.

La compilation habituelle utilise les données et les images versionnées. Pour refaire l’import hors de la compilation, les 23 PDF sont décrits dans [sources/periodica.json](sources/periodica.json). Les liens d’origine, les dates et les exceptions figurent dans [le relevé de collation](sources/annotations/periodica.md). Les commandes suivantes partent de la racine du dépôt. Elles demandent les dépendances Python de requirements.txt et, pour le seul n° 334, le moteur OCR de Windows. La récupération contrôle les empreintes des PDF et préserve le cache existant. Les positions des articles sont définies dans l’importeur et les transcriptions dans les PDF ou le cache OCR. Les corrections doivent être reportées à ces sources avant toute régénération.

```powershell
python scripts/cache_periodica.py
python scripts/render_periodica.py sources/cache/periodica .
.\scripts\ocr_helvetia.ps1 -id cm334 -Cache (Resolve-Path sources/cache/periodica).Path
python scripts/import_periodica.py
npm run build
python scripts/validate_periodica.py
```

Le contrôle interactif `node scripts/test_periodica.mjs` attend un serveur local sur le port 8314 ou une adresse fournie par `COSMOGLOTTA_URL`.

## Helvetia et Svissia

La [chronologie illustrée](https://cosmoglottism.netlify.app/helvetia/) regroupe 34 fascicules par année, avec son propre champ de recherche. Le filtre `serie=H` recouvre les deux titres. Le tableau annuel et le catalogue historique restent réservés aux séries A et B. Les fac-similés utilisent le même lecteur. Dans les passages sans transcription de référence, une entrée du sommaire correspond à une vue OCR provisoire.

Les données et les images WebP sont versionnées. La compilation courante ne demande ni connexion à PBworks ni moteur OCR. Pour reconstituer les sources manquantes sous Windows avec Python, Pillow et lxml, puis régénérer les données à partir du cache local, utiliser les commandes ci-dessous. Sauvegarder les éventuelles corrections et vérifier tout changement des pages sources avant réimport, car les repères éditoriaux dépendent de leur ordre.

```powershell
python scripts/cache_helvetia.py
Get-ChildItem sources/cache/helvetia/scans -Directory | ForEach-Object { .\scripts\ocr_helvetia.ps1 -id $_.Name }
python scripts/import_helvetia.py
npm run build
python scripts/validate_helvetia.py
```

Avec le serveur local lancé, `node scripts/test_helvetia.mjs` contrôle également les filtres, les liens profonds et le passage entre les deux lectures.

## Consulter la version locale

Le dossier `_site` contient le site statique construit. Depuis la racine du projet, servir ce dossier en HTTP pour utiliser aussi la recherche.

```powershell
node scripts/serve.mjs 8314
```

Ouvrir [Cosmoglotta en local](http://127.0.0.1:8314/). Le serveur écoute sur la boucle locale.

Les numéros disponibles s’ouvrent dans le fac-similé interactif. Les onglets `Facsimile` et `Letura continuat` permettent de changer de vue. Les liens vers le texte utilisent `?letura=continuat`. Le passage courant est retrouvé grâce aux correspondances de `lectura/<id>/reading.json`. Pour les publications sans transcription, la lecture continue affiche les scans à la suite.

La lune et le soleil alternent entre les modes clair et sombre. Le navigateur conserve ce choix, la disposition des pages et l’affichage des zones. Le signet actif mémorise pour chaque numéro la page, le supplément, l’article, le zoom et la position. Le désactiver efface les positions de ce navigateur. Un lien précis reste prioritaire. Ces fonctions utilisent le stockage local, sans compte.

Les extraits de recherche ouvrent l’occurrence correspondante et la surlignent dans le numéro. Dans la version avec lecteur intégré, le lien `Facsimile` de chaque extrait ouvre l’article sur le scan, y compris dans les suppléments. La page est choisie d’après les repères de transcription ou la vue OCR, à défaut d’après la première zone connue de l’article. Quand aucune zone n’est disponible, `Sin zone` signale que seul le texte est mis en évidence.

La page `/sercha/` recherche un mot ou une expression sans distinction de casse ni d’accents. Elle classe les numéros par nombre d’occurrences décroissant, puis par date, et en affiche dix par page. Les filtres de série, d’année et de provenance du texte se combinent. Dans un numéro mixte, le dernier filtre s’applique à chaque passage. Les scans sans texte ne sont pas interrogeables. L’adresse conserve la recherche, par exemple `/sercha/?q=Occidental&serie=A&annu=1926&textu=ocr`.

Après Pagefind, `scripts/search-index.mjs` extrait le texte des éditions avec LinkeDOM et produit un fichier `_site/sercha/AAAA.json` par année. Le décompte et le surlignage partagent les règles de `static/js/matches.js`. Pour tester la pagination et les liens avec Playwright et Chromium, lancer `node scripts/test_search.mjs` pendant que le site est servi. La variable `COSMOGLOTTA_URL` permet de viser une autre adresse que `http://127.0.0.1:8314/`.

## Explorer les archives

- [Fascicules de 1922 à 1950](/#numeros) — la vue chronologique pagine par groupes de trois années et conserve 1940 comme repère sans fascicule. Les tris par série et par numéro affichent douze fiches par page. Les filtres sont partageables, par exemple `/?serie=B&annu=1935#numeros`. Sans JavaScript, toutes les années se suivent. Dans la version intégrée, la compilation génère `data/archive_views.json` à partir de la première vue de chaque lecteur. Le catalogue seul utilise les illustrations disponibles. Le test `node scripts/test_archive.mjs` parcourt la chronologie et les liens de lecture.

- [Tableau annuel](/annus/) — le mois de départ vient de la date du catalogue, le dernier mois de la période imprimée. Chaque fascicule double répond aux deux numéros. Les notices A 13 et A 15 sont marquées d’un astérisque. Les deux B de septembre 1941 restent distincts.
- [Chronologie](/cronologie/) — chaque année de `data/cronologie.json` renvoie à une source de la revue. Les colonnes comptent les fiches par année de couverture, y compris les notices. A 128 est classé en 1939 bien que sa distribution ait été retardée jusque début 1940, comme le précise B 26.
- [Auteurs et signatures](/autores/) — le relevé partiel combine `pilot/a*/authors.json` et une sélection de signatures de la série B dans `sources/signatures-b.json`. Un renvoi indique une contribution dans la rubrique et peut concerner un traducteur ou une lettre. Les noms et les initiales restent visibles tels que relevés. Les notices de `sources/persones.json` citent leur source et réemploient les portraits déjà crédités dans les numéros.

Pour actualiser l’index après une modification de ces données, lancer `python scripts/index_authors.py` depuis la racine, puis `npm run build`. Le script utilise les lecteurs précédemment compilés dans `_site/lectura` pour les titres propres aux fac-similés. Un autre répertoire de lecteurs peut être fourni en argument. L’index généré `data/autores.json` est versionné pour permettre la compilation du catalogue seul. Les 8 dernières publications B et les liens vers les lecteurs apparaissent dans la version qui inclut `data/readers.json` et `static/lectura`.

Le test `node scripts/test_reading.mjs` vérifie les deux vues et la reprise sur le site intégré. Le test `node scripts/test_guides.mjs` utilise Playwright et la même variable `COSMOGLOTTA_URL` que le test de recherche. Un chemin de dossier en argument active les captures.

## Règle typographique

La lecture continue utilise Georgia avec Source Serif Pro en secours. La colonne s’adapte à la largeur de l’écran.

Le gras distingue les titres et les mises en relief déjà présentes dans la transcription. Les lignes introduites par un tiret simple ont un retrait suspendu. Les signatures et mentions de provenance reconnues sont en italique. Les suites de tirets qui servent de séparateurs deviennent des filets. Ces règles sont appliquées à l’import et par la feuille de style commune. Le texte éditorial conserve son empreinte.

Le sommaire indique l’article en cours. Les repères de page et les sources restent accessibles en lecture continue.

## Construire

La compilation utilise Node.js, npm et PHP 8.3 ou ultérieur avec `fileinfo`, `gd` et `mbstring`. Sur Windows, `PHP_BIN` peut contenir le chemin de `php.exe`. Le catalogue (`npm run build`) et les lecteurs (`node pilot/build.mjs`) utilisent Cecil 9.39.0. Le module commun [scripts/cecil.mjs](scripts/cecil.mjs) vérifie le SHA-256 de `cecil.phar` et télécharge la version indiquée si le fichier manque ou diffère. Pagefind 1.6.0 est verrouillé par npm.

```powershell
npm ci
npm run build
```

Les transcriptions préparées et les médias Web figurent dans le dépôt. La compilation ordinaire utilise ces fichiers. Le cache des sources et les recadrages originaux sont conservés dans le dossier local et dans la sauvegarde. Le fichier `netlify.toml` indique la commande de compilation et le répertoire de publication `_site`.

## Restaurer et documenter un numéro

| Fichier ou dossier | Rôle |
|---|---|
| `sources/pilotes.json` | Identités, références bibliographiques et URL des sources |
| `sources/cache/` | Copies HTML, PDF, manifestes IIIF et vues JPEG |
| `sources/annotations/` | Sections, repères, corrections vérifiées et réserves |
| `sources/illustrations.json` | Recadrages normalisés et positions dans les transcriptions |
| `illustrations/originales/` | Recadrages PNG issus des scans, sans colorisation |
| `static/illustrationes/` | Recadrages WebP et légendes associées via le catalogue |
| `static/facsimiles/` | PDF d’Internet Archive et vues Web issues de l’API IIIF |
| `static/pagines/` | Dimensions des pages et coordonnées des images pour le contrôle éditorial |
| `pages/numeros/` | Éditions Markdown par série, année et numéro, avec composants HTML |
| `data/`, `CATALOGUE.json` | Inventaires générés pour Twig et le suivi |
| `layouts/`, `static/css/`, `static/js/` | Modèles Twig et interface en Interlingue |

```powershell
python -m pip install -r requirements.txt
python scripts/fetch_sources.py
python scripts/restore_images.py
python scripts/import_editions.py
python scripts/import_editions.py --check
npm run build
python scripts/validate.py
```

Les scripts réutilisent les téléchargements vérifiés. Les annotations sont rattachées à l’empreinte du HTML éditorial d’origine. Les positions des figures sont des indices de blocs et les recadrages sont exprimés relativement aux dimensions de la page. Les masques éventuels retirent du WebP les fragments voisins tout en gardant le PNG d’origine. La commande `python scripts/restore_images.py b1` régénère un seul numéro. Pour modifier un texte durablement, adapter les annotations et documenter la justification. L’import conserve les Markdown retouchés qui diffèrent de leur dernière génération enregistrée.

Pour les tests navigateur, installer Playwright et Chromium ou fournir `PLAYWRIGHT_MODULE` et `CHROMIUM_BIN`. Une fois le serveur local lancé, `node scripts/test_browser.mjs` écrit les captures et le résultat des contrôles dans `verification/local/`.

Lire [le suivi](PROGRESS.md) pour les limites de la restauration et [les sources](SOURCES.md) pour la provenance et les conditions de réutilisation.

## Salute, Jonathan!

Le [livre audio](https://cosmoglottism.netlify.app/salute-jonathan/) est accessible depuis l’accueil et le menu Biblioteca. Chaque chapitre possède sa propre URL. La recherche du livre est distincte de celle des périodiques et couvre le récit, le vocabulaire et les notes. Le navigateur conserve le dernier chapitre ouvert, la position audio par chapitre, la vitesse et le thème commun aux lecteurs. Le texte, les liens entre les chapitres et le lecteur audio natif fonctionnent aussi sans JavaScript.

La compilation utilise les fichiers versionnés. Pour reconstruire l’édition à partir du cache local, utiliser `python scripts/import_jonathan.py`, puis `npm run build`. Les fichiers générés sont `pages/salute-jonathan/capitul-*.md`, `data/jonathan.json`, `sources/jonathan.json` et les images de `static/jonathan/img/`. Voir [les notes de préparation](sources/annotations/jonathan.md).

Après compilation, `python scripts/validate_jonathan.py` contrôle les textes et médias. L’argument facultatif `sources/cache/jonathan` ajoute la comparaison des textes et légendes aux originaux. Pour le parcours interactif, lancer `node scripts/serve.mjs`, puis `node scripts/test_jonathan.mjs` avec Chromium et Playwright.

## Cosmoglotta après 1950

Les [numéros de 1951 à 1972](https://cosmoglottism.netlify.app/cosmoglotta-1951/) ont une chronologie séparée. Le n° 326 rejoint la collection moderne et [Cosmoglotta Comunité](https://cosmoglottism.netlify.app/cosmoglotta-comunite/) conserve sa propre numérotation. Les fichiers versionnés suffisent pour la compilation. Voir [les notes de collation](sources/annotations/continuation.md) pour les lacunes et le traitement des exemplaires en double.

Pour reproduire l’import, utiliser les dépendances de requirements.txt et, pour la seconde passe, tesserocr 2.13 et le modèle fra de tessdata_fast. La procédure sous Windows conserve le cache existant. Les modifications éditoriales passent par les fichiers de sources/annotations.

```powershell
$cache = Join-Path (Get-Location) 'sources/cache/continuation'
python scripts/cache_continuation.py
python scripts/render_continuation.py $cache .
Get-ChildItem "$cache/scans" -Directory | ForEach-Object {
  powershell.exe -NoProfile -File scripts/ocr_helvetia.ps1 -id $_.Name -Cache $cache
}
python scripts/ocr_continuation.py $cache $env:TESSDATA_PREFIX
python scripts/import_continuation.py
npm run build
python scripts/validate_periodica.py
```

Le contrôle interactif `node scripts/test_continuation.mjs` utilise le serveur du projet ou l’adresse définie par COSMOGLOTTA_URL.

## Libres e documentes

La [bibliothèque](https://cosmoglottism.netlify.app/biblioteca/) regroupe 74 ouvrages, brochures, lettres et documents autour de sept thèmes. Les 69 fac-similés sont complétés par [six éditions numériques Ne Alinome](https://cosmoglottism.netlify.app/biblioteca/?q=Ne%20Alinome), dont deux nouveaux titres, et [trois PDF de la sélection IE-Munde](https://cosmoglottism.netlify.app/biblioteca/?q=Textus%20in%20Interlingue). Les liens de téléchargement sont conservés dans `data/ne_alinome.json` et `data/ie_munde_libres.json`. La rubrique Revúes donne accès aux 37 numéros de la collection occidental-lang et au [n° 317 de Cosmoglotta](https://cosmoglottism.netlify.app/cosmoglotta-modern/#annu-2014) en PDF. La recherche d’un mot ou d’une phrase interroge le texte et les notices. La recherche dans les périodiques reste distincte.

L’installation ordinaire utilise les données et les images versionnées. Pour refaire l’import depuis les originaux, travailler à la racine du dépôt sous Windows avec les dépendances Python du projet, tesserocr 2.13 et le modèle fra de tessdata_fast. Conserver les corrections dans [les annotations](sources/annotations/biblioteca.json) et [le relevé des orientations](sources/annotations/biblioteca_rotation.json).

```powershell
$cache = Join-Path (Get-Location) 'sources/cache/biblioteca'
python scripts/cache_biblioteca.py $cache
python scripts/render_biblioteca.py $cache .
Get-ChildItem "$cache/scans" -Directory | ForEach-Object {
  powershell.exe -NoProfile -File scripts/ocr_helvetia.ps1 -id $_.Name -Cache $cache
}
python scripts/ocr_biblioteca.py $cache $env:TESSDATA_PREFIX
python scripts/import_biblioteca.py
npm run build
python scripts/validate_biblioteca.py
```

Le test interactif `node scripts/test_biblioteca.mjs` utilise le serveur du projet ou COSMOGLOTTA_URL.
