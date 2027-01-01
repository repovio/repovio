---
title: 'Jetons d’API'
description: 'Permettez à d’autres programmes de lire des données choisies avec l’API REST.'
---

Un jeton d’API permet à un autre programme de lire des données choisies avec l’API REST et votre compte. Il n’a jamais
plus de droits que vous. Les clients MCP ont besoin d’un [jeton MCP](/docs/next/mcp).

<a id="create-a-token"></a>

## Créer un jeton

1. Ouvrez **Paramètres** > **Jetons d’API** et sélectionnez **Créer un jeton**.
2. Saisissez un nom et sélectionnez uniquement les autorisations dont le programme a besoin.
3. Limitez le jeton à certains dépôts et définissez si possible une date d’expiration.
4. Copiez le jeton dans le coffre de secrets du programme. Repovio ne l’affiche qu’une fois et n’en conserve qu’une
   empreinte.

<a id="permissions"></a>

## Autorisations

| Autorisation                              | Chemins                                                      |
| ----------------------------------------- | ------------------------------------------------------------ |
| **Lire les dépôts**                       | `GET /api/v1/repositories`                                   |
| **Lire les tickets et les pull requests** | `GET /api/v1/issues`, `GET /api/v1/pull-requests`            |
| **Lire les exécutions de flux**           | `GET /api/v1/workflow-runs`                                  |
| **Lire les mises à jour de paquets**      | `GET /api/v1/package-updates`, `GET /api/v1/update-requests` |
| **Lire les alertes de sécurité**          | `GET /api/v1/security-alerts`                                |

Repovio vérifie vos droits actuels à chaque requête. Si vous perdez l’accès à un dépôt, vos jetons le perdent aussi.
Seuls les gestionnaires et les administrateurs peuvent donner accès aux alertes de sécurité, et uniquement pour les
dépôts qu’ils gèrent.

Un jeton pour tous les dépôts couvre aussi les dépôts auxquels vous accéderez plus tard. Un jeton pour des dépôts
sélectionnés ne couvre jamais plus que cette sélection.

<a id="use-a-token"></a>

## Utiliser un jeton

Envoyez le jeton dans l’en-tête d’autorisation :

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/issues
```

Repovio répond avec `401` si le jeton n’est pas valide ou si le chemin n’accepte pas les jetons, avec `403` s’il manque
une autorisation et avec `404` si un élément se trouve hors des dépôts du jeton. Un filtre sur des données que le jeton
ne peut pas lire reçoit la réponse `400`.

N’écrivez jamais un jeton dans une URL, un fichier versionné ou un journal.

<a id="revoke-a-token"></a>

## Révoquer un jeton

Sélectionnez **Révoquer** à côté du jeton. Il cesse immédiatement de fonctionner. Les administrateurs voient et
révoquent aussi les jetons des autres utilisateurs.
