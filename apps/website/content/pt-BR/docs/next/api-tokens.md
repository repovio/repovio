---
title: 'Tokens de API'
description: 'Permita que outros programas leiam dados selecionados pela API REST.'
---

Um token de API permite que outro programa leia dados selecionados pela API REST com a sua conta. Ele nunca tem mais
direitos do que você. Clientes MCP precisam de um [token MCP](/docs/next/mcp).

<a id="create-a-token"></a>

## Criar um token

1. Abra **Configurações** > **Tokens de API** e selecione **Criar token**.
2. Digite um nome e selecione apenas as permissões de que o programa precisa.
3. Limite o token a repositórios específicos e defina uma expiração, se possível.
4. Copie o token para o cofre de segredos do programa. O Repovio o mostra apenas uma vez e guarda somente um hash.

<a id="permissions"></a>

## Permissões

| Permissão                                | Caminhos                                                     |
| ---------------------------------------- | ------------------------------------------------------------ |
| **Ler repositórios**                     | `GET /api/v1/repositories`                                   |
| **Ler problemas e solicitações de pull** | `GET /api/v1/issues`, `GET /api/v1/pull-requests`            |
| **Ler execuções de workflow**            | `GET /api/v1/workflow-runs`                                  |
| **Ler atualizações de pacotes**          | `GET /api/v1/package-updates`, `GET /api/v1/update-requests` |
| **Ler alertas de segurança**             | `GET /api/v1/security-alerts`                                |

O Repovio verifica seus direitos atuais em cada solicitação. Se você perder o acesso a um repositório, seus tokens
também o perdem. Somente gerentes e administradores podem conceder acesso a alertas de segurança, e apenas para
repositórios que gerenciam.

Um token para todos os repositórios também abrange repositórios que você acessar mais tarde. Um token para repositórios
selecionados nunca abrange mais do que essa seleção.

<a id="use-a-token"></a>

## Usar um token

Envie o token no cabeçalho de autorização:

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/issues
```

O Repovio responde com `401` se o token for inválido ou o caminho não aceitar tokens, com `403` se faltar uma permissão
e com `404` se um registro estiver fora dos repositórios do token. Um filtro sobre dados que o token não pode ler recebe
a resposta `400`.

Nunca escreva um token em uma URL, em um arquivo versionado ou em um log.

<a id="revoke-a-token"></a>

## Revogar um token

Selecione **Revogar** ao lado do token. Ele para de funcionar imediatamente. Os administradores também veem e revogam os
tokens de outros usuários.
