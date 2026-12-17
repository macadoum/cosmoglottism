# Cosmoglotta en fac-similé

## Pilote local

Branche `cosmoglotta-facsimile`, issue A 38, janvier–février 1927. Le lecteur statique occupe la racine du site pilote. Les autres numéros du sélecteur ouvrent l’archive publique existante. Aucune autre édition n’est importée dans le pilote.

- `themes/cosmoglotta-facsimile/` contient les modèles Twig et les ressources du lecteur.
- `pilot/build.mjs` assemble dans `pilot/.local/` un projet Cecil autonome avec `pilot/cecil.yml`. Il reprend la page Markdown d’A 38, encadre le préambule dans une section et utilise le rendu HTML de Cecil. La sortie est `pilot/.local/_site/`.
- `pilot/import.py` contrôle le PDF contre le catalogue, rend les vues WebP dans le cache local et prépare les fichiers JSON. Les images du panneau viennent de `static/illustrationes/a38/`.
- Le catalogue et les sources éditoriales d’origine restent dans leurs emplacements habituels. La compilation de production ne sélectionne pas le nouveau thème.

## Reprendre sur ce poste

Depuis la racine du dépôt, après arrêt du serveur sur le port 8338 si nécessaire, avec le PHAR local du projet, Node, PHP et les dépendances Python de `requirements.txt` disponibles.

```powershell
$deps = "$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies"
$env:PYTHON_BIN = "$deps\python\python.exe"
$env:PHP_BIN = "$HOME\Documents\Codex\2026-09-04\cr-e-un-site-avec-le\work\tools\php\php.exe"
node pilot/build.mjs --serve
```

[Accueil local](http://127.0.0.1:8338/) · [Article bilingue](http://127.0.0.1:8338/#art-6) · [Annonce illustrée](http://127.0.0.1:8338/#art-181) · [Supplément](http://127.0.0.1:8338/#p-17).

Pour recompiler sans lancer de serveur, omettre `--serve`. Pour servir seulement la dernière compilation, depuis `pilot/.local`, lancer `node ../../scripts/serve.mjs 8338`. Le serveur écoute sur la boucle locale.

Pour reproduire les tests, garder le serveur actif et lancer dans un autre terminal depuis la racine, avec le site classique déjà construit dans `_site` et le port 18338 libre.

```powershell
$env:PLAYWRIGHT_MODULE = "$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules\playwright"
$env:CHROMIUM_BIN = (Get-ChildItem "$env:LOCALAPPDATA\ms-playwright" -Filter chrome.exe -Recurse | Select-Object -First 1).FullName
node pilot/test.mjs
```

## Contrat de données v1

- `issue.json` reprend identité, série, date de classement, période publiée, liens, empreinte et réserves du catalogue. Chaque page contient identifiant de vue, dimensions originales, fichier local, source et indicateur de supplément. Les vues 17 à 24 correspondent aux folios 1 à 8 du supplément.
- Chaque entrée de lecture possède un identifiant unique dans le numéro, un type, un titre du sommaire, une liste d’auteurs et la clé de sa section HTML. `front` désigne le bandeau. Les 16 identifiants `art-…` viennent de la transcription préparée. Les conserver même si un import change les numéros de blocs. Les signatures sont relevées dans `pilot/a38/authors.json` sans développer les initiales.
- `pilot/a38/zones.json` est le fichier maître des tracés. Les champs `issue` et `pdf_sha1` identifient la source. Une zone relie `page` et `article` à une liste ordonnée de sommets `[x,y]`. L’origine est le coin supérieur gauche de la vue entière, chaque axe allant de 0 à 1000. Le polygone se ferme automatiquement. Répéter la clé de l’article pour chaque colonne, bloc ou page. `draft` désigne un tracé provisoire, `reviewed` une relecture et `validated` une validation explicite.
- L’URL du numéro suivie de `#art-82` ouvre le début d’un article. `#art-82/p-8` restaure une vue précise. Les autres thèmes peuvent reprendre ces clés et les JSON indépendamment des contrôles du lecteur.
- Les prochaines étapes sont ordonnées dans [TODO.md](TODO.md).

## Publication séparée du lecteur dans le site classique

Après compilation locale du pilote, exporter la branche dans un répertoire neuf avec git archive. Depuis le dépôt de travail, lancer `node pilot/export.mjs CHEMIN_EXPORT`. Le script ajoute les fichiers statiques à `static/lectura/a38/` dans cette copie. L’archive fournit les polices et illustrations. Construire ensuite cette copie avec la configuration Netlify habituelle. Le lecteur est disponible sous `/lectura/a38/` sans changement de thème à la racine. Une publication ultérieure du site depuis main seul omettrait le pilote.
