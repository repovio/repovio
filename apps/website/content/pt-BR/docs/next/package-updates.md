---
title: 'Atualizações de pacotes'
description: 'Veja novas versões dos seus pacotes e aprove-as para um runner.'
---

**Atualizações de pacotes** mostra versões mais recentes dos pacotes dos seus repositórios. O Repovio não procura
atualizações por conta própria e nunca grava em um provedor. Um [runner](/docs/next/runners) na sua própria rede faz as
duas coisas e abre todas as conexões.

<a id="review-updates"></a>

## Revisar atualizações

Todos os usuários veem as atualizações dos repositórios atribuídos. As que corrigem uma vulnerabilidade aberta são
marcadas, mas somente para quem pode ler os alertas de segurança do repositório. O Repovio avisa quando a última
verificação de um repositório tem mais de 48 horas.

<a id="approve-updates"></a>

## Aprovar atualizações

Os gerentes de um repositório aprovam versões exatas. Somente repositórios do GitHub são compatíveis.

1. Selecione as atualizações na tabela, inclusive de vários repositórios. A seleção é mantida quando você muda de página
   ou de filtros.
2. Selecione **Aprovar seleção** e confira as solicitações de pull planejadas: uma para as atualizações patch e minor de
   cada repositório e uma para cada atualização major.
3. Confirme a caixa de diálogo. Se uma parte falhar, as atualizações afetadas continuam selecionadas.

<a id="after-the-approval"></a>

## Depois da aprovação

1. O runner cria uma solicitação de pull com exatamente as versões aprovadas. Se encontrar outras versões, ele não grava
   nada e a atualização termina.
2. Os workflows do repositório testam a solicitação de pull. Quando todas as verificações passam, o runner mescla as
   atualizações patch e minor. Uma atualização major espera até que você confirme a mesclagem.
3. Quando uma verificação falha, o runner tenta uma vez cada regra de reparo configurada. Se isso não ajudar, a
   atualização mostra **Precisa de ajuda**. Corrija você mesmo a solicitação de pull ou permita um reparo por IA.

Você pode cancelar uma atualização a qualquer momento antes da mesclagem. Uma solicitação de pull existente continua
aberta.

<a id="set-up-a-repository"></a>

## Configurar um repositório

1. O repositório precisa de um workflow executado para solicitações de pull. Sem verificações bem-sucedidas, o runner
   nunca mescla.
2. Como administrador do sistema, abra **Configurações do repositório** > **Atualizações e automação** e ative
   **Permitir atualizações neste repositório**.
3. Atribua o repositório a um [runner](/docs/next/runners) e siga o
   [guia dos workflows do n8n](https://github.com/repovio/repovio/tree/main/integrations/n8n), disponível em inglês.

<a id="allow-an-ai-repair"></a>

## Permitir um reparo por IA

A IA é opcional e nunca começa sozinha. Um gerente pode permitir exatamente uma tentativa por atualização. Uma sessão de
programação recebe então os arquivos da solicitação de pull e os logs das verificações com falha e só pode alterar
arquivos. Depois disso, você sempre confirma a mesclagem.

Os arquivos e logs são enviados ao provedor de modelos que você configurou. Os logs podem conter instruções de
terceiros, portanto revise as alterações antes de confirmar a mesclagem.
