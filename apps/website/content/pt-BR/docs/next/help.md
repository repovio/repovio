---
title: 'Ajuda e guias'
description: 'Veja guias curtos nas páginas do Repovio e configure o primeiro repositório.'
---

<a id="open-the-help"></a>

## Abrir a ajuda

Abra o menu do usuário e selecione **Ajuda**. As [configurações](/docs/next/settings) e a [busca](/docs/next/search) contêm a mesma entrada. Você só vê guias de páginas que sua função pode abrir.

<a id="guides"></a>

## Ver um guia

Selecione um guia na ajuda. O Repovio abre a página correspondente, destaca as funções mais importantes e as explica. Um guia nunca altera nada sozinho.

- **Avançar** e **Voltar** percorrem os passos. **Pular** ou `Escape` encerra o guia.
- O ícone de livro abre a seção correspondente deste manual em uma nova aba.
- Passos sobre algo que não está na página, como a entrada de uma lista vazia, são omitidos.

A ajuda mostra se um guia é novo ou se foi concluído, pulado ou atualizado. O Repovio guarda isso na sua conta, portanto vale em todos os seus dispositivos.

Um guia novo começa sozinho na primeira visita à página dele, mas não enquanto uma caixa de diálogo estiver aberta ou houver alterações não salvas. Para evitar isso, desative **Mostrar guias automaticamente** na ajuda. Para ver todos os guias novamente, selecione **Mostrar todos os guias novamente**.

<a id="first-repository"></a>

## Configurar o primeiro repositório

Em uma instalação vazia, o guia de configuração começa para administradores do sistema. Ele espera até que cada passo seja concluído:

1. Conecte uma [conta de provedor](/docs/next/provider-accounts).
2. Adicione um [repositório](/docs/next/repositories).
3. Salve um [segredo de webhook](/docs/next/provider-webhooks) no Repovio.
4. Crie você mesmo o webhook no provedor, porque o Repovio apenas lê dos provedores.
5. Aguarde a primeira entrega.

Você pode sair do guia a qualquer momento e continuar no primeiro passo pendente pela ajuda, pela busca ou por **Configurações → Sistema**. Também é possível continuar sem webhook ou sem esperar a entrega.

<a id="guide-problems"></a>

## Resolver problemas

- **Um guia não pode ser selecionado:** Ele explica uma única entrada, como um repositório. Fica disponível assim que você puder acessar uma.
- **Nenhum guia começa sozinho:** **Mostrar guias automaticamente** está desativado, ou você já concluiu ou pulou o guia dessa página. Você sempre pode vê-lo pela ajuda.
- **O guia de configuração espera a primeira entrega:** Execute um workflow no provedor. Se nada chegar, verifique o endereço público, o segredo e o evento do webhook.
