---
title: 'Aide et guides'
description: 'Lisez de courts guides sur les pages de Repovio et configurez le premier dépôt.'
---

<a id="open-the-help"></a>

## Ouvrir l’aide

Ouvrez le menu utilisateur et sélectionnez **Aide**. Les [paramètres](/docs/next/settings) et la [recherche](/docs/next/search) contiennent la même entrée. Vous ne voyez que les guides des pages accessibles à votre rôle.

<a id="guides"></a>

## Lire un guide

Sélectionnez un guide dans l’aide. Repovio ouvre la page correspondante, met en évidence les fonctions les plus importantes et les explique. Un guide ne modifie jamais rien par lui-même.

- **Suivant** et **Retour** parcourent les étapes. **Ignorer** ou `Escape` termine le guide.
- L’icône de livre ouvre la section correspondante de ce manuel dans un nouvel onglet.
- Les étapes sur un élément absent de la page, comme l’entrée d’une liste vide, sont omises.

L’aide indique si un guide est nouveau, terminé, ignoré ou mis à jour. Repovio l’enregistre pour votre compte ; cela vaut donc sur tous vos appareils.

Un nouveau guide démarre seul à la première visite de sa page, sauf si une boîte de dialogue est ouverte ou si des modifications ne sont pas enregistrées. Pour l’éviter, désactivez **Afficher les guides automatiquement** dans l’aide. Pour revoir tous les guides, sélectionnez **Afficher de nouveau tous les guides**.

<a id="first-repository"></a>

## Configurer le premier dépôt

Dans une installation vide, le guide de configuration démarre pour les administrateurs système. Il attend que chaque étape soit terminée :

1. Connectez un [compte fournisseur](/docs/next/provider-accounts).
2. Ajoutez un [dépôt](/docs/next/repositories).
3. Enregistrez un [secret de webhook](/docs/next/provider-webhooks) dans Repovio.
4. Créez vous-même le webhook chez le fournisseur, car Repovio ne fait qu’y lire des données.
5. Attendez la première livraison.

Vous pouvez quitter le guide à tout moment et reprendre à la première étape ouverte depuis l’aide, la recherche ou **Paramètres → Système**. Vous pouvez aussi continuer sans webhook ou sans attendre la livraison.

<a id="guide-problems"></a>

## Résoudre les problèmes

- **Un guide ne peut pas être sélectionné :** Il explique une seule entrée, comme un dépôt. Il est disponible dès que vous pouvez accéder à une telle entrée.
- **Aucun guide ne démarre seul :** **Afficher les guides automatiquement** est désactivé, ou vous avez déjà terminé ou ignoré le guide de cette page. Vous pouvez toujours le lire depuis l’aide.
- **Le guide de configuration attend la première livraison :** Lancez un workflow chez le fournisseur. Si rien n’arrive, vérifiez l’adresse publique, le secret et l’événement du webhook.
