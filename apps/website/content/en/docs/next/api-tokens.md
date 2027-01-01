---
title: 'API tokens'
description: 'Let other programs read selected data through the REST API.'
---

An API token lets another program read selected data through the REST API with your account. It never has more rights
than you. MCP clients need an [MCP token](/docs/next/mcp) instead.

<a id="create-a-token"></a>

## Create a token

1. Open **Settings** > **API tokens** and select **Create token**.
2. Enter a name and select only the permissions that the program needs.
3. Limit the token to individual repositories and set an expiration if possible.
4. Copy the token into the secret store of the program. Repovio shows it only once and stores only a hash of it.

<a id="permissions"></a>

## Permissions

| Permission                        | Paths                                                        |
| --------------------------------- | ------------------------------------------------------------ |
| **Read repositories**             | `GET /api/v1/repositories`                                   |
| **Read issues and pull requests** | `GET /api/v1/issues`, `GET /api/v1/pull-requests`            |
| **Read workflow runs**            | `GET /api/v1/workflow-runs`                                  |
| **Read package updates**          | `GET /api/v1/package-updates`, `GET /api/v1/update-requests` |
| **Read security alerts**          | `GET /api/v1/security-alerts`                                |

Repovio checks your current rights with every request. If you lose access to a repository, your tokens lose it too. Only
managers and administrators can grant access to security alerts, and only for repositories that they manage.

A token for all repositories also covers repositories that you can access later. A token for selected repositories never
covers more than this selection.

<a id="use-a-token"></a>

## Use a token

Send the token in the authorization header:

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/issues
```

Repovio answers with `401` if the token is invalid or the path does not accept tokens, with `403` if a permission is
missing, and with `404` if a record is outside the repositories of the token. A filter on data that the token cannot
read gets the answer `400`.

Never write a token into a URL, a tracked file, or a log.

<a id="revoke-a-token"></a>

## Revoke a token

Select **Revoke** next to the token. It stops working immediately. Administrators also see and revoke the tokens of
other users.
