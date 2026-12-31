---
title: 'Plans d’agents'
description: 'Laissez un agent planifier les tickets approuvés, examinez ses plans et modifiez ses prompts.'
---

Un agent de votre propre réseau peut élaborer un plan pour un ticket GitHub approuvé. Vous lisez le plan dans la [boîte
de réception](/docs/next/inbox) et décidez de la suite. Cette option est désactivée par défaut.

<a id="from-the-issue-to-the-plan"></a>

## Du ticket au plan

1. Sélectionnez **Approuver et créer un plan** pour un ticket. Le runner démarre l’agent avec le titre et la description
   que vous avez approuvés.
2. L’agent travaille dans une copie isolée du dépôt. Le runner vérifie le résultat, enregistre les fichiers modifiés
   dans une nouvelle branche et publie le résumé en commentaire du ticket. L’entrée passe à **Planifié**.
3. Lisez le plan. Sélectionnez **Demander des modifications** et décrivez-les pour poursuivre le même chat. Chaque
   réponse est une nouvelle révision.
4. Sélectionnez **Approuver le plan**. L’agent ne met pas encore le plan en œuvre. Faites-le vous-même, par exemple dans
   la branche.

Si vous retirez l’approbation, ou si le titre ou la description change pendant le travail de l’agent, le runner arrête
l’agent et ne publie rien.

<a id="set-up-agent-plans"></a>

## Configurer les plans d’agents

1. Créez pour le runner un jeton avec l’autorisation **Traiter les tickets approuvés avec un agent** et suivez le [guide
   des workflows n8n, en anglais](https://github.com/repovio/repovio/tree/main/integrations/n8n). Limitez d’abord les
   workflows qui démarrent à chaque push, car ils exécuteraient des fichiers écrits par l’agent.
2. Sous **Paramètres du dépôt** > **Mises à jour et automatisation**, choisissez l’agent et saisissez son projet dans
   **Agent de programmation**. Saisissez un nom, jamais un chemin. Le runner décide du programme et du répertoire
   correspondants.
3. Activez **Laisser un agent planifier les issues approuvées** dans le même onglet et choisissez une limite de temps.
   La valeur la plus basse entre cette limite et celle du runner s’applique.

<a id="change-the-prompts"></a>

## Modifier les prompts

Les administrateurs système modifient les prompts de tous les dépôts sous **Paramètres** > **Prompts**, et ceux d’un
dépôt sous **Paramètres du dépôt** > **Mises à jour et automatisation**. Les gestionnaires trouvent **Prompts pour les
agents** sur la page de leur dépôt. Un prompt modifié ne s’applique qu’aux nouvelles tâches.

Un prompt peut contenir ces espaces réservés :

| Espace réservé     | Remplacé par                                                              |
| ------------------ | ------------------------------------------------------------------------- |
| `{{issue.number}}` | Numéro du ticket                                                          |
| `{{issue.title}}`  | Titre au moment de l’approbation                                          |
| `{{issue.body}}`   | Description au moment de l’approbation                                    |
| `{{issue.url}}`    | Adresse du ticket                                                         |
| `{{repository}}`   | Propriétaire et nom du dépôt                                              |
| `{{branch}}`       | Branche choisie par Repovio pour le ticket                                |
| `{{feedback}}`     | Votre commentaire, uniquement dans le prompt des demandes de modification |

Le prompt d’un plan doit contenir la description, et celui des demandes de modification votre commentaire. **Aperçu**
montre le résultat pour un ticket d’exemple. **Réinitialiser** supprime votre modification.

<a id="if-a-plan-fails"></a>

## Si un plan échoue

L’entrée indique la raison. **Relancer** poursuit le même chat.

- Le runner refuse une étape si sa propre configuration n’autorise pas le dépôt ou le projet, ou si l’agent a modifié un
  fichier protégé, comme un workflow.
- Si quelqu’un a poussé des commits dans la branche de l’agent, refusez l’entrée, annulez le refus et approuvez-la à
  nouveau. L’agent recommence alors dans une nouvelle branche.
- Si l’agent n’a fourni aucun résultat, lisez le chat portant l’ID affiché. Il ne s’ouvre que dans votre réseau local.

<a id="security"></a>

## Sécurité

N’importe qui peut parfois écrire un ticket. Repovio signale son titre et sa description comme un texte de tiers, et les
commentaires ne sont jamais envoyés à l’agent. Lisez entièrement un ticket avant de l’approuver.

L’agent n’a pas accès à GitHub ni à Repovio, mais il peut lire la clé de son fournisseur de modèles et envoyer des
données aux hôtes autorisés. Lisez les fichiers modifiés avant d’utiliser une branche.
