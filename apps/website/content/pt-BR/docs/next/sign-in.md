---
title: 'Faça login'
description: 'Use credenciais locais ou OpenID Connect e encerre uma sessão com segurança.'
---

<a id="local-sign-in"></a>

## Login local

Abra `/auth/signin`, insira o nome de usuário e a senha locais e selecione **Entrar**. Aguarde até que a autenticação
termine. As credenciais rejeitadas deixam você no formulário; verifique o nome de usuário e pergunte ao operador de
implantação sobre [recuperação de senha](/docs/next/authentication#reset-a-forgotten-password). Repovio não possui fluxo
de redefinição de senha de e-mail.

Uma nova instalação abre [Configuração de primeira execução](/docs/next/setup). Depois de autenticados, a navegação e os
resultados dependem da sua função e das associações ao repositório. Um painel vazio não significa falha no login.

<a id="openid-connect"></a>

## Conexão OpenID

Quando um administrador ativar OIDC, use o botão de login do provedor adicional. Conclua a autenticação na própria
página do provedor de identidade e deixe o retorno de chamada terminar. Um mapeamento de grupo negado, uma transação
expirada ou uma falha no provedor retorna um erro; iniciar uma nova tentativa de login. OIDC nunca vincula uma conta
local existente combinando seu e-mail.

O login OIDC é separado das conexões do provedor OAuth. Autentica um usuário Repovio; ele não conecta repositórios
GitHub, GitLab, Forgejo ou Gitea. Os nomes e senhas gerenciados por identidade devem ser alterados no provedor de
identidade.

<a id="temporarily-unavailable"></a>

## O Repovio está temporariamente indisponível

Se o Repovio não conseguiu verificar sua sessão, ele mostra esta mensagem no lugar da página. Você não foi desconectado. Aguarde um momento e selecione **Tentar novamente** para abrir a página.

Se a mensagem continuar, a API não está em execução, não pode ser acessada pelo proxy reverso ou não consegue acessar o banco de dados. Os administradores verificam o endpoint `/api/health` e o log da API, conforme descrito em [Implantação](/docs/next/deployment).

A mensagem também aparece após muitas solicitações. Cada endpoint aceita 120 solicitações por minuto do mesmo endereço e depois responde com o status `429`. Atrás de um proxy reverso, todos os usuários podem compartilhar esse limite.

<a id="sign-out"></a>

## Sair

Escolha sair no menu do usuário. Sair remove a sessão do navegador sem excluir repositórios, alterar credenciais do
provedor ou modificar recursos do provedor. Em um dispositivo compartilhado, saia quando terminar. Se uma sessão de API
expirar, faça login novamente antes de tentar novamente a ação que falhou. O login com senha local permanece disponível
quando OIDC está ativado.
