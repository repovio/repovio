---
title: 'Runners'
description: 'Enregistrez des programmes de votre propre réseau et attribuez-leur des dépôts.'
---

Un runner est un programme de votre propre réseau qui travaille sur les dépôts attribués. Il ouvre lui-même chaque
connexion et ne reçoit jamais les identifiants de vos comptes fournisseur.

Avec l’autorisation appropriée, un runner signale les paquets et applique les
[mises à jour de paquets](/docs/next/package-updates) que vous approuvez. D’autres types de tâches suivront dans des
versions ultérieures.

<a id="add-a-runner"></a>

## Ajouter un runner

1. En tant qu’administrateur système, ouvrez **Paramètres** > **Runners** et sélectionnez **Ajouter un runner**.
2. Saisissez un nom. Au départ, le runner n’a aucun dépôt.
3. Créez un jeton avec les autorisations nécessaires et copiez-le dans le coffre de secrets du runner. Vous pouvez
   ajouter d’autres jetons plus tard avec **Créer un jeton**.

<a id="assign-a-runner"></a>

## Attribuer un runner à un dépôt

1. En tant qu’administrateur système, ouvrez le dépôt et sélectionnez **Paramètres du dépôt** > **Mises à jour et
   automatisation**.
2. Sélectionnez le runner sous **Runner**, puis **Enregistrer le runner**. **Aucun runner** supprime l’attribution.

Un dépôt peut avoir au maximum un runner. Si vous modifiez ou supprimez l’attribution, le runner précédent perd
immédiatement l’accès à ce dépôt. Le travail déjà commencé est proposé au nouveau runner après dix minutes au maximum.

Si un jeton est limité à des dépôts sélectionnés, il ne couvre pas les dépôts attribués plus tard. Créez un nouveau
jeton pour ceux-ci.

<a id="token-permissions"></a>

## Autorisations du jeton

Les jetons d’un runner proposent les autorisations **Signaler les paquets et appliquer les mises à jour approuvées**,
**Définir les étiquettes d’état**, **Fusionner les pull requests approuvées** et **Traiter les tickets approuvés avec un
agent**. La première autorisation couvre aussi les données de paquets et les tâches de mise à jour. La deuxième
autorisation couvre les tâches d’étiquettes de la [boîte de réception](/docs/next/inbox). Les deux dernières
autorisations couvrent les fusions et les [plans d’agents](/docs/next/agent-plans). Le jeton couvre seulement les dépôts
attribués au runner.

Un jeton dépend du compte qui l’a créé. Il cesse de fonctionner si ce compte est supprimé ou perd le rôle
d’administrateur.

<a id="connect-a-runner"></a>

## Connecter un runner

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/runner/repositories
```

La réponse contient l’identifiant, le fournisseur, l’adresse, le propriétaire et le nom de chaque dépôt activé. Repovio
affiche l’heure du dernier contact dans la liste des runners.

<a id="revoke-a-runner"></a>

## Révoquer un runner

Sélectionnez **Révoquer** à côté du runner. Tous ses jetons cessent immédiatement de fonctionner et ses dépôts
deviennent disponibles pour un autre runner.
