---
title: 'Runners'
description: 'Registre programas da sua própria rede e atribua repositórios a eles.'
---

Um runner é um programa na sua própria rede que trabalha nos repositórios atribuídos. Ele mesmo inicia cada conexão e
nunca recebe as credenciais das suas contas de provedor.

Com a permissão adequada, um runner informa pacotes e aplica as [atualizações de pacotes](/docs/next/package-updates)
que você aprova. Outros tipos de tarefas virão em versões posteriores.

<a id="add-a-runner"></a>

## Adicionar um runner

1. Como administrador do sistema, abra **Configurações** > **Runners** e selecione **Adicionar runner**.
2. Digite um nome e selecione os repositórios. Cada repositório pode pertencer a apenas um runner.
3. Crie um token com as permissões necessárias e copie-o para o cofre de segredos do runner. Você pode adicionar outros
   tokens depois com **Criar token**.

<a id="token-permissions"></a>

## Permissões do token

Os tokens de um runner oferecem as permissões **Informar pacotes e aplicar atualizações aprovadas**, **Definir etiquetas
de status**, **Mesclar solicitações de pull aprovadas** e **Trabalhar em problemas aprovados com um agente**. A primeira
permissão também abrange os dados de pacotes e as tarefas de atualização. A segunda permissão abrange as tarefas de
etiquetas da [caixa de entrada](/docs/next/inbox). As duas últimas permissões abrangem as mesclagens e os [planos de
agentes](/docs/next/agent-plans). O token abrange somente os repositórios atribuídos ao runner.

Um token depende da conta que o criou. Ele para de funcionar se essa conta for excluída ou perder a função de
administrador.

<a id="connect-a-runner"></a>

## Conectar um runner

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/runner/repositories
```

A resposta contém o identificador, o provedor, o endereço, o proprietário e o nome de cada repositório ativado. O
Repovio mostra o horário do último contato na lista de runners.

<a id="revoke-a-runner"></a>

## Revogar um runner

Selecione **Revogar** ao lado do runner. Todos os seus tokens param de funcionar imediatamente e seus repositórios ficam
disponíveis para outro runner.
