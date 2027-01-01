---
title: 'Caixa de entrada'
description: 'Leia problemas e solicitações de pull e aprove ou rejeite-os no computador ou no celular.'
---

A **Caixa de entrada** reúne os problemas e as solicitações de pull dos seus repositórios que aguardam uma decisão. O
número na navegação mostra quantas entradas aguardam.

<a id="read-and-decide"></a>

## Ler e decidir

**Para decidir** contém as entradas novas, **Em andamento** as aprovadas e **Concluídos** as concluídas e rejeitadas. A
lista é agrupada por repositório. Filtre-a por tipo ou repositório, ou percorra-a com as teclas de seta.

Uma entrada mostra a descrição, os comentários e o histórico. Em uma solicitação de pull, as branches e o status do
workflow aparecem primeiro. O Repovio lê os comentários no provedor quando você abre uma entrada, por enquanto apenas no
GitHub.

Gerentes do repositório e administradores do sistema podem decidir; os demais usuários só podem ler. Tokens de API não
podem decidir. Você pode rejeitar várias entradas de uma vez, mas aprova cada entrada separadamente. Selecione
**Desfazer** para voltar atrás em uma decisão.

<a id="status"></a>

## Status

**Novo** aguarda sua decisão, e **Aprovado** significa que você aprovou o conteúdo exibido. Uma entrada com o status
**Rejeitado** continua aberta no provedor. **Concluído** significa que o problema foi fechado ou que a solicitação de
pull foi mesclada ou fechada.

**Planejado** significa que o plano de um agente aguarda sua decisão, e **Em andamento** que você aprovou o plano.
**Falhou** mostra o motivo de uma etapa que falhou; corrija a causa e selecione **Iniciar novamente**. Uma entrada
reaberta no provedor volta ao status **Novo**.

<a id="when-an-approval-expires"></a>

## Quando uma aprovação expira

Uma aprovação vale apenas para o conteúdo que você viu. A entrada volta ao status **Novo** quando:

- o título ou a descrição de um problema muda,
- uma solicitação de pull recebe um novo commit ou outra branch de destino,
- o usuário que a aprovou não pode mais gerenciar o repositório.

Se o conteúdo mudar enquanto você lê, o Repovio recusa sua decisão e mostra o novo conteúdo.

<a id="what-an-approval-does"></a>

## O que uma aprovação faz

O Repovio apenas lê dos seus provedores e armazena a aprovação. Em repositórios do GitHub, um
[runner](/docs/next/runners) pode agir: ele mescla solicitações de pull aprovadas ou deixa um [agente planejar problemas
aprovados](/docs/next/agent-plans). As duas opções vêm desativadas por padrão.

Você decide sobre as solicitações de pull de [atualizações de pacotes](/docs/next/package-updates) na página da
atualização. A caixa de entrada tem um link para ela.

<a id="merge-approved-pull-requests"></a>

## Mesclar solicitações de pull aprovadas

Após sua aprovação, o runner espera que todas as verificações do commit aprovado passem e então mescla a solicitação de
pull. Ele nunca mescla outro commit ou outra branch de destino e não pode contornar a proteção de uma branch.

Você não pode aprovar um rascunho nem uma solicitação de pull sem verificações conhecidas. Se uma verificação falhar ou
nenhuma aparecer em uma hora, a entrada passa a **Falhou**. Corrija a causa e selecione **Iniciar novamente**.

Crie um token para o runner com a permissão **Mesclar solicitações de pull aprovadas** e siga o [guia dos workflows do
n8n, em inglês](https://github.com/repovio/repovio/tree/main/integrations/n8n). Depois ative **Integrar solicitações de
pull aprovadas** em **Configurações do repositório** > **Atualizações e automação**. Somente aprovações a partir daí
levam a uma mesclagem.

<a id="show-the-status-as-labels"></a>

## Mostrar o status como etiquetas

Um [runner](/docs/next/runners) pode mostrar o status como etiqueta em repositórios do GitHub. Isso vem desativado por
padrão. As etiquetas apenas mostram o status: se você as alterar no provedor, o status no Repovio continua o mesmo.

1. Crie um token para o runner com a permissão **Definir etiquetas de status** e siga o
   [guia dos workflows do n8n, em inglês](https://github.com/repovio/repovio/tree/main/integrations/n8n).
2. Como administrador do sistema, abra **Configurações do repositório** > **Atualizações e automação** e ative **Mostrar
   o status como etiqueta**.
3. Se necessário, altere os nomes das etiquetas em **Configurações** > **Sistema**. Um nome vazio não define nenhuma
   etiqueta. O runner só aceita nomes com o prefixo configurado, `repovio-` por padrão.

Somente mudanças de status posteriores definem uma etiqueta. Após várias mudanças rápidas, o runner define apenas o
último status.
