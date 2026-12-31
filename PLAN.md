# Repovio Monorepo and Release Plan

## Summary

Build Repovio as a pnpm/Nx monorepo with:

- `apps/api`: NestJS REST API with Fastify, shared Zod contracts, Prisma, PostgreSQL, CASL, and `@querry-kit/nest`.
- `libs/schemas`: Framework-independent Zod request, query, response, and derived form contracts.
- `apps/website`: Independently versioned Nuxt product website and multilingual documentation in `content/`.
- `apps/web`: Nuxt 4 single-page dashboard with Pinia, Nuxt UI, and `@querry-kit/nuxt`.
- A Docker Compose production stack containing API, web, and PostgreSQL.
- GitHub Actions for linting, testing, and Changesets-driven Docker releases.

Follow the structure and conventions of:

- Frontend: `/mnt/projects/gerima/gerima-monorepo/apps/machine-admin-web`
- API: `/mnt/projects/gerima/gerima-monorepo/apps/machine-admin-api`

Do not copy Machine Admin domain models or endpoints.

## Technical Baseline

- Use Node.js 26.15.1, pnpm 12.31.0 via Corepack, and the existing TypeScript compiler aliases.
- Load and validate API environment variables with `envalid`; use `dotenv` only to load local environment files before validation.
- Configure the existing TypeScript compiler aliases at the workspace root and verify it in CI with API and web typechecks. Re-evaluate
  TypeScript 7 when the lint and import-organization toolchain supports its compiler API.
- Use strict TypeScript settings unless a framework-generated configuration requires an explicit compatibility override.
- Use Prettier, ESLint, JSDoc/TSDoc, and explicit types for exported APIs.

## API Implementation

- Use a versioned REST API under `/api/v1`, Swagger/Scalar documentation under `/docs`, and a health endpoint under `/api/health`. The health response must later report the API/database state and the last known connection or sync status for configured GitHub, GitLab, and Forgejo accounts, without exposing credentials or triggering provider requests.
- Maintain an `apps/api/bruno` collection with documented environments and request examples for manual API verification. Keep credentials in Bruno secret variables, and update the collection as protected endpoints are added.
- Structure every feature as a Nest module with module, service, controller, shared Zod schemas, inferred types, and tests.
- Split Prisma schemas by domain, following the Machine Admin API layout.
- Use `@querry-kit/nest` for:
  - `QueryService`-based resource services;
  - pagination, filtering, sorting, and field selection;
  - `ResourceQuery.query` and `ResourceQuery.findById`;
  - Explicit response mapping with the active CASL ability.
- Use JWT bearer authentication with local username/password accounts and an initial admin created from environment variables.
- Define CASL roles and capabilities:
  - `SYSTEM_ADMIN`: unrestricted Repovio administration.
  - `VIEWER`: read-only access to explicitly assigned repositories.
  - `MANAGER`: viewer access plus configuration access for assigned repositories.
- Enforce repository permissions in database queries, not only in response serialization.

Implement these feature modules:

- `auth`, `users`, `provider-accounts`, `repositories`, `workflow-runs`, `dashboard`, `jobs`, `notifications`, `webhooks`,
  `sync`, `init`, `health`, `api-tokens`, and `runners`.

Persist at least:

- provider account and encrypted read-only access token;
- optional self-hosted GitLab or Forgejo base URL;
- optional deployment-owned GitHub App with encrypted private key/webhook secret and installation-backed accounts;
- tracked repository and direct repository membership;
- local user groups, user-group memberships, and additive Viewer/Manager repository group grants;
- workflow whitelist and blacklist glob patterns, with blacklist precedence;
- provider run ID, repository, workflow name, URL, start time, completion time, duration, and normalized status;
- global retention policy and optional repository override;
- notification channels, rules, delivery attempts, and delivery outcome;
- API tokens with a hashed secret, selected permissions, and a repository scope;
- runners with their repository assignments and last contact.

Normalize provider statuses into:

`queued`, `running`, `success`, `failed`, `cancelled`, `skipped`, and `unknown`.

Provider integration must be read-only:

- Read repository and run data from GitHub Actions, GitLab pipelines, and Forgejo Actions.
- Never create, modify, start, stop, or rerun provider workflows.
- Poll tracked repositories on a configurable schedule.
- Accept manually configured, signature-validated provider webhooks to trigger targeted syncs.
- Support shared organization webhooks and GitLab group webhooks, scoped to a Provider Account and tracked repositories.
- Do not create or modify provider webhooks through Repovio credentials.
- Support optional GitHub App installations with automatically renewed, read-only installation tokens and a central
  signed webhook. Token issuance is an authentication-only exception to outbound read requests; it must never mutate
  repositories, workflows, or webhook registrations. Preserve PAT/OAuth connections and polling reconciliation.

Repovio stays read-only when approved work is performed at a provider. It records approvals and exposes approved work,
but a separate, opt-in runner with its own provider credentials performs every provider write:

- The runner starts all connections and enforces its own repository allowlist. Repovio never connects to a runner and
  never sends it commands or provider credentials.
- Work is handed out through expiring leases, so that an interrupted runner neither blocks work nor repeats a finished
  result.
- A decision needs a signed-in user who manages the repository, directly or through a user group. API tokens and provider
  labels cannot make decisions.
