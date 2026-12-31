---
title: 'Planos de agentes'
description: 'Deixe um agente planejar problemas aprovados, revise os planos e altere os prompts.'
---

Um agente na sua própria rede pode elaborar um plano para um problema aprovado do GitHub. Você lê o plano na [caixa de
entrada](/docs/next/inbox) e decide como continuar. Isso vem desativado por padrão.

<a id="from-the-issue-to-the-plan"></a>

## Do problema ao plano

1. Selecione **Aprovar e criar plano** em um problema. O runner inicia o agente com o título e a descrição que você
   aprovou.
2. O agente trabalha em uma cópia isolada do repositório. O runner verifica o resultado, grava os arquivos alterados em
   uma nova branch e publica o resumo como comentário no problema. A entrada passa a **Planejado**.
3. Leia o plano. Selecione **Solicitar alterações** e descreva-as para continuar o mesmo chat. Cada resposta é uma nova
   revisão.
4. Selecione **Aprovar plano**. O agente ainda não implementa o plano. Faça isso você mesmo, por exemplo na branch.

Se você retirar a aprovação, ou se o título ou a descrição mudar enquanto o agente trabalha, o runner para o agente e
não publica nada.

<a id="set-up-agent-plans"></a>

## Configurar planos de agentes

1. Crie um token para o runner com a permissão **Trabalhar em problemas aprovados com um agente** e siga o [guia dos
   workflows do n8n, em inglês](https://github.com/repovio/repovio/tree/main/integrations/n8n). Antes, limite os
   workflows que iniciam a cada push, pois eles executariam arquivos escritos pelo agente.
2. Em **Configurações do repositório** > **Atualizações e automação**, escolha o agente e informe o projeto em **Agente
   de programação**. Informe um nome, nunca um caminho. O runner decide qual programa e qual diretório correspondem a
   ele.
3. Ative **Deixar um agente planejar as issues aprovadas** na mesma aba e escolha um limite de tempo. Vale o menor valor
   entre este limite e o do runner.

<a id="change-the-prompts"></a>

## Alterar os prompts

Administradores do sistema alteram os prompts de todos os repositórios em **Configurações** > **Prompts** e os de um
repositório em **Configurações do repositório** > **Atualizações e automação**. Gerentes encontram **Prompts para
agentes** na página do repositório. Um prompt alterado vale apenas para novas tarefas.

Um prompt pode conter estes marcadores:

| Marcador           | Substituído por                                                 |
| ------------------ | --------------------------------------------------------------- |
| `{{issue.number}}` | Número do problema                                              |
| `{{issue.title}}`  | Título no momento da aprovação                                  |
| `{{issue.body}}`   | Descrição no momento da aprovação                               |
| `{{issue.url}}`    | Endereço do problema                                            |
| `{{repository}}`   | Proprietário e nome do repositório                              |
| `{{branch}}`       | Branch que o Repovio escolheu para o problema                   |
| `{{feedback}}`     | Seu comentário, apenas no prompt para solicitações de alteração |

O prompt de um plano deve conter a descrição, e o de solicitações de alteração, seu comentário. **Visualizar** mostra o
resultado com um problema de exemplo. **Redefinir** remove sua alteração.

<a id="if-a-plan-fails"></a>

## Se um plano falhar

A entrada mostra o motivo. **Iniciar novamente** continua o mesmo chat.

- O runner recusa uma etapa quando a própria configuração não permite o repositório ou o projeto, ou quando o agente
  alterou um arquivo protegido, como um workflow.
- Se alguém fez push para a branch do agente, rejeite a entrada, desfaça a rejeição e aprove-a novamente. O agente então
  começa em uma nova branch.
- Se o agente não entregou nenhum resultado, leia o chat com o ID exibido. Ele só pode ser aberto na sua rede local.

<a id="security"></a>

## Segurança

É possível que qualquer pessoa escreva um problema. O Repovio marca o título e a descrição como texto de terceiros, e os
comentários nunca são enviados ao agente. Leia um problema por completo antes de aprová-lo.

O agente não tem acesso ao GitHub nem ao Repovio, mas pode ler a chave do provedor do modelo e enviar dados aos hosts
permitidos. Leia os arquivos alterados antes de usar uma branch.
