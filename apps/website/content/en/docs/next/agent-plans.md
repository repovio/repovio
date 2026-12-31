---
title: 'Agent plans'
description: 'Let a coding agent plan approved issues, review its plans, and change its prompts.'
---

An agent in your own network can work out a plan for an approved GitHub issue. You read the plan in the
[inbox](/docs/next/inbox) and decide what happens next. This is off by default.

<a id="from-the-issue-to-the-plan"></a>

## From the issue to the plan

1. Select **Approve and create plan** for an issue. The runner starts the agent with the title and description that you
   approved.
2. The agent works in an isolated copy of the repository. The runner checks the result, commits the changed files to a
   new branch, and posts the summary as a comment on the issue. The entry becomes **Planned**.
3. Read the plan. Select **Request changes** and describe them to continue the same chat. Each answer is a new revision.
4. Select **Approve plan**. The agent does not implement the plan yet. Do this yourself, for example on the branch.

If you withdraw the approval, or the title or description changes while the agent works, the runner stops the agent and
publishes nothing.

<a id="set-up-agent-plans"></a>

## Set up agent plans

1. Create a token for the runner with the permission **Work on approved issues with an agent** and follow the [setup
   guide for the n8n workflows](https://github.com/repovio/repovio/tree/main/integrations/n8n). Limit workflows that
   start with every push first, because they would run files that the agent wrote.
2. Under **Repository settings** > **Updates and automation**, select the agent and enter its project under **Coding
   agent**. Enter a name, never a path. The runner decides which program and directory belong to it.
3. Turn on **Let an agent plan approved issues** in the same tab and choose a time limit. The lower value of this limit
   and the one of the runner applies.

<a id="change-the-prompts"></a>

## Change the prompts

System administrators change the prompts for all repositories under **Settings** > **Prompts**, and for one repository
under **Repository settings** > **Updates and automation**. Managers find **Prompts for agents** on the page of their
repository. A changed prompt applies to new tasks only.

A prompt can contain these placeholders:

| Placeholder        | Replaced with                                        |
| ------------------ | ---------------------------------------------------- |
| `{{issue.number}}` | Number of the issue                                  |
| `{{issue.title}}`  | Title at the time of the approval                    |
| `{{issue.body}}`   | Description at the time of the approval              |
| `{{issue.url}}`    | Address of the issue                                 |
| `{{repository}}`   | Owner and name of the repository                     |
| `{{branch}}`       | Branch that Repovio chose for the issue              |
| `{{feedback}}`     | Your comment, only in the prompt for change requests |

The prompt for a plan must contain the description, and the one for change requests your comment. **Preview** shows the
result for an example issue. **Reset** removes your change.

<a id="if-a-plan-fails"></a>

## If a plan fails

The entry shows the reason. **Start again** continues the same chat.

- The runner refuses a step when its own configuration does not allow the repository or the project, or when the agent
  changed a protected file such as a workflow.
- If somebody pushed to the branch of the agent, reject the entry, take the rejection back, and approve it again. The
  agent then starts on a new branch.
- If the agent delivered no result, read the chat with the displayed ID. You can open it only in your local network.

<a id="security"></a>

## Security

Anyone may be able to write an issue. Repovio marks its title and description as text of a third party, and comments are
never sent to the agent. Read an issue completely before you approve it.

The agent has no access to GitHub or Repovio, but it can read the key of its model provider and send data to the allowed
hosts. Read the changed files before you use a branch.
