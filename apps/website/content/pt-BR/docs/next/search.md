---
title: 'Pesquisa global'
description: 'Encontre páginas, ações, repositórios, issues, pull requests e execuções de workflow.'
---

<a id="search-the-installation"></a>

## Pesquise a instalação

Abra a busca na barra do aplicativo ou pressione `Ctrl+K`, `Cmd+K` ou `/`. Sem texto, ela lista as páginas e ações que sua conta pode usar. A partir de dois caracteres, também encontra repositórios, issues, pull requests e execuções de workflow. Administradores do sistema também encontram contas de provedor.

- Digite um número como `264` ou `#264` para ver primeiro as issues e os pull requests com esse número.
- Mova-se com as setas, abra um resultado com `Enter` e feche a busca com `Escape`. As execuções abrem no provedor.
- As ações adicionam repositórios, uma conta de provedor ou um canal de notificação, mudam o modo de cor ou o idioma, abrem a ajuda, o manual ou os atalhos de teclado e encerram a sessão.

Se um grupo não puder ser carregado, os outros resultados continuam visíveis. Selecione **Tentar novamente** nesse grupo. A busca usa apenas dados que o Repovio já sincronizou.

<a id="access-and-failure-states"></a>

## Acesso e estados de falha

A pesquisa de recursos usa as permissões de repositório do usuário atual. Os resultados da conta do provedor são
limitados aos administradores. Nenhum resultado pode significar uma consulta curta, nenhum registro retido
correspondente ou associação insuficiente. Tente um nome mais específico e inspecione o repositório/trabalho se faltarem
dados sincronizados. O carregamento é mostrado enquanto uma consulta é executada. Em caso de erro de solicitação, tente
novamente a consulta após a recuperação da conectividade da API. A pesquisa nunca revela tokens de provedor ou
credenciais de notificação.
