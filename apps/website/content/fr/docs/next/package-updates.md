---
title: 'Mises à jour de paquets'
description: 'Consultez les nouvelles versions de vos paquets et approuvez-les pour un runner.'
---

**Mises à jour de paquets** affiche les versions plus récentes des paquets de vos dépôts. Repovio ne recherche pas
lui-même les mises à jour et n’écrit jamais chez un fournisseur. Un [runner](/docs/next/runners) de votre propre réseau
s’en charge et ouvre lui-même chaque connexion.

<a id="review-updates"></a>

## Examiner les mises à jour

Chaque utilisateur voit les mises à jour des dépôts attribués. Celles qui corrigent une vulnérabilité ouverte sont
signalées, mais seulement aux utilisateurs autorisés à lire les alertes de sécurité du dépôt. Repovio vous avertit
lorsque la dernière vérification d’un dépôt date de plus de 48 heures.

<a id="approve-updates"></a>

## Approuver des mises à jour

Les gestionnaires d’un dépôt approuvent des versions exactes. Seuls les dépôts GitHub sont pris en charge.

1. Sélectionnez les mises à jour dans le tableau, y compris dans plusieurs dépôts. La sélection est conservée lorsque
   vous changez de page ou de filtres.
2. Sélectionnez **Approuver la sélection** et vérifiez les pull requests prévues : une pour les mises à jour patch et
   minor de chaque dépôt, et une pour chaque mise à jour major.
3. Confirmez la boîte de dialogue. Si une partie échoue, les mises à jour concernées restent sélectionnées.

<a id="after-the-approval"></a>

## Après l’approbation

1. Le runner crée une pull request avec exactement les versions approuvées. S’il trouve d’autres versions, il n’écrit
   rien et la mise à jour se termine.
2. Les workflows du dépôt testent la pull request. Lorsque toutes les vérifications réussissent, le runner fusionne les
   mises à jour patch et minor. Une mise à jour major attend que vous confirmiez la fusion.
3. Si une vérification échoue, le runner essaie une fois chaque règle de réparation configurée. Si cela ne suffit pas,
   la mise à jour affiche **Aide nécessaire**. Corrigez vous-même la pull request ou autorisez une réparation par IA.

Vous pouvez annuler une mise à jour à tout moment avant la fusion. Une pull request existante reste ouverte.

<a id="set-up-a-repository"></a>

## Configurer un dépôt

1. Le dépôt a besoin d’un workflow qui s’exécute pour les pull requests. Sans vérifications réussies, le runner ne
   fusionne jamais.
2. En tant qu’administrateur système, ouvrez **Paramètres du dépôt** > **Mises à jour et automatisation** et activez
   **Autoriser les mises à jour pour ce dépôt**.
3. Attribuez le dépôt à un [runner](/docs/next/runners) et suivez le
   [guide des workflows n8n](https://github.com/repovio/repovio/tree/main/integrations/n8n), disponible en anglais.

<a id="allow-an-ai-repair"></a>

## Autoriser une réparation par IA

L’IA est facultative et ne démarre jamais seule. Un gestionnaire peut autoriser exactement une tentative par mise à
jour. Une session de programmation reçoit alors les fichiers de la pull request et les journaux des vérifications
échouées, et peut seulement modifier des fichiers. Ensuite, vous confirmez toujours la fusion.

Les fichiers et les journaux sont envoyés au fournisseur de modèles que vous avez configuré. Les journaux peuvent
contenir des instructions de tiers : examinez donc les modifications avant de confirmer la fusion.
