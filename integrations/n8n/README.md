# n8n workflows for package updates and labels

These files run on your own infrastructure. They look for newer package versions, report them to Repovio, and apply the
updates that you approve there. They can also show the status of issues and pull requests as labels. Users find the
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

As a system administrator, open **Settings** > **Runners** and select **Add runner**. Enter a name and assign the
repositories. Then create a token with the permission **Report packages and apply approved updates** and copy it. The
token is shown only once.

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

## Problems

- **No package data yet**: No runner has reported packages for your repositories. Check that the workflow in n8n is active
  and that the repository is assigned to the runner.
- **Outdated data**: The last check is more than 48 hours old. Check the executions of the workflow in n8n.
- **No labels**: Check that labels are turned on for the repository, that its status changed afterward, and that the name
  starts with an allowed prefix. An empty name in **Settings** turns off the label of a status.
- **Approval is not available everywhere**: The message names the reason, such as a missing runner, missing checks, or a
  provider other than GitHub. See [Prepare the repository](#prepare-the-repository).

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
