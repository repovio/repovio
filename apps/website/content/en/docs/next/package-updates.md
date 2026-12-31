---
title: 'Package updates'
description: 'See new versions of your packages and approve them for a runner.'
---

**Package updates** lists newer versions of the packages in your repositories. Repovio does not look for updates itself
and never writes to a provider. A [runner](/docs/next/runners) in your own network does both and opens every connection
itself.

<a id="review-updates"></a>

## Review updates

Every user sees the updates of the assigned repositories. Updates that fix an open vulnerability are marked, but only
for users who can read the security alerts of the repository. Repovio warns you when the last check of a repository is
more than 48 hours old.

<a id="approve-updates"></a>

## Approve updates

Managers of a repository approve exact versions. Only GitHub repositories are supported.

1. Select the updates in the table, also of several repositories. The selection stays when you change the page or the
   filters.
2. Select **Approve selection** and check the planned pull requests: one for the patch and minor updates of each
   repository, and one for each major update.
3. Confirm the dialog. If a part fails, the failed updates stay selected.

<a id="after-the-approval"></a>

## After the approval

1. The runner creates a pull request with exactly the approved versions. If it finds other versions, it writes nothing
   and the update ends.
2. The workflows of the repository test the pull request. When all checks pass, the runner merges patch and minor
   updates. A major update waits until you confirm the merge.
3. When a check fails, the runner tries each configured repair rule once. If that does not help, the update shows
   **Needs help**. Fix the pull request yourself or allow an AI repair.

You can cancel an update at any time before the merge. An existing pull request stays open.

<a id="set-up-a-repository"></a>

## Set up a repository

1. The repository needs a workflow that runs for pull requests. Without successful checks, the runner never merges.
2. As a system administrator, open **Repository settings** > **Updates and automation** and turn on **Allow updates for
   this repository**.
3. Assign the repository to a [runner](/docs/next/runners) and follow the
   [setup guide for the n8n workflows](https://github.com/repovio/repovio/tree/main/integrations/n8n).

<a id="allow-an-ai-repair"></a>

## Allow an AI repair

AI is optional and never starts on its own. A manager can allow exactly one attempt per update. A coding session then
gets the files of the pull request and the logs of the failed checks, and it can only change files. Afterward, you
always confirm the merge.

The files and logs go to the model provider that you configured. Logs can contain instructions from third parties, so
review the changes before you confirm the merge.
