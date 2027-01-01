# Move an installation of the predecessor to Repovio

Repovio continues its predecessor project, whose last version is 1.8.0. An existing installation can move to Repovio with
its users, repositories, approvals, notification channels, and encrypted credentials. The databases are compatible:
Repovio contains all migrations of the predecessor unchanged, and adds the missing ones when it starts.

Plan a maintenance window, and try the steps with a copy of your data first. Keep the old configuration, its volume, and
the backup until you no longer need to go back.

## Before you start

1. Update the predecessor to version 1.8.0. This guide is tested only with this version.
2. Finish the work of the runner: wait until no job is running, and merge or close the pull requests that it opened.
   Repovio uses other branch names, so it does not continue them.
3. Decide on all agent plans that wait for a decision. Chats of the agent do not move to Repovio.
4. Turn off all workflows of the predecessor in n8n.

## Move the database

The predecessor uses PostgreSQL 17, and Repovio uses PostgreSQL 19. Follow [Upgrade to PostgreSQL 19](postgresql-19-upgrade.md)
with these changes:

- Run the backup in the directory of the predecessor, and everything else in a **new directory** with the files of Repovio.
- Copy the old `.env` into the new directory, and rename its variables before you start a container:

  | In the predecessor                             | In Repovio                                                 |
  | ---------------------------------------------- | ---------------------------------------------------------- |
  | Variables that start with the old product name | The same names that start with `REPOVIO_`                  |
  | …`_VERSION`                                    | `REPOVIO_VERSION`, with an exact version of Repovio        |
  | …`_API_PORT` and …`_WEB_PORT`                  | `REPOVIO_API_PORT` and `REPOVIO_WEB_PORT`                  |
  | No variable                                    | `REPOVIO_POSTGRES_VOLUME`, with the name of the new volume |

- Keep `TOKEN_ENCRYPTION_KEY` unchanged. Without this key, Repovio cannot read the credentials of your provider accounts,
  webhooks, and notification channels.
- Keep `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `SHADOW_DATABASE_URL`, and `AUTH_JWT_SECRET`
  unchanged, even if they contain the old product name.
- Keep the `WEB_PUSH_VAPID_…` variables unchanged.

The images are now `ghcr.io/repovio/repovio-api` and `ghcr.io/repovio/repovio-web`. The `compose.yml` of Repovio already
uses them.

Never run `docker compose down --volumes`, and never connect both installations to the same database.

## Check the result

1. Sign in again. Sessions and display settings in the browser do not move.
2. Open **Provider accounts** and synchronize one account. If this works, the encryption key is correct.
3. Send a test through one notification channel.
4. Enable browser notifications again on every device that uses them.

## Update webhooks and callbacks

The paths stay the same, and the stored webhook secrets stay valid. If you keep the public address, you do not have to
change anything at your providers.

If the address changes, update it in these places:

- `PUBLIC_URL`, `CORS_ORIGIN`, `NUXT_PUBLIC_API_BASE_URL`, `OIDC_CALLBACK_URL`, and `OAUTH_CALLBACK_URL` in `.env`
- The webhooks of your repositories, for example `https://repovio.example.com/api/v1/webhooks/github/<repository ID>`
- The callback addresses in your identity provider and in the OAuth applications of your providers

## Replace tokens

Repovio does not accept tokens of the predecessor, because its tokens start with another prefix.

1. Create new tokens under **Settings** > **API tokens** and **Settings** > **MCP access**, and for each runner under
   **Settings** > **Runners**. Runners and their assigned repositories are kept.
2. Enter the new tokens in your programs, MCP clients, and n8n.
3. Revoke the old tokens.

## Replace the runner

1. Install the files from [integrations/n8n](../integrations/n8n/README.md) in the new directory `/opt/repovio-runner`.
2. Copy your settings and credentials from the old directory: `repositories.txt`, `updates.json`, `work-items.json`,
   `agents.json`, `git-credentials`, and the token files. Keep their permissions.
3. Adapt paths that contain the old directory, also in the Git configuration of the runner's user.
4. Rename your own variables of the runner so that they start with `REPOVIO_`.
5. Import the workflows of Repovio into n8n, and select the new **Bearer Auth** credential. Remove the old workflows.
6. If you use agents, start the container of the agent from the new directory.

The default status labels now start with `repovio-`. Add this prefix to `labelPrefixes` in `work-items.json` if the
setting exists. Delete the old labels in GitHub when you no longer need them.

Limit workflows that start with a push also for the new branches `repovio/…`, as described in
[Check the repository](../integrations/n8n/README.md#check-the-repository).

## Go back

Stop Repovio, and start the predecessor in its old directory with its old volume and configuration. Changes that were made
in Repovio are missing there. Turn on the old runner workflows only after the new ones are turned off.
