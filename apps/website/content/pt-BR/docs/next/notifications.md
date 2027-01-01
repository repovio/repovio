---
title: 'Canais de notificação'
description: 'Crie destinos de notificação globais, inscreva-se em eventos e teste a entrega.'
---

<a id="access-and-channel-list"></a>

## Acesso e lista de canais

Abra **Operações → Notificações → Canais**. Os canais são de configuração Repovio global, não de configuração do
gerenciador de propriedade do repositório. Os administradores do sistema criam, editam, testam, ativam/desativam e
excluem canais. O status de gerenciador de repositório não concede administração de canal. A tabela mostra nome, tipo,
metadados de destino seguro, eventos inscritos, estado ativado e horário de atualização; use filtros de
tipo/habilitados, classificação, controles de coluna e paginação.

<a id="create-a-destination"></a>

## Crie um destino

O diálogo de criação e edição tem quatro etapas: **Nome e tipo**, **Destino**, **Eventos** e **Prévia e revisão**. Defina
nome, tipo e ativação, configure o destino, escolha eventos e filtros e confira o resumo e a prévia opcional de
workflows antes de salvar. Voltar/Avançar preserva o rascunho. As credenciais do destino ficam ocultas no resumo.

Escolha **Adicionar canal**, insira um nome, selecione um tipo e configure o destino:

- **E-mail:** Host/porta SMTP, segurança de transporte, remetente, autenticação opcional e destinatários.
- **Gotify:** URL do servidor, token do aplicativo e prioridade.
- **ntfy:** servidor, tópico, autenticação/token opcional e prioridade.
- **Discord:** destino do webhook.
- **Telegram:** token do bot e chat; consulte [Configurar o Telegram](#set-up-telegram).
- **URL Apprise personalizado:** um URL de serviço Apprise compatível.
- **Navegador push:** usuários destinatários; cada destinatário deve ativar [seu dispositivo](/docs/next/browser-push).

Configure [assinaturas e visualização de eventos](/docs/next/notification-rules) na mesma caixa de diálogo. Salve e
aguarde a solicitação antes de fechar. Falhas na validação ou salvamento deixam o formulário disponível para correção.

<a id="choose-immediate-messages-or-digests"></a>

## Escolher mensagens imediatas ou resumos

Na primeira etapa, **Entrega** determina quando um canal envia seus eventos:

- **Imediata** envia uma mensagem por evento. Esse é o padrão, também para canais existentes.
- **Resumo a cada hora** reúne eventos e envia uma mensagem na próxima hora cheia.
- **Resumo diário** reúne eventos e envia uma mensagem às 8h, no horário do servidor.

Um resumo agrupa seus eventos por repositório e inclui um link para cada um. Ele também mostra quantas entradas da
[caixa de entrada](/docs/next/inbox) desses repositórios aguardam uma decisão. O Repovio não envia resumos sem eventos
novos e encurta os longos. Um resumo que falhou é reenviado por inteiro, mas nunca depois de uma entrega bem-sucedida.

Alertas de segurança abertos podem pular o resumo. **Enviar imediatamente a partir da gravidade** define a menor
gravidade que o Repovio envia na hora. O padrão é **Alta ou superior**; com **Nunca**, todos os alertas ficam no resumo.
Segredos expostos sem gravidade contam como alta.

Uma mudança no modo de entrega vale para eventos novos. Os que já aguardam ainda são enviados com seu resumo.

O fuso horário do servidor da API determina o resumo diário. As imagens Docker usam UTC. Para alterá-lo, defina `TZ` no
`.env`, por exemplo `TZ=Europe/Berlin`, e recrie o contêiner da API.

<a id="set-up-telegram"></a>

## Configurar o Telegram

1. Crie um bot com o [@BotFather](https://t.me/BotFather) no Telegram e copie o token.
2. Envie uma mensagem ao bot ou adicione-o ao grupo ou canal que receberá as notificações.
3. Adicione um canal do tipo **Telegram**. Informe o token em **Token do bot** e o ID numérico ou o `@name` de um canal
   público em **ID do chat**. IDs de grupos e canais são negativos.
4. Salve o canal e envie uma notificação de teste pela lista.

Depois da etapa 2, a resposta de `https://api.telegram.org/bot<token>/getUpdates` contém o ID numérico do chat. Nunca
compartilhe esse endereço, pois ele contém o token.

<a id="edit-test-and-remove"></a>

## Edite, teste e remova

O destino é criptografado em repouso. Você pode salvá-lo, mas não pode lê-lo novamente. A edição preserva suas
credenciais armazenadas, a menos que **Substituir configuração de destino** esteja selecionado. O tipo de canal não pode
ser alterado; crie um novo canal. Um canal migrado marcado como**Requer reconfiguração** não pode ser reativado até que
seu destino seja substituído. Os canais push do navegador usam assinaturas de usuários e rejeitam um segredo de destino
de transporte.

Use a ação de teste de linha para enviar uma notificação real ao destino configurado; ele não modifica os dados do
provedor. Revise o resultado em [Histórico de entrega](/docs/next/notification-history). Desative um canal para pausar a
entrega ou exclua-o quando não for mais necessário. A exclusão é executada imediatamente. Nunca cole credenciais em
capturas de tela ou relatórios de suporte.

Email, Gotify, ntfy, Discord, Telegram e destinos personalizados usam a CLI Apprise incluída na API; um servidor Apprise
separado não é necessário. Se uma solicitação falhar, tente novamente após a recuperação da API. Uma lista vazia
significa que nenhum canal configurado visível corresponde aos filtros; limpe os filtros ou crie um canal. Os detalhes
da falha na entrega contêm apenas mensagens de erro com dados sensíveis removidos.

<a id="find-out-why-a-delivery-failed"></a>

## Descobrir por que uma entrega falhou

Um teste que falhou mostra o motivo e o que verificar. O [histórico de entregas](/docs/next/notification-history) contém
o mesmo motivo, seguido do código de status do serviço, se houver.

O Repovio nunca armazena nem registra em log a saída completa de um serviço, pois ela pode conter credenciais.
