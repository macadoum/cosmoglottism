# Publier Cosmoglotta

Depuis PowerShell à la racine du dépôt complet, utiliser une révision validée et poussée sur `main`, seule branche de publication de macadoum/cosmoglottism.

~~~powershell
Set-Location C:\ProjetIA\Cosmoglotta
.\publier.ps1 --dry-run
.\publier.ps1 --prod
~~~

La première commande simule sans écriture distante. Pour une correction ordinaire déjà vérifiée, passer directement à la seconde. Elle s'arrête sans créer de déploiement si le site reste identique. Un changement de fichier non validé ne fait jamais partie de la publication. Le script compare HEAD au commit distant et refuse les changements locaux. Il ne pousse rien sur GitHub.

## Accès et installation

- Utiliser Git, Node 22 avec les dépendances du verrou npm, PHP compatible avec le PHAR Cecil du projet et Python 3.12. Exécuter `npm ci` uniquement si les dépendances manquent ou changent. Le lanceur retrouve Python et PHP sur ce poste. Les variables PYTHON_BIN et PHP_BIN permettent de choisir d'autres chemins.
- La CLI doit avoir accès à cosmoglottism, équipe finkiki. En cas de 404, vérifier le compte avec `npx netlify-cli status` puis `npx netlify-cli login --new` ou `npx netlify-cli switch`. Une variable NETLIFY_AUTH_TOKEN fournie par le gestionnaire de secrets est prioritaire. Ne jamais coller le jeton dans le dépôt, un rapport ou une commande versionnée.
- Conserver le bundle local C:\Users\Hugo\Documents\ChatGPT\interlingue\netlify-bundle ou définir COSMO_BUNDLE. Pour le texte, seul readers.tar.gz est nécessaire. C'est l'export source vérifié des lecteurs A et B, antérieur au regroupement des articles. Il ne faut pas substituer les pages finales déjà transformées à cette archive.
- Les commandes PowerShell peuvent être lancées avec `powershell -NoProfile -File .\publier.ps1 --dry-run` si nécessaire.

## Garanties et limites

L'outil lit la production du site 76a640f1-20c4-41bc-9a6b-bfe683375311 et vérifie l'absence de dépôt lié. Si un dépôt est lié, suivre le déploiement Git. Ne pas lancer deux publications.

La première référence manuelle 6b30c3e61001f9225cd13a68 ne fournit pas de commit_ref. Le bundle, la révision bc0106ad3701c568e6c97669fdc638f873960f45 et les empreintes des fichiers témoins documentent la correspondance. Les déploiements suivants portent la révision et l'empreinte du manifeste dans leur titre. Tout déploiement externe inconnu nécessite une nouvelle vérification indépendante.

Le cache privé .cache/publication reste hors Git et hors sortie. L'outil reconstruit un cache absent par inventaire du déploiement et du site, lecture de sept pages HTML pour les couvertures et correspondance des chemins de vignettes Jonathan. Aucune lecture des images. Au premier changement éditorial, il compare deux assemblages texte isolés avec Cecil. Les suivants réutilisent le modèle des sorties précédentes. Les fichiers non gérés restent dans le manifeste. Le site local _site est incomplet, ne jamais le déployer.

Les scripts JS directs et les ressources fixes du lecteur suivent la voie courte. Les feuilles regroupées, matches.js, les gabarits et les textes passent par Cecil. Les entrées de Pagefind et des recherches spécifiques sont comparées séparément. L'outil conserve la date de référence des sources non datées et ignore l'heure de génération globale des flux. Les dates éditoriales explicites restent dans les sources.

Pour un renommage, modifier aussi les liens, les imports et les URL calculées. Inspecter le plan et confirmer chaque ancienne sortie à retirer par `--remove /ancien/index.html`. Seules les références générées obsolètes de Pagefind et les anciennes feuilles styles.<empreinte>.css sont retirées automatiquement. Contrôler les chemins construits dynamiquement dans le navigateur. Les médias, _headers et _redirects sont protégés même avec --remove.

Le client utilise [listDeployFiles](https://open-api.netlify.com/#tag/file/operation/listDeployFiles) et [l'envoi par empreintes](https://docs.netlify.com/api-and-cli-guides/api-guides/get-started-with-api/#file-digest-method). Le POST est unique. Une interruption laisse un journal pending.json ou essai.json. Après vérification que le processus est terminé, retirer uniquement le verrou vide en-cours s'il subsiste et relancer exactement la même commande. Si le POST a eu une réponse incertaine, vérifier le titre et l'état sur Netlify avant toute intervention sur le journal. Ne pas effacer un journal en cours. Un déploiement sans fichier requis peut être immédiatement actif. La vérification compare tous les chemins et empreintes et sonde aussi le domaine avant d'enregistrer la nouvelle référence.

## Vérification et reconstruction

~~~powershell
& "$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe" -X utf8 scripts/test_publish.py
.\publier.ps1 --test
~~~

La première commande est hors ligne. La seconde crée un unique brouillon public distinct, seulement en l'absence de corrections publiques en attente. Elle ajoute un commentaire JS et un mot témoin au chapitre 2 dans un répertoire temporaire, contrôle la recherche, les lecteurs A1 et B105 et les empreintes. Garder essai.json pour reprendre ce brouillon. Ne jamais promouvoir cet essai.

Uniquement sur demande de reconstruction des médias, depuis Linux ou WSL avec Bash, Python 3.12, pip, Node, PHP, curl, tar et le bundle disponible, exécuter depuis le dépôt complet propre synchronisé avec GitHub.

~~~bash
COSMO_BUNDLE=/mnt/c/Users/Hugo/Documents/ChatGPT/interlingue/netlify-bundle python3 scripts/publish.py --rebuild
~~~

Ce mode réutilise publish.sh dans un dossier neuf, remplace sa révision par le HEAD vérifié et omet le cache des vignettes pour tout refaire. Il produit .cache/publication/complet-<commit> sans publication distante. La procédure complète du bundle est conservée. Toute mise en ligne exceptionnelle doit être coordonnée avec une nouvelle référence vérifiée. Ne jamais envoyer une archive de compilation pour une correction ordinaire.

## Ajout des éditions Narod

Les nouveaux fichiers binaires de cette collection passent directement de Git au déploiement par empreintes. L’import enregistre les 84 chemins et leurs empreintes dans `sources/narod/medias.json`. Le premier ajout est limité à ces fichiers vérifiés. Une fois publiés, ces chemins sont protégés contre le remplacement et le retrait comme les autres médias. Le ZIP de lecture est public. Le ZIP des sources originales reste dans Git.

## PDF modernes 309, 318 et 319

Le manifeste sources/periodica_medias.json couvre exactement 54 fichiers.
Les trois originaux, 24 vues, 24 aperçus et trois vignettes sont publiés ensemble
avec leurs lecteurs. Le contrôle accepte l'inventaire antérieur ou la collection
complète et protège les médias déjà publiés. Le script de publication reste inchangé
dans son usage.
