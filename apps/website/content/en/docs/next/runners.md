---
title: 'Runners'
description: 'Register programs in your own network and assign repositories to them.'
---

A runner is a program in your own network that works on assigned repositories. It opens every connection itself and
never receives the credentials of your provider accounts.

With the right permission, a runner reports packages and applies [package updates](/docs/next/package-updates) that you
approve. Other kinds of jobs follow in later versions.

<a id="add-a-runner"></a>

## Add a runner

1. As a system administrator, open **Settings** > **Runners** and select **Add runner**.
2. Enter a name. The runner has no repositories at first.
3. Create a token with the required permissions and copy it into the secret store of the runner. You can add further
   tokens later with **Create token**.

<a id="assign-a-runner"></a>

## Assign a runner to a repository

1. As a system administrator, open the repository and select **Repository settings** > **Updates and automation**.
2. Select the runner under **Runner** and then **Save runner**. **No runner** clears the assignment.

A repository can have at most one runner. If you change or clear the assignment, the previous runner loses access to
this repository immediately. Work that it has already started is offered to the new runner after at most ten minutes.

If a token is limited to selected repositories, it does not cover repositories that you assign later. Create a new token
for them.

<a id="token-permissions"></a>

## Token permissions

Tokens of a runner offer the permissions **Report packages and apply approved updates**, **Set status labels**, **Merge
approved pull requests**, and **Work on approved issues with an agent**. The first permission also covers package data
and update jobs. The second permission covers the label tasks of the [inbox](/docs/next/inbox). The last two permissions
cover merges and [agent plans](/docs/next/agent-plans). The token covers only repositories that are assigned to the
runner.

A token depends on the account that created it. It stops working if this account is deleted or loses the administrator
role.

<a id="connect-a-runner"></a>

## Connect a runner

```bash
curl --header "Authorization: Bearer $REPOVIO_TOKEN" https://repovio.example.com/api/v1/runner/repositories
```

The answer contains the identifier, provider, address, owner, and name of each enabled repository. Repovio shows the
time of the last contact in the list of runners.

<a id="revoke-a-runner"></a>

## Revoke a runner

Select **Revoke** next to the runner. All its tokens stop working immediately, and its repositories become available for
another runner.
