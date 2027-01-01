# n8n workflows for updates, labels, merges, and agents

These files run on your own infrastructure. They look for newer package versions, report them to Repovio, and apply the
updates that you approve there. They can also show the status of issues and pull requests as labels,
merge approved pull requests, and let an agent plan approved issues. Users find the
description of the approvals in the handbook under [Package updates](https://repovio.de/docs/next/package-updates) and
[Inbox](https://repovio.de/docs/next/inbox).

## How it works

1. An [n8n](https://n8n.io) workflow asks Repovio once a day which repositories are assigned to the runner.
2. For each repository that is also on the runner's own allowlist, the workflow starts a script on a host with Docker.
3. The script makes a shallow clone and lets [Renovate](https://docs.renovatebot.com) look for updates. Renovate runs in
   lookup mode and changes nothing.
4. The workflow sends the reduced result to Repovio.

n8n opens every connection. Neither Repovio nor the internet needs access to n8n or the host. The runner token is accepted
only for assigned repositories, and Repovio never sends the runner any provider credentials.

## Set up the runner

You need a self-hosted n8n instance and a Linux host with Bash, Git, and Docker that n8n can reach with SSH. Copy the
files from the version tag that matches your Repovio installation.

### 1. Register the runner

As a system administrator, open **Settings** > **Runners** and select **Add runner**. Enter a name. Then create a
token with the permission **Report packages and apply approved updates** and copy it. The token is shown only once.

Assign the runner to each repository: Open the repository, select **Repository settings** > **Updates and automation**,
choose the runner, and select **Save runner**.

### 2. Prepare the host

Create a separate user for the runner that may use Docker. Copy `lookup.sh` and `renovate-lookup.json` to
`/opt/repovio-runner` and make the script executable. Create `/opt/repovio-runner/repositories.txt` with one line per
allowed repository, consisting of its name in Repovio and the clone URL:

```text
owner/repository https://github.com/owner/repository.git
```

For a private repository, give the runner's user read-only access, for example with a read-only deploy key and an SSH
clone URL, or with the single token described below. Do not write a token into the clone URL.

Without a GitHub token, Renovate skips most GitHub Actions. To include them, create a fine-grained personal access token
that has only the default read access to public repositories. Save it as `/opt/repovio-runner/github-token`, readable only
for the runner's user.

One token can also replace the deploy keys of all private repositories. Give the token read access to **Contents**, save
it as `github-token`, and let Git use it for all clones of the runner's user. Then use clone URLs that start with
`https://`, still without a token. After you replace the token, run the first command again.

```bash
(umask 077; printf 'https://x-access-token:%s@github.com\n' "$(</opt/repovio-runner/github-token)" > /opt/repovio-runner/git-credentials)
```

```bash
git config --global credential.https://github.com.helper 'store --file /opt/repovio-runner/git-credentials'
```

Test the script as the runner's user:

```bash
/opt/repovio-runner/lookup.sh owner/repository | head -c 200
```

The output starts with `{"capturedAt":`.

### 3. Import the workflow

1. Import `lookup.json` into n8n.
2. In **Settings**, enter the URL of Repovio, the allowed repositories, and the path of the script.
3. In **List assigned repositories** and **Send inventory**, select a **Bearer Auth** credential with the runner token.
4. In **Look up updates**, select an **SSH Private Key** credential for the runner's user.
5. Execute the workflow once, check **Package updates** in Repovio, and then activate the workflow.

The workflow starts every day at 5:00 AM in the time zone of n8n. If a lookup fails, the other repositories are still
updated and n8n shows the execution as failed.

## Apply approved updates

The runner needs further files and a token with write access. Repovio never writes to a provider itself. It only offers
jobs, and the runner decides with its own allowlist which repositories it changes.

### Prepare the repository

The repository needs at least one GitHub Actions workflow that runs for pull requests. Without successful checks, the
runner never merges. In Repovio, a system administrator turns on **Allow updates for this repository** in the tab
**Updates and automation** of the repository.

Turn off version updates of other tools such as Dependabot, or both create pull requests for the same packages.

### Prepare the host

1. Copy `apply.sh`, `apply.mjs`, `changes.mjs`, and `repair.sh` to `/opt/repovio-runner` and make both `.sh` files executable.
2. Create a fine-grained personal access token for the allowed repositories only. Renovate requires read and write access
   to **Commit statuses**, **Contents**, **Issues**, **Pull requests**, and **Workflows**. Add read-only access to
   **Actions** and **Dependabot alerts**. Use a separate account if possible, because its owner appears as the author.
3. Save the token as `/opt/repovio-runner/update-token`, readable only for the runner's user.
4. Create `/opt/repovio-runner/updates.json`. A repository that is missing in this file is never changed:

```json
{
  "owner/repository": {
    "mergeMethod": "squash",
    "repairRules": ["regenerate-lockfile", "format", "add-changeset"],
    "repairImage": "node:24-bookworm",
    "changesetPackages": ["package-name"]
  }
}
```

All settings of a repository are optional:

| Setting             | Meaning                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `mergeMethod`       | `squash` (default), `merge`, or `rebase`. The repository must allow it.                       |
| `repairRules`       | Rules that may run when a check fails, see below. Default: none.                              |
| `repairImage`       | Image with Node.js and Bash that matches the repository. Default: `node:24-bookworm`.         |
| `changesetPackages` | Packages that `add-changeset` lists in the changeset. Each one receives a patch version bump. |

The repair rules support npm, pnpm, and Yarn 2 or later:

| Rule                  | What it does                                                                   | What it may change                                    |
| --------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `regenerate-lockfile` | Updates the lockfile without running install scripts                           | Lockfiles                                             |
| `format`              | Installs the packages without install scripts and runs the `format` script     | Existing files, except workflows and package versions |
| `add-changeset`       | Adds a [changeset](https://github.com/changesets/changesets) with the versions | One new file in `.changeset`                          |

Repovio learns about the configured rules with the next package lookup.

### Import the update workflow

1. Import `apply.json` into n8n.
2. In **Settings**, enter the URL of Repovio, the allowed repositories, and the path of `apply.sh`.
3. In **List assigned repositories**, **Claim job**, **Extend lease**, and **Report result**, select the **Bearer Auth**
   credential with the runner token.
4. In **Start job** and **Get status**, select the **SSH Private Key** credential.
5. Activate the workflow and approve a small patch update first.

The workflow asks for a job every minute. If n8n or the host restarts, Repovio offers the job again after ten minutes. The
runner then continues with the existing pull request instead of creating a second one.

The log of a job stays on the host for a week, in `~/.local/state/repovio-runner/jobs`. Repovio receives only the outcome.

## Allow AI repairs

A manager can allow one AI attempt for an update whose repair rules did not help. The runner then starts a session in a
linked project of [OpenCode](https://opencode.ai). The session can only read and edit files. It has no shell and no
network access, so it cannot run the tests, push, or merge. If it changes a workflow, a symbolic link, or the
configuration of OpenCode, the runner discards the whole repair.

This step requires OpenCode 2 with a configured model provider. Prepare the host where OpenCode runs:

1. Set up the host as described in [Prepare the host](#prepare-the-host), with a separate user for the runner. Also
   copy `ai-repair.mjs` to `/opt/repovio-runner`.
2. Start OpenCode with a password: `OPENCODE_PASSWORD=… opencode serve`. Save the same password as
   `/opt/repovio-runner/opencode-password`, readable only for the runner's user.
3. Clone the repository for the user of OpenCode if necessary, and give both users access with a shared group. In this
   example, `coder` runs OpenCode and `runner` is the runner's user:

   ```bash
   sudo groupadd repovio-coding
   sudo usermod -aG repovio-coding coder
   sudo usermod -aG repovio-coding runner
   sudo install -d -o coder -g repovio-coding -m 2775 /srv/projects/repository.repovio
   sudo chgrp -R repovio-coding /srv/projects/repository
   sudo chmod -R g+rwX /srv/projects/repository
   sudo find /srv/projects/repository -type d -exec chmod g+s {} +
   sudo -u coder git -C /srv/projects/repository config core.sharedRepository group
   sudo -u coder git config --global --add safe.directory '/srv/projects/repository.repovio/*'
   ```

   Restart OpenCode afterward so that it uses the new group.

4. Add the project to the repository in `/opt/repovio-runner/updates.json`:

   ```json
   {
     "owner/repository": {
       "codingProjects": {
         "project": {
           "directory": "/srv/projects/repository",
           "url": "http://127.0.0.1:4096",
           "model": { "providerID": "provider", "id": "model" }
         }
       }
     }
   }
   ```

   `url` defaults to the value shown. Without `model`, OpenCode uses its default model.

5. In Repovio, open the tab **Updates and automation** of the repository. Under **Coding agent**, select **OpenCode** and
   enter the name of the project, here `project`. Then set the time limit in the section for package updates.
6. Import `ai-repair.json` into n8n and configure it like `apply.json`. Select the **SSH Private Key** credential for the
   host where OpenCode runs. It may be another host than the one for `apply.json`.

Each session works in its own directory in `/srv/projects/repository.repovio`, on a local branch named `repovio-ai/…`. The
runner removes it after a week when the next AI repair starts.

## Show the status as labels

The runner can show the status of each issue and pull request from the inbox as a label in GitHub. Labels are only a
display: if someone changes one in GitHub, Repovio keeps its status. The default labels start with `repovio-`.

### Prepare the host

1. Copy `work-item.sh` and `work-item.mjs` to `/opt/repovio-runner` and make `work-item.sh` executable.
2. Create a fine-grained personal access token for the allowed repositories only, with read and write access to
   **Issues** and **Pull requests**. Use a separate account if possible, because its owner appears as the author.
3. Save the token as `/opt/repovio-runner/work-item-token`, readable only for the runner's user.
4. Create `/opt/repovio-runner/work-items.json`. A repository that is missing in this file is never changed:

```json
{
  "owner/repository": {
    "kinds": ["LABEL"],
    "labelPrefixes": ["repovio-"]
  }
}
```

The runner only sets and removes labels that start with one of the `labelPrefixes`. If you choose other names in Repovio,
adapt the prefixes. Without this setting, only `repovio-` is allowed.

### Import the label workflow

1. In Repovio, open **Settings** > **API tokens** and create a token for this runner with the permission **Set status
   labels**. You can also use one token for all workflows of the runner.
2. Import `labels.json` into n8n.
3. In **Settings**, enter the URL of Repovio, the allowed repositories, and the path of `work-item.sh`.
4. In **List assigned repositories**, **Claim task**, and **Report result**, select a **Bearer Auth** credential with the
   token.
5. In **Perform task**, select the **SSH Private Key** credential.
6. Activate the workflow.
7. In Repovio, a system administrator turns on the labels in the tab **Updates and automation** of the repository.

Existing entries receive a label with their next status change. If GitHub is not available, Repovio offers the task again
after ten minutes. A task that the runner refuses is not repeated; the next status change creates a new one.

## Merge approved pull requests

Use the same host as for the labels. The workflow has its own tokens and its own switch.

1. Create a token for Repovio under **Settings** > **API tokens** with the permission **Merge approved pull requests**.
2. Give the token in `/opt/repovio-runner/work-item-token` read and write access to **Contents** and **Pull requests**, and
   read access to **Issues**, **Actions**, and **Commit statuses**. If the host also sets labels, **Issues** needs write
   access. **Contents** lets the token change code, so allow only the repositories that need it.
3. In `/opt/repovio-runner/work-items.json`, add `MERGE` to the `kinds` of the repository. Set `mergeMethod` to `merge`,
   `rebase`, or `squash` if you do not want the default `squash`:

   ```json
   {
     "owner/repository": {
       "kinds": ["LABEL", "MERGE"],
       "mergeMethod": "squash"
     }
   }
   ```

4. Import `merge.json` into n8n, and set it up like [the label workflow](#import-the-label-workflow) with the new token.
5. In Repovio, open the tab **Updates and automation** of the repository and turn on **Merge approved pull requests**.

Only approvals from now on lead to a merge. Pull requests that you approved earlier stay open. To merge one of them,
withdraw its approval and approve it again.

## Let an agent plan approved issues

The agent can run commands, and it reads texts that other people wrote. It therefore runs in its own container without any
access to GitHub, Repovio, or your network. Only the runner outside of this container has the token for GitHub.

You need the host of the [label workflow](#show-the-status-as-labels) with Docker 28 or later, Docker Compose, and an API
key for the model of your agent.

### Check the repository

> **Warning:** The runner pushes files that an agent wrote to a branch. Workflows that start with every push then run code
> of the agent, such as a changed `package.json` or test, and **can use the secrets of the repository**.

Before you turn on agent tasks, limit what a push to a branch `repovio/issue-…` can do:

- Limit `on: push` to your main branches, for example with `branches: [main]`.
- Keep secrets in [environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
  that allow only protected branches.
- Protect the main branch, so that the token of the runner cannot push to it.

### Start the container of the agent

1. Copy the directory `agent` to `/opt/repovio-runner/agent`.
2. Copy `agent.env.example` to `agent.env`. Enter a random `OPENCODE_PASSWORD` and the key of the model provider. Use a
   separate key with a spending limit, because the agent can read it.
3. Check `allowlist.txt`. The agent reaches only these hosts. Remove the providers and registries that you do not need.
4. Start the container:

   ```bash
   cd /opt/repovio-runner/agent && docker compose up --build --detach
   ```

5. Pass the addresses of Repovio, n8n, and other services of your network to the check. Continue only if all rules hold:

   ```bash
   ./check.sh repovio.example.com:443 n8n.example.com:443
   ```

The built-in prompts use the skills of [Spec Kit](https://github.com/github/spec-kit) in your
repository, so you do not have to install skills in the container. Without Spec Kit, the agent writes the specification,
the plan, and the tasks itself.

### Prepare the host for agents

1. Copy `agent.sh`, `agent.mjs`, and `changes.mjs` to `/opt/repovio-runner` and make `agent.sh` executable.
2. Create a separate fine-grained personal access token for the allowed repositories. It needs read and write access to
   **Contents** and **Issues**. Do not add **Workflows**, so that GitHub also refuses changed workflows.
3. Save the token as `/opt/repovio-runner/agent-token`, readable only for the runner's user.
4. Create `/opt/repovio-runner/agents.json`. The runner refuses every other repository, agent, and project:

   ```json
   {
     "owner/repository": {
       "kinds": ["PLAN"],
       "timeLimitMinutes": 120,
       "projects": [
         {
           "agent": "OPENCODE",
           "key": "repository",
           "directory": "repository",
           "model": { "providerID": "anthropic", "id": "model" }
         }
       ]
     }
   }
   ```

| Setting            | Meaning                                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| `kinds`            | Tasks that the runner may perform in this repository. Required.                                          |
| `timeLimitMinutes` | Highest time limit on this host. The lower value of this setting and the one in Repovio applies.         |
| `allowedPaths`     | Protected files that the agent may still change, such as `.claude/skills/`. Default: none.               |
| `agent`, `key`     | Agent and name of the project, as in Repovio. The agent is `OPENCODE`, `CLAUDE`, `CODEX`, or `CUSTOM`.   |
| `directory`        | Name of a folder in the volume of the agent. The runner creates it.                                      |
| `model`            | Model of the agent. For OpenCode, enter the provider and the ID, and for Claude Code and Codex the name. |
| `command`          | Program and arguments of your own script. Only for `CUSTOM`.                                             |

Your own script runs in the container of the agent, in the copy of the repository. It reads the prompt from its input and
prints the ID of the chat as its first line. To continue a chat, it gets the ID in `REPOVIO_SESSION_ID`. Exit code 44 means
that this chat does not exist anymore. The runner then starts the script again without it. Every other exit code except 0 is
a failure.

### Import the agent workflow

1. Create a token for Repovio under **Settings** > **API tokens** with the permission for agent tasks only.
2. Import `agent.json` into n8n. In **Settings**, enter the URL of Repovio, the allowed repositories, and the path of
   `agent.sh`.
3. In **List assigned repositories**, **Claim task**, **Extend lease**, and **Report result**, select a **Bearer Auth**
   credential with this token.
4. In **Send task**, **Start task**, **Get status**, and **Cancel task**, select an **SSH Private Key** credential for the
   runner's user.
5. Activate the workflow.

### Create the first plan

1. In Repovio, open the tab **Updates and automation** of the repository. Under **Coding agent**, select the agent and enter
   the `key` of the project.
2. Under **Automation**, turn on **Let an agent plan approved issues**.
3. Approve a small issue in the inbox. The plan appears there when the agent is finished.

Tasks run one after the other. A task waits while another one is running.

### Show the chats in OpenChamber

An OpenChamber that already runs is connected to another OpenCode server and does not show these chats. Start a second one
in the isolated network: copy `openchamber.env.example` to `openchamber.env`, enter both passwords, and run
`docker compose --profile openchamber up --detach`. Only the host can open it, at `http://127.0.0.1:3000`. To open it from
other computers in your network, set `OPENCHAMBER_LISTEN` in the file `.env`, or use your reverse proxy. Do not publish it
on the internet, because it offers a terminal.

OpenChamber lists the chats of the agent under **In work**, not under their project. To see them in both places, open
**Customize sections** in the sidebar and turn on **Also in projects** for **In work**. To move a single chat back to its
project, select **Mark done** in its menu. This deletes nothing.

OpenChamber shows only chats of OpenCode. To continue a chat of Claude Code or Codex, open a shell in the container, change
to `/projects/<directory>.repovio/<folder of the issue>`, and run `claude --resume <ID>` or `codex resume <ID>`.

## Problems

- **No package data yet**: No runner has reported packages for your repositories. Check that the workflow in n8n is active
  and that the repository is assigned to the runner.
- **Outdated data**: The last check is more than 48 hours old. Check the executions of the workflow in n8n.
- **No labels**: Check that labels are turned on for the repository, that its status changed afterward, and that the name
  starts with an allowed prefix. An empty name in **Settings** turns off the label of a status.
- **Approval is not available everywhere**: The message names the reason, such as a missing runner, missing checks, or a
  provider other than GitHub. See [Prepare the repository](#prepare-the-repository).

### A plan failed

The entry shows the reason in the inbox. **Start again** creates a new task that continues the same chat.

- **The runner does not allow this step**: An allowlist does not contain the repository or the project, or the agent changed
  a protected file.
- **The branch has a new commit**: Somebody pushed to the branch of the agent. Reject the entry, select **Reconsider**, and
  approve it again, so that the agent starts on a new branch.
- **The chat with the agent failed** or **The agent delivered no result**: Read the chat. The key or the model may be wrong,
  or the agent did not write a summary.

`/home/<user>/.local/state/repovio-runner/agent/tasks/<ID>/log` on the host contains the messages of the runner for a week.

### A merge failed

The entry shows the reason in the inbox. **The runner does not allow this step** means that an allowlist does not contain
the repository or `MERGE`. **The runner reported an error** usually means that the token for GitHub lacks a permission. The
output of **Perform task** in n8n contains the details.

## Keep the runner secure

- A user who may use Docker has far-reaching control over the host. Use a dedicated host or virtual machine if other
  services run there.
- Revoke a token in **Settings** > **API tokens** if it may be exposed. It stops working immediately. Revoking a runner
  in **Settings** > **Runners** revokes all its tokens.
- Renovate is pinned to a tested version in `lookup.sh`. Set `RENOVATE_IMAGE` to try another version.

If the runner applies updates, also consider the following:

- The write token exists only on the host. It is never sent to Repovio or n8n.
- Repair rules run code of the repository and its packages. They run in a separate container that receives only the files
  of the branch, but neither the token nor the Git directory. Afterward, the runner checks which files changed.
- That container can still reach the network. Restrict access to your internal network on the host if necessary.
- Protect the default branch and require the checks there. GitHub then enforces them independently of the runner.
- A user who can start `apply.sh` with SSH can write to all repositories in `updates.json`. Protect the SSH key in n8n.

If you allow AI repairs, also consider the following:

- Logs and package names can contain instructions from third parties. The runner marks them as untrusted data, but a model
  can still follow them. The restrictions of the session therefore do not depend on the model.
- OpenCode enforces these restrictions, not the operating system. Run OpenCode as a user who can read neither the write
  token nor other secrets.
- The files of the branch and the logs are sent to the model provider that you configured in OpenCode.
- The workflows of the repository run the changed code before you review it, like for every pull request. Do not give
  workflows for pull requests access to secrets that they do not need.
- Review the changes in the pull request before you confirm the merge.

If you allow merges or agent tasks, also consider the following:

- A user who can start `work-item.sh` with SSH can perform the allowed tasks in all repositories in `work-items.json`.
  This includes merges if `MERGE` is allowed. Protect the SSH key in n8n.
- The agent can read the key of its model provider and everything in its container, also the copies of other repositories
  and issues. It can send data to the hosts in `allowlist.txt`. Use a key with a spending limit, and use a separate
  container for repositories that must not see each other.
- The runner removes neither mistakes nor bad intentions from a plan. Read the changed files before you use the branch.
- A user who can start `agent.sh` with SSH can publish branches and comments in all repositories in `agents.json`.
- Run `check.sh` again after every change of the container, the network, or Docker.
