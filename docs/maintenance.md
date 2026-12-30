# Maintenance de Cosmoglotta

[Présentation](../README.md) · [Sources](../SOURCES.md) · [Travaux à poursuivre](TODO.md) · [Publication](../PUBLICATION.md)

## Portail et catalogue

- Déclarer les entrées de navigation dans le menu Cecil `menus.portal` de [cecil.yml](../cecil.yml). Le menu `main` auto-alimenté comprend aussi des index techniques de lecteurs. Le front matter YAML `card` fournit les cartes de l’accueil et des rubriques `revues` et `historie`. Pour les nouveautés, indiquer `added` (date d’intégration attestée) et éventuellement `news` sur la page concernée. Les premières entrées suivent les imports Git des 27 au 30 décembre 2026. Aucune date imprimée ou date du système de fichiers ne sert à ce classement. Reporter ces champs lors d’un nouvel import de la page.
- [Ludes](../pages/ludes.md) décrit les jeux, saisons et épisodes. `upcoming: true` affiche un titre sans lien. Conserver les identifiants texte et les chemins, y compris les zéros initiaux. Elm reste autonome.
- La première configuration Cecil désactivait la pagination globale alors que la page d’accueil filtrait les notices JSON dans le navigateur. Aucun motif historique plus précis n’est consigné. Dans le PHAR 9.39.0, `pages.generators` est une table de générateurs nommés. La clé `enabled: false` isolée ne désactivait pas les générateurs intégrés. Les sections et les pages par défaut fonctionnaient déjà. Les taxonomies et les corps externes inutilisés sont désactivés.
- `Pagination` traite les pages d’une section. Les numéros proviennent de plusieurs sections et tableaux JSON. [catalogue.mjs](../scripts/catalogue.mjs) adapte les sources dans les pages Markdown temporaires de `withPublicationPages`. Chaque année représentée reçoit un poids chronologique, une URL stable et ses notices. Seule [la section Cosmoglotta](../pages/cosmoglotta.md) active le paginator de six années. Les liens annuels utilisent `page.prev` et `page.next`. Pour les lectures continues transversales aux anciennes sections, `neighbours` suit la chronologie A puis la continuation et garde B séparée.
- Le catalogue réunit 247 notices de catalogue, huit B avec chemin dans facsimile_ocr, 28 G et 16 M dans continuation et periodica, 13 éditions Narod et le PDF cg317. Conserver les titres, périodes et numérotations. Les codes G et M restent internes. Les lecteurs fournissent les liens des douze suppléments associés. Le calendrier se fonde sur les mois explicitement nommés, jamais sur une date technique de tri.
- Les adresses de période servent encore les notes et les sources avec le même modèle. Les liens `/#numeros` et `?page=` sont traités dans le navigateur. Les anciens tris ne sont plus reproduits. Les trois vues sont disponibles sans script par boutons radio et CSS. Les filtres et la reprise locale nécessitent JavaScript. Les formats six ans et intégral évitent de multiplier les sections et pages de filtres.
- Contrôler une sortie intégrée avec `node scripts/test_archive.mjs` et `node scripts/test_guides.mjs`. Vérifier les lecteurs, les index et la publication selon les consignes ci-dessous.

## Contrôler les inventaires

Les chiffres ci-dessous décrivent des périmètres différents. Une vue correspond à une image du lecteur et peut contenir plusieurs pages imprimées.

| Contrôle | Origine et décompte |
| --- | --- |
| Catalogue historique | [CATALOGUE.json](../CATALOGUE.json) et [data/catalogue.json](../data/catalogue.json) décrivent les mêmes 247 fiches. Les huit B de 1949–1950 portent le total à 255 notices. |
| Lecteur historique | 253 numéros, auxquels s’ajoutent 12 suppléments dotés d’un onglet dans le catalogue des lecteurs. Les autres encarts sont inclus dans le fascicule. |
| [Recherche des périodiques](../scripts/search-index.mjs) | 146 A + 107 B + 34 H + 28 G + 25 M + 11 I + 3 C = 354 entrées sur 52 années. M réunit les 16 lecteurs modernes et les neuf textes web de Narod. |
| [Bibliothèque](../data/libres.json) | 69 fac-similés représentant 1 623 vues. Les éditions téléchargeables et liens externes complètent les notices. Le fichier `libres/search.json` indexe les 69 fac-similés par vue. |
| [Salute, Jonathan!](../data/jonathan.json) | 100 chapitres dans `jonathan/search.json`, 100 narrations et 429 emplacements pour 426 fichiers de dessin distincts. |

