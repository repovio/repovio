---
title: 'Inbox'
description: 'Read issues and pull requests, and approve or reject them on a computer or a phone.'
---

The **Inbox** collects the issues and pull requests of your repositories that wait for a decision. The number in the
navigation shows how many entries wait.

<a id="read-and-decide"></a>

## Read and decide

**Needs decision** contains new entries, **In progress** approved ones, and **Finished** completed and rejected ones.
The list is grouped by repository. Filter it by type or repository, or move through it with the arrow keys.

An entry shows its description, comments, and history. For a pull request, the branches and the workflow status come
first. Repovio reads the comments from the provider when you open an entry, currently only for GitHub.

Managers of the repository and system administrators can decide; other users can only read. API tokens cannot decide.
You can reject several entries at once, but you approve each entry on its own. Select **Undo** to take a decision back.

<a id="status"></a>

## Status

**New** waits for your decision, and **Approved** means that you approved the displayed content. A **Rejected** entry
stays open at the provider. **Done** means that the issue was closed or the pull request was merged or closed.

**Planned** means that the plan of an agent waits for your decision, and **In progress** that you approved the plan.
**Failed** shows the reason of a failed step; select **Start again** after you fixed the cause. An entry that is opened
again at the provider becomes **New** again.

<a id="when-an-approval-expires"></a>

## When an approval expires

An approval applies only to the content that you saw. The entry becomes **New** again when:

- the title or description of an issue changes,
- a pull request receives a new commit or another target branch,
- the user who approved it can no longer manage the repository.

If the content changes while you read it, Repovio refuses your decision and shows the new content.

<a id="what-an-approval-does"></a>

## What an approval does

Repovio only reads from your providers and stores the approval. In GitHub repositories, a [runner](/docs/next/runners)
can act on it: it merges approved pull requests or lets an [agent plan approved issues](/docs/next/agent-plans). Both
are off by default.

You decide on pull requests of [package updates](/docs/next/package-updates) on the page of the update. The inbox links
to it.

<a id="merge-approved-pull-requests"></a>

## Merge approved pull requests

After your approval, the runner waits until all checks of the approved commit have passed and then merges the pull
request. It never merges another commit or target branch and cannot bypass the protection of a branch.

You cannot approve a draft or a pull request without any known check. If a check fails or none appears within an hour,
the entry becomes **Failed**. Fix the cause and select **Start again**.

Create a token for the runner with the permission **Merge approved pull requests** and follow the [setup guide for the
n8n workflows](https://github.com/repovio/repovio/tree/main/integrations/n8n). Then turn on **Merge approved pull
requests** under **Repository settings** > **Updates and automation**. Only approvals from then on lead to a merge.

<a id="show-the-status-as-labels"></a>

## Show the status as labels

A [runner](/docs/next/runners) can show the status as a label in GitHub repositories. This is off by default. The labels
only show the status: if you change them at the provider, the status in Repovio stays the same.

1. Create a token for the runner with the permission **Set status labels** and follow the
   [setup guide for the n8n workflows](https://github.com/repovio/repovio/tree/main/integrations/n8n).
2. As a system administrator, open **Repository settings** > **Updates and automation** and turn on **Show the status as
   a label**.
3. Change the label names under **Settings** > **System** if needed. An empty name sets no label. The runner accepts
   only names with its configured prefix, `repovio-` by default.

Only later status changes set a label. After several quick changes, the runner sets only the last status.
