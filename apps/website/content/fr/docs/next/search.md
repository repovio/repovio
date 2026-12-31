---
title: 'Recherche globale'
description: 'Trouvez des pages, des actions, des dépôts, des issues, des pull requests et des exécutions de workflows.'
---

<a id="search-the-installation"></a>

## Rechercher l'installation

Ouvrez la recherche dans la barre de l’application ou appuyez sur `Ctrl+K`, `Cmd+K` ou `/`. Sans saisie, elle affiche les pages et les actions que votre compte peut utiliser. À partir de deux caractères, elle trouve aussi des dépôts, des issues, des pull requests et des exécutions de workflows. Les administrateurs système trouvent également des comptes fournisseurs.

- Saisissez un numéro comme `264` ou `#264` pour voir d’abord les issues et les pull requests portant ce numéro.
- Déplacez-vous avec les flèches, ouvrez un résultat avec `Enter` et fermez la recherche avec `Escape`. Les exécutions s’ouvrent chez le fournisseur.
- Les actions ajoutent des dépôts, un compte fournisseur ou un canal de notification, changent le mode de couleur ou la langue, ouvrent l’aide, le manuel ou les raccourcis clavier, et vous déconnectent.

Si un groupe ne peut pas être chargé, les autres résultats restent visibles. Sélectionnez **Réessayer** dans ce groupe. La recherche n’utilise que les données déjà synchronisées par Repovio.

<a id="access-and-failure-states"></a>

## États d'accès et d'échec

La recherche de ressources utilise les autorisations du référentiel de l'utilisateur actuel. Les résultats du compte
fournisseur sont limités aux administrateurs. Aucun résultat ne peut signifier une requête courte, aucun enregistrement
conservé correspondant ou une adhésion insuffisante. Essayez un nom plus spécifique et inspectez le référentiel/la tâche
si des données synchronisées sont manquantes. Le chargement est affiché pendant l'exécution d'une requête. En cas
d'erreur de requête, réessayez la requête une fois la connectivité API rétablie. La recherche ne révèle jamais les
jetons du fournisseur ni les informations d'identification de notification.