Sur une sortie intégrée à jour, vérifier le nombre d’entrées et de chemins distincts avec PowerShell.

~~~powershell
$index = Get-ChildItem _site/sercha -File -Filter '????.json' |
    Where-Object { $_.BaseName -match '^\d{4}$' }
$revues = foreach ($fichier in $index) {
    Get-Content -LiteralPath $fichier.FullName -Raw -Encoding utf8 | ConvertFrom-Json | ForEach-Object { $_ }
}
$index.Count
$revues | Group-Object series | Select-Object Name, Count
($revues.path | Sort-Object -Unique).Count
~~~

## Préparer une consultation locale

Exécuter les commandes depuis la racine du dépôt. Le projet utilise Node.js 22, npm, PHP 8.3 ou ultérieur avec `fileinfo`, `gd` et `mbstring`. Définir `PHP_BIN` si nécessaire. [Le lanceur Cecil](../scripts/cecil.mjs) vérifie le PHAR 9.39.0 et le récupère au besoin. Le verrou npm fixe Pagefind 1.6.0.

**Un clone seul ne contient pas les lecteurs historiques intégrés.** Leurs métadonnées (`data/readers.json`), les fichiers `static/lectura/` et les médias associés doivent être préparés ensemble. Le [script d’assemblage](../scripts/assemble.py) utilise l’export initial vérifié `readers.tar.gz` et l’inventaire distant pour les publications différentielles. Il ne fabrique pas une copie locale complète. Conserver l’export initial séparément des lecteurs déjà corrigés.

