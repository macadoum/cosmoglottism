# Publier Cosmoglotta

[GitHub](https://github.com/macadoum/cosmoglottism) reçoit les modifications sur **`main`**. [Le site public](https://cosmoglottism.netlify.app/) utilise une procédure distincte qui préserve les médias en production.

## 1. Vérifier et pousser sur GitHub

Depuis le dépôt complet, vérifier la branche et l’état de travail. Comparer les changements à `origin/main` après récupération. En cas de divergence, intégrer les modifications distantes avant de poursuivre, sans écraser un travail local.

~~~powershell
Set-Location C:\ProjetIA\Cosmoglotta
git status -sb
git fetch origin main
git rev-list --left-right --count origin/main...HEAD
git diff --check
~~~

Le premier nombre indique les commits propres à la branche distante. Sélectionner les fichiers concernés, vérifier `git diff --cached --check` et `git diff --cached`, puis créer le commit après les [contrôles adaptés](docs/maintenance.md#choisir-les-contrôles). Pousser et comparer les deux empreintes.

~~~powershell
git push origin main
git rev-parse HEAD
git ls-remote origin refs/heads/main
~~~

**Documentation ou outillage sans effet sur le site** — terminer après vérification sur GitHub. Les documents de la racine et de `docs/` ne sont pas des pages du site. Les relevés d’import sous `sources/` font partie des sources éditoriales et sont soumis aux contrôles de génération.

## 2. Publier une modification du site

Si un déploiement Git a déjà démarré, suivre celui-ci jusqu’à son activation et contrôler le site servi. Le script refuse un projet Netlify lié à Git afin d’éviter une double publication.

En l’absence de déploiement Git, utiliser [publier.ps1](publier.ps1) sur la branche locale `main`, propre et au même commit que `origin/main` sur GitHub. [Le contrôle de révision](scripts/publish.py) vérifie le dépôt et interroge directement la branche distante. Le script ne pousse aucun commit.

~~~powershell
.\publier.ps1 --dry-run
.\publier.ps1 --prod
~~~

La simulation est facultative. Elle lit la production et peut mettre à jour le cache local. La commande de production s’arrête si le manifeste est identique. Pour examiner un renommage, vérifier les liens calculés et confirmer chaque ancienne sortie à retirer avec `--remove /ancien/index.html`. Les entrées obsolètes de Pagefind et les anciennes feuilles de style à empreinte font l’objet d’un traitement automatique.

**Ne jamais déployer directement `_site`.** La sortie locale peut être incomplète. Ne pas envoyer le bundle ni lancer une reconstruction des médias pour une correction ordinaire.

## 3. Contrôler le résultat

Le client [netlify_digest.py](scripts/netlify_digest.py) vérifie le projet `cosmoglottism` (équipe `finkiki`, identifiant `76a640f1-20c4-41bc-9a6b-bfe683375311`). Il lit [l’inventaire distant](https://open-api.netlify.com/#tag/file/operation/listDeployFiles) et utilise [l’envoi par empreintes](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/#file-digest-method). Le manifeste complet conserve les fichiers non touchés. Seuls les contenus demandés par Netlify sont transférés.

- Confirmer l’identifiant du déploiement actif et le SHA associé à son titre. Vérifier les chemins et empreintes de l’inventaire distant.
- Vérifier les URL modifiées sur le domaine public. Le script contrôle aussi les lecteurs A 1 et B 105, le chapitre 2 de *Salute, Jonathan!*, la recherche du livre, Pagefind et le JavaScript commun.
- Selon le changement, tester le sommaire, les liens profonds, le passage entre texte et image, les écrans étroits et les résultats de recherche.

## Environnement et données à conserver

- Utiliser Git, Node.js 22, les dépendances du verrou npm, PHP compatible avec le PHAR du projet et Python 3.12. Exécuter `npm ci` si nécessaire. Les variables `PYTHON_BIN` et `PHP_BIN` permettent de choisir les exécutables. Au besoin, lancer `powershell -NoProfile -File .\publier.ps1 --dry-run`.
- Le client utilise `NETLIFY_AUTH_TOKEN` si fourni par le gestionnaire de secrets, sinon la session de la CLI Netlify. En cas de 404, vérifier le compte et l’accès à l’équipe avec `npx netlify-cli status`. Utiliser `npx netlify-cli switch` ou `npx netlify-cli login --new` si nécessaire. Ne jamais copier de jeton dans le dépôt, les rapports ou les commandes versionnées.
- Conserver `C:\Users\Hugo\Documents\ChatGPT\interlingue\netlify-bundle` ou définir `COSMO_BUNDLE`. L’assemblage texte utilise `readers.tar.gz`, export source vérifié des lecteurs A et B avant regroupement des articles. Ne jamais lui substituer un export déjà corrigé.
- Le cache privé `.cache/publication/` reste hors Git et hors sortie publique. [assemble.py](scripts/assemble.py) prépare les sources dans un répertoire isolé. Le script choisit entre ressources statiques, assemblage Cecil et mise à jour des index. Il compare séparément les entrées de Pagefind et des recherches spécifiques.
- Pour la référence manuelle initiale `6b30c3e61001f9225cd13a68` sans `commit_ref`, la correspondance est documentée avec la révision `bc0106ad3701c568e6c97669fdc638f873960f45`, le bundle et les empreintes témoins. Les publications suivantes indiquent la révision et l’empreinte du manifeste dans leur titre. Vérifier indépendamment toute référence externe inconnue.

## Protection des fichiers

Le client protège les médias, les règles `_headers` et `_redirects` et la configuration réservée. L’option `--remove` ne permet pas de contourner ces protections.

| Import | Manifeste vérifié |
| --- | --- |
| Éditions Narod | [84 fichiers](sources/narod/medias.json), dont le ZIP de lecture. Le ZIP des sources originales reste dans Git. |
| Cosmoglotta 309, 318 et 319 | [54 fichiers](sources/periodica_medias.json), soit trois originaux, 24 vues, 24 aperçus et trois vignettes. |

Les médias de chaque import sont contrôlés par empreinte. Une fois publiés, leur remplacement ou leur retrait est bloqué. Pour une nouvelle collection, vérifier le périmètre et les protections avant l’envoi.

## Reprendre après une interruption

1. Vérifier que le processus précédent est arrêté. Conserver `pending.json` pour la production et `essai.json` pour le brouillon dans `.cache/publication/`. Si le verrou `en-cours` subsiste, retirer uniquement ce répertoire vide après vérification.
2. Si la réponse à la création du déploiement est incertaine, vérifier son titre et son état sur Netlify. Ne pas effacer le journal ni lancer une publication concurrente.
3. Reprendre la même commande depuis la même révision. Contrôler l’inventaire, les empreintes, le déploiement actif et les URL avant de considérer la publication terminée.

## Tester la procédure

`python scripts/test_publish.py` exécute les tests hors ligne, dont le contrôle de `main`, la protection des médias et la reprise du journal sous Windows.

`.\publier.ps1 --test` **crée un brouillon public** et exige l’absence de changements publics en attente. Il insère des témoins temporaires dans le JavaScript et le chapitre 2, puis contrôle la recherche et les lecteurs. Conserver `essai.json` pour une reprise. Ne jamais promouvoir ce brouillon.

## Reconstruction exceptionnelle

Uniquement sur demande de reconstruction des médias, depuis Linux ou WSL avec Bash, Python 3.12, pip, Node, PHP, curl, tar et le bundle disponible, exécuter depuis le dépôt complet propre synchronisé avec GitHub.

~~~bash
COSMO_BUNDLE=/mnt/c/Users/Hugo/Documents/ChatGPT/interlingue/netlify-bundle python3 scripts/publish.py --rebuild
~~~

Le script reprend `publish.sh` dans un répertoire neuf et utilise la révision vérifiée. Il produit `.cache/publication/complet-<commit>` localement, sans mise en ligne. Toute publication exceptionnelle demande une nouvelle référence vérifiée.

## Li aventures de Victor

La démo sous /games/victor/ est construite dans le dépôt privé macadoum/victor-adventures. Depuis ce dépôt, exécuter npm ci, npm test puis node scripts/sync.mjs C:/ProjetIA/Cosmoglotta. Contrôler les huit fichiers sous static/games/victor/. Les quatre archives victor-01.zip à victor-04.zip contiennent chacune un seul album. Le fichier victor.zip contient la collection. Leurs empreintes figurent dans service-worker.js. Le menu de Cecil renvoie à la rubrique Ludes. Actualiser les séries, saisons et épisodes dans pages/ludes.md. Laisser upcoming à true pour tout épisode à venir. Vérifier la concordance du ZIP avec le HTML via scripts/test_publish.py. La procédure de publication habituelle transfère ces fichiers statiques sans modifier les médias des collections. Tester la portée du service worker, les entrées directes /games/victor/#01 à #04 et les cinq ZIP après publication.
