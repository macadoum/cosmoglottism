# Travailler sur Cosmoglotta

Le dépôt de référence est [macadoum/cosmoglottism](https://github.com/macadoum/cosmoglottism). La branche de travail et de publication est `main`. Sur ce poste, utiliser le dépôt complet `C:\ProjetIA\Cosmoglotta`. Vérifier la branche, les changements locaux et la révision distante avant de commencer. Préserver les travaux sans rapport avec la demande.

## Trouver la bonne source

- Consulter la rubrique concernée du [README](README.md), des [sources](SOURCES.md) et des [travaux en cours](docs/TODO.md). Le [guide de maintenance](docs/maintenance.md) indique les fichiers à modifier et les contrôles par collection. Les documents de `docs/historique/` décrivent les anciennes étapes. Leurs commandes, branches et chiffres sont datés.
- Pour les séries A et B, conserver les 247 fiches de [CATALOGUE.json](CATALOGUE.json) et les huit notices B 100 à B 107. A 13 et A 15 restent sans exemplaire. Les huit derniers B et les suppléments 7 à 11 ont déjà du texte. Ne pas les traiter comme des lacunes.
- Identifier la dernière intervention sur le passage avant de modifier un import. Les fichiers de `sources/annotations/`, `data/article_groups.json`, `data/supplements.json` et `data/relectures.json` interviennent à des étapes différentes. Conserver les identifiants, les anciennes ancres et les liens entre sommaire, texte, zones et recherche.
- Conserver les HTML, PDF, scans et empreintes en cache. Reprendre uniquement les fichiers manquants via les manifestes IIIF de l’ÖNB ou les fichiers des notices Internet Archive. Pour les recadrages historiques, modifier `sources/illustrations.json` puis lancer `python scripts/restore_images.py <id>`. Préserver la provenance, la page et la position.
- Corriger en amont et régénérer uniquement le périmètre concerné. Examiner les fichiers signalés comme retouchés avant toute réimportation. Ne jamais corriger directement `_site`. Le dépôt KBooks reste une référence en lecture seule.

## Règles éditoriales

Comparer les transcriptions aux originaux. Documenter les corrections attestées et les incertitudes. Respecter l’orthographe de la source, les langues, les signatures, les titres et les légendes. Conserver les crédits et vérifier les conditions de diffusion de tout ajout.

En lecture continue, enchaîner les colonnes d’un même texte. Garder côte à côte traductions, comparaisons et aides de lecture lorsque l’alignement a un sens. Maintenir les notes avec l’article et la vue d’origine. Réserver le gras aux titres et emphases attestées, l’italique aux marques de la source et aux signatures ou provenances reconnues. Voir les [exemples de mise en page](sources/annotations/presentation-comparaisons.md).

Pour *Salute, Jonathan!*, respecter l’ordre des figures et les légendes, le texte et les enregistrements. La dédicace CC0 vise uniquement les dessins originaux.

## Vérifier et livrer

1. Contrôler le diff et les inventaires concernés. Pour le lecteur, vérifier les ancres, le sommaire, les deux modes de lecture, les écrans étroits et les résultats de recherche. Actualiser les documents concernés lorsque le périmètre change.
2. Appliquer [PUBLICATION.md](PUBLICATION.md). Isoler les changements demandés, les pousser sur `main` et vérifier le SHA sur GitHub. Les changements purement documentaires ou d’outillage sans effet public s’arrêtent ici.
3. Pour une modification publique, suivre le déploiement Git éventuel. Sinon, depuis le dépôt propre et synchronisé, exécuter `.\publier.ps1 --prod`. Le script choisit les traitements nécessaires. Vérifier le déploiement actif, les empreintes et le contenu servi.
4. Ne jamais envoyer directement `_site` ni le bundle. Réserver la reconstruction des médias à une demande explicite. Bloquer les suppressions douteuses, conserver les journaux de reprise et garder les secrets hors du dépôt.