Pour consulter une sortie existante, lancer `node scripts/serve.mjs 8314` et ouvrir [le site local](http://127.0.0.1:8314/). Le serveur lit `_site`. Des médias ou des lecteurs peuvent manquer dans une ancienne sortie. La [procédure de reconstruction intégrale](../PUBLICATION.md#reconstruction-exceptionnelle) produit une sortie séparée.

Pour une compilation locale avec les lecteurs et médias déjà préparés, installer les dépendances si nécessaire, puis compiler. Utiliser un environnement de travail isolé pour éviter de mélanger des sorties de révisions différentes.

~~~powershell
npm ci
npm run build
node scripts/serve.mjs 8314
~~~

[La compilation](../scripts/build.mjs) sélectionne les couvertures, prépare les métadonnées, exécute Cecil, applique les regroupements et les relectures, puis génère les informations de découverte et les index. Elle réécrit notamment `data/archive_views.json` et `layouts/helvetia-controls.html.twig`. Le thème `themes/cosmoglotta-facsimile/` fournit toujours les commandes du lecteur.

## Repères dans le dépôt

| Emplacement | Rôle |
| --- | --- |
| `pages/` et `layouts/` | Pages Markdown, métadonnées et modèles Twig. Vérifier si la page provient d’un import avant de l’éditer. |
| `static/css/` et `static/js/` | Présentation et interactions communes. Les règles de recherche et de surlignage sont partagées dans [matches.js](../static/js/matches.js). |
| `themes/cosmoglotta-facsimile/` | Lecteur et commandes du fac-similé. Ce nom de dossier reste valable sur `main`. |
| `sources/annotations/` | Témoins, corrections sourcées et relevés des différentes passes de collation. |
| `data/` | Inventaires produits par les imports et fichiers éditoriaux maintenus séparément. Identifier le producteur du fichier avant de le modifier. |
| `_site/lectura/<id>/` | Dans la sortie intégrée, `issue.json` décrit les vues et articles, `zones.json` leurs positions, `tabs.json` les onglets et `reading.json` les correspondances avec le texte. |

## Corriger une édition

1. Repérer le texte source, l’identifiant du numéro, l’article, la vue et les anciennes ancres. Examiner les [passes de relecture](../SOURCES.md#état-des-transcriptions). Une correction appliquée au dernier stade peut remplacer le texte issu d’un import.
2. Corriger la source de la passe concernée et documenter la vérification. Vérifier les fichiers modifiés avant tout réimport. Les annotations historiques sont rattachées à l’empreinte du HTML d’origine.
3. Vérifier le texte continu, la zone correspondante sur le scan, le sommaire, les notes et les résultats de recherche. Pour une occurrence sans zone, contrôler le lien vers le texte.
4. Suivre la [procédure de publication](../PUBLICATION.md) pour livrer la modification.

### Typographie et mise en page

La lecture continue utilise une colonne adaptable. Les tirets simples en tête de ligne ont un retrait suspendu et les séparateurs deviennent des filets. Préserver les emphases attestées, les signatures et les mentions de provenance. Raccorder les colonnes d’un texte suivi. Garder les traductions, tableaux et comparaisons en regard quand leur alignement facilite la lecture. Les [exemples commentés](../sources/annotations/presentation-comparaisons.md) précisent les exceptions.

### Imports par collection

Les commandes ci-dessous servent à reconstruire des données, uniquement si les sources ou la méthode changent. Elles peuvent réécrire des fichiers versionnés. Préserver les caches, les corrections locales et les originaux. Installer les dépendances de base avec `python -m pip install -r requirements.txt`. Les traitements OCR nécessitent des outils supplémentaires.

#### Séries A et B

- [sources/pilotes.json](../sources/pilotes.json) décrit les sources. `scripts/fetch_sources.py` complète le cache. Pour un recadrage, modifier [sources/illustrations.json](../sources/illustrations.json) et exécuter par exemple `python scripts/restore_images.py b1`. Les coordonnées sont relatives à la page, les positions dans le texte correspondent aux blocs.
- Conserver les PNG originaux dans `illustrations/originales/` et contrôler les WebP de `static/illustrationes/`. Les repères de page figurent dans `static/pagines/`. L’import `python scripts/import_editions.py` produit le catalogue et les pages de `pages/numeros/`. Examiner les divergences avec `python scripts/import_editions.py --check`.
- Pour les n° 1 à 32 disponibles, modifier [les relevés de Kosmoglott](../sources/annotations/kosmoglott/README.md), puis lancer `python scripts/import_kosmoglott.py`. Ajouter `--check --verify-pdf` pour contrôler avec les PDF en cache.
- Les regroupements et les anciennes ancres passent par [review-readers.mjs](../scripts/review-readers.mjs). Les corrections des suppléments et des éditions relues sont décrites dans les [notes éditoriales](../SOURCES.md#état-des-transcriptions).
- Les signatures historiques proviennent notamment de `pilot/a*/authors.json` et [signatures-b.json](../sources/signatures-b.json). Pour les notices, consulter [persones.json](../sources/persones.json). Lancer `python scripts/index_authors.py` avec les lecteurs intégrés dans `_site/lectura` ou fournir leur répertoire en argument. Examiner le résultat dans `data/autores.json` avant compilation.

#### Autres collections

| Corpus | Source à consulter et commande ciblée |
| --- | --- |
| Svissia et Helvetia | [Annotations par numéro](../sources/annotations/helvetia/). `python scripts/import_helvetia.py` appelle `review_helvetia.py`. |
| 1951–1972, n° 326 et Comunité | [Plans d’articles et corrections](../sources/annotations/continuation.md). `python scripts/import_continuation.py`. |
| Cosmoglotta moderne et IE-Munde | [Collation](../sources/annotations/periodica.md). `python scripts/import_periodica.py` intègre les 23 entrées initiales puis appelle l’import des trois PDF complémentaires. Pour les seuls n° 309, 318 et 319, utiliser `python scripts/import_modern_pdf.py`. |
| Narod | [Inventaire](../sources/narod/inventaire.json). `python scripts/import_narod.py` requiert aussi `pypdf` et reconstruit notamment les PDF et le ZIP public. |
| Bibliothèque | [Notices](../sources/annotations/biblioteca.json) et [orientations des vues](../sources/annotations/biblioteca_rotation.json). `python scripts/import_biblioteca.py`. Contrôler aussi les relectures appliquées après l’import. |
| Salute, Jonathan! | `python scripts/import_jonathan.py` utilise le cache local. Les [dessins de l’édition](../data/jonathan_drawings.json) sont gérés séparément. Préserver les légendes, les fichiers audio et les crédits. |

#### Reconstituer les caches de reconnaissance

Conserver le cache existant. Les exemples ci-dessous reprennent les étapes de préparation sous Windows pour une reconstruction demandée. Choisir uniquement le corpus concerné. Les deux derniers traitements utilisent aussi `tesserocr` 2.13 et le modèle français de `tessdata_fast`. Définir `TESSDATA_PREFIX` pour les données du moteur. Une fois les entrées préparées, utiliser l’import du tableau ci-dessus.

**Périodiques modernes et IE-Munde**

~~~powershell
python scripts/cache_periodica.py
python scripts/render_periodica.py sources/cache/periodica .
.\scripts\ocr_helvetia.ps1 -id cm334 -Cache (Resolve-Path sources/cache/periodica).Path
~~~

**Svissia et Helvetia**

~~~powershell
python scripts/cache_helvetia.py
Get-ChildItem sources/cache/helvetia/scans -Directory | ForEach-Object { .\scripts\ocr_helvetia.ps1 -id $_.Name }
~~~

**Série 1951–1972, n° 326 et Comunité**

~~~powershell
$cache = Join-Path (Get-Location) 'sources/cache/continuation'
python scripts/cache_continuation.py
python scripts/render_continuation.py $cache .
Get-ChildItem "$cache/scans" -Directory | ForEach-Object {
  powershell.exe -NoProfile -File scripts/ocr_helvetia.ps1 -id $_.Name -Cache $cache
}
python scripts/ocr_continuation.py $cache $env:TESSDATA_PREFIX
~~~

**Bibliothèque**

~~~powershell
$cache = Join-Path (Get-Location) 'sources/cache/biblioteca'
python scripts/cache_biblioteca.py $cache
python scripts/render_biblioteca.py $cache .
Get-ChildItem "$cache/scans" -Directory | ForEach-Object {
  powershell.exe -NoProfile -File scripts/ocr_helvetia.ps1 -id $_.Name -Cache $cache
}
python scripts/ocr_biblioteca.py $cache $env:TESSDATA_PREFIX
~~~

## Choisir les contrôles

| Modification | Contrôle adapté |
| --- | --- |
| Documentation | Vérifier les liens relatifs, les noms de fichiers, les chiffres et `git diff --check`. |
| Outillage de publication | `python scripts/test_publish.py` fonctionne hors ligne. |
| Structure des lecteurs historiques intégrés | `node scripts/check_readers.mjs` sur la sortie complète. |
| Périodiques et bibliothèque | Après compilation intégrée, utiliser selon le corpus `python scripts/validate_helvetia.py`, `python scripts/validate_periodica.py` ou `python scripts/validate_biblioteca.py`. |
| Livre audio | `python scripts/validate_jonathan.py`. Ajouter `sources/cache/jonathan` en argument pour comparer aux textes et légendes d’origine. |
| Adresses et métadonnées | `python scripts/validate_publication.py` sur une sortie comprenant les médias. Vérifier les URL canoniques, le sitemap et le lien vers le passage. |

Les tests navigateur utilisent Playwright et Chromium. Selon le poste, définir `PLAYWRIGHT_MODULE` et `CHROMIUM_BIN`. Démarrer le serveur local dans une autre console ou définir `COSMOGLOTTA_URL` pour les tests qui l’acceptent. Choisir le scénario concerné, par exemple `node scripts/test_search.mjs`, `node scripts/test_reading.mjs` ou `node scripts/test_jonathan.mjs`. Les autres parcours sont dans [scripts/](../scripts/).

Le texte de référence est celui des pages HTML canoniques. Les pages du lecteur interactif ont un rôle complémentaire. [seo.mjs](../scripts/seo.mjs) vérifie les entrées du sitemap et produit `llms.txt`. L’accessibilité d’une URL ne garantit pas son indexation par un moteur.
