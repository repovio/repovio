---
title: 'Global search'
description: 'Find pages, actions, repositories, issues, pull requests, and workflow runs.'
---

<a id="search-the-installation"></a>

## Search the installation

Open search from the app bar or press `Ctrl+K`, `Cmd+K`, or `/`. Without an entry, it lists the pages and actions that your account can use. From two characters on, it also finds repositories, issues, pull requests, and workflow runs. System administrators also find provider accounts.

- Enter a number such as `264` or `#264` to see the issues and pull requests with this number first.
- Move with the arrow keys, open a result with `Enter`, and close the search with `Escape`. Workflow runs open at the provider.
- Actions add repositories, a provider account, or a notification channel, change the color mode or the language, open the help, the handbook, or the keyboard shortcuts, and sign you out.

If a group cannot be loaded, the other results stay visible. Select **Try again** in this group. Search only uses data that Repovio already synchronized.

<a id="access-and-failure-states"></a>

## Access and failure states

Resource search uses the current user's repository permissions. Provider-account results are limited to administrators.
No results can mean a short query, no matching retained records, or insufficient membership. Try a more specific name
and inspect the repository/job if synchronized data is missing. Loading is shown while a query runs. On a request error,
retry the query after API connectivity recovers. Search never reveals provider tokens or notification credentials.