- An approval applies only to the content that the user saw. It expires when this content changes.
- Automation is off by default and is enabled for each repository.

API tokens give external programs access to selected permissions and repositories. Their access is the intersection of
the token's grant and the current access of its owner, and user groups never extend a selection of repositories. Every
endpoint refuses API tokens unless it explicitly accepts one of their permissions. Tokens never manage tokens, runners,
users, settings, or credentials. Store only their hashes and show a secret only once.

Encrypt provider tokens and Gotify/ntfy credentials at rest. Never return secrets from API responses.

## Frontend Implementation

- Build the web app as a Nuxt 4 SPA with `ssr: false`.
- Follow the Machine Admin Web layout:
  - `app/pages`, `app/layouts`, `app/middleware`, `app/store`;
  - `app/composables/api`, `app/types/api`;
  - shared `components/common` and domain-specific `components/modules`.
- Implement `useApi`, `useModuleApi`, and `useTable` following the Machine Admin patterns.
- Use `@querry-kit/nuxt` for typed API and table behavior.
- Use `@querry-kit/nuxt-ui` types for filtering and sorting contracts; retain local `CommonTable*` UI controls.
- Use Pinia for authentication and app state, Nuxt UI for components, default dark mode, and English/German translations.

Create these pages:

- Sign-in page.
- Dashboard with:
  - tracked workflows whose latest terminal run failed;
  - the ten latest visible workflow runs;
  - success/error trend graph with selectable time range.
- Provider account administration for system administrators.
- Repository selection, tracking, workflow filters, retention, and memberships.
- Permission-scoped repository synchronization jobs with administrator-only manual start actions and live progress.
- Notification channel, rule, and delivery-history management.
- User administration for system administrators, including local account creation and local password resets.
- Local user-group administration and repository group grants; Manager grants still require the global Manager role.
- API token management for every user, and runner administration for system administrators.

All pages, navigation items, API calls, charts, and tables must respect repository-level permissions.

## Notifications

- Support repository-scoped channels:
  - email recipient addresses using a globally configured SMTP transport;
  - Gotify;
  - ntfy.
- Support rules with repository, workflow glob pattern, outcome (`failed` or `success`), and one or more channels.
- Create at most one delivery per notification rule and workflow run.
- Persist every delivery attempt.
- Retry failed deliveries with bounded exponential backoff.
- Show final delivery status and errors to authorized users.

## Docker and Releases

- Provide Dockerfiles for API and web.
- Provide Docker Compose for API, web, PostgreSQL, persistent database storage, and a migration step before API startup.
- Read runtime configuration and secrets from environment variables only.
- Expect TLS termination through an external reverse proxy.

Create these GitHub Actions workflows:

- `lint.yml`
  - Run on pull requests and pushes to `main`.
  - Use frozen pnpm installation.
  - Run API lint, web lint, API typecheck, and Nuxt typecheck.

- `test.yml`
  - Run on pull requests and pushes to `main`.
  - Start PostgreSQL as a service container.
  - Generate Prisma client and apply test migrations.
  - Run API Jest tests and web component/composable tests.

- `deploy.yml`
  - Run on pushes to `main` and by manual dispatch.
  - Use `changesets/action` to create or update a release pull request.
  - Release only after that Changesets release pull request is merged.
  - Use one private root package named `repovio`; each Changeset increments the single application version.
  - Create a GitHub release and version tag after the release pull request merge.
  - Build and publish both images to GHCR:
    - `ghcr.io/<owner>/repovio-api`
    - `ghcr.io/<owner>/repovio-web`
  - Publish the exact SemVer version and `latest` tags for both images.
  - Grant only `contents: write`, `pull-requests: write`, and `packages: write`.

Use one shared `REPOVIO_VERSION` in Docker Compose so API and web always deploy from the same release.

## Validation

- Unit tests for provider normalization, glob filtering, retention resolution, encryption, notification deduplication, and retry behavior.
- Adapter tests using recorded GitHub, GitLab, and Forgejo responses and webhook payloads.
- API integration tests proving viewers and managers cannot access or mutate data outside their repository assignments.
- Frontend tests for login redirects, permission-gated navigation, empty/error dashboard states, and table filtering.
- CI must verify TypeScript 7, Prisma migrations, linting, tests, typechecks, and release Docker image builds.

## Website and documentation consolidation

The website is the independent private workspace package `@repovio/website`; repository visibility does not affect
its package privacy. The root `repovio` version continues to identify only the API/dashboard deployment. Changesets
versions both packages independently; neither fixed nor linked version groups couple their releases.

`ci.yml` selects API, dashboard, and website checks from changed paths, including shared schema and root configuration
consumers. `lint.yml`, `test.yml`, and `website.yml` are reusable checks. A stable `Test applications` job aggregates their
results. Documentation-only changes validate the renderer without the application database. The existing `Test applications` and `Lint and typecheck` required contexts remain compatible with branch rules.

`deploy.yml` selects images from Changesets' published package identities. The website publishes
`ghcr.io/<owner>/repovio-website:<website-version>` independently, with its own Compose deployment. An application release
may open a reviewed documentation archive PR carrying a website-only Changeset after its smoke test succeeds. The
archive workflow consumes exact sources from a single application tag, preserves checksums and provenance, and uses no
cross-repository dispatch, Git submodule, or documentation GitHub App.
