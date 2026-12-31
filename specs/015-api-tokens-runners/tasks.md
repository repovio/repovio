# Tasks: API Tokens and Runners

**Input**: Design documents from `specs/015-api-tokens-runners/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/api.md](contracts/api.md)

**Tests**: Required by the constitution. Each task contains its code, tests, and documentation, passes its checks, and is
committed and pushed on its own.

`[P]` marks tasks that can run in parallel after their dependencies. `[US1]` to `[US3]` refer to the stories in the
specification.

## Phase 1: Setup

- [ ] T001 Amend `PLAN.md`, `.specify/memory/constitution.md` (1.0.0 to 1.1.0), and `GLOSSARY.md` with approvals, API
      tokens, runners, and leases. Repovio stays read-only; an opt-in runner with its own credentials performs provider
      writes. Decisions require a signed-in manager and never an API token.
      Check: the three documents agree, and `pnpm format:check` passes.

## Phase 2: Foundation

- [ ] T002 Copy the ezRepo migrations `20261227110000_add_runners`, `20261229140000_add_api_tokens`, and
      `20261229150000_make_runner_tokens_optional` byte for byte to `apps/api/prisma/migrations/`. Add
      `runner.prisma`, `runner-repository.prisma`, `api-token.prisma`, and `api-token-repository.prisma` in
      `apps/api/prisma/` with the relations in `user.prisma` and `repository.prisma`.
      Check: checksums equal ezRepo; Prisma reports no difference between migrations and schema; the upgrade scenarios 1
      to 3 in [quickstart.md](quickstart.md#upgrade) pass.

## Phase 3: User Story 1 - Restricted read access (Priority: P1), MVP

**Goal**: A script reads only the permitted data of the permitted repositories.

**Independent test**: Create a token for one repository and one permission, then call permitted and other endpoints.

- [ ] T003 [US1] Add strict token contracts in `libs/schemas/src/api/api-tokens.ts` with tests, and the token ability in
      `apps/api/src/casl/casl-ability.factory.ts` with `apiToken` in `apps/api/src/modules/auth/types.ts`. `name` has 1 to
      100 characters after trimming; `permissions` has at least one unique entry; `expiresAt` is empty or a timestamp with
      time zone.
      Check: unit tests for every permission; an ability with `apiToken` ignores the memberships that are passed in.
- [ ] T004 [US1] Implement creation, listing, revocation, and authentication in
      `apps/api/src/modules/api-tokens/` with service, controller, DTOs, and global module, plus Bruno requests in
      `apps/api/bruno/api-tokens/`. Resolve the owner's access with `resolveRepositoryAccess`. Refuse runner permissions
      until T008.
      Check: PostgreSQL integration tests for single disclosure, ownership, invalid grants, expiry, revocation, changed
      roles, deleted repositories, and direct and group access, including a group grant that must not extend a selection.
- [ ] T005 [US1] Add `AcceptsApiToken` and `ApiTokenGuard` in `apps/api/src/modules/api-tokens/`, and use the guard in
      `apps/api/src/modules/auth/authenticated.decorator.ts`. No route accepts a token yet.
      Check: `api-token-routes.integration.spec.ts` calls every registered Fastify route with a token of an administrator
      and finds none open; sessions and MCP tokens behave as before.
- [ ] T006 [US1] Open the read routes of the [contract](contracts/api.md#permissions) in the controllers of
      `issues`, `pull-requests`, `repositories`, `security-alerts`, and `workflow-runs` below `apps/api/src/modules/`. Add
      the token branch to `security-alerts-query.service.ts`, omit repository members for tokens, and document
      `x-api-token-permissions` in OpenAPI.
      Check: the route test finds exactly the declared routes, 403 without the permission, and 404 outside the scope;
      security alerts only for managed repositories; filters reveal no other data.
- [ ] T007 [US1] Add `/admin/settings/api-tokens` with components in `apps/web/app/components/modules/api-tokens/`, the API
      client and types, navigation, and texts in all 17 files of `apps/web/i18n/locales/`.
      Check: unit tests and `apps/web/tests/e2e/api-tokens.spec.ts` for creation, copying, single display, revocation,
      loading errors, and offered permissions by role; browser check at 390 and 1440 pixels and right to left.

**Checkpoint**: User Story 1 can be used and tested without runners.

## Phase 4: User Story 2 - Runners (Priority: P2)

**Goal**: An administrator registers a runner that sees only its assigned repositories.

**Independent test**: Register a runner, list its repositories with its token, then revoke it.

- [ ] T008 [US2] Add contracts in `libs/schemas/src/api/runners.ts`, the CASL subject `Runner`, and administration in
      `apps/api/src/modules/runners/` with Bruno requests in `apps/api/bruno/runners/`. Permit tokens with runner
      permissions only for an active runner and a system administrator. A repository belongs to at most one runner, also
      with parallel changes.
      Check: integration tests for roles, conflicts, replaced assignments, revocation with its tokens, and a lost
      administrator role.
- [ ] T009 [US2] Add `RunnerAuthGuard`, `runner-access.ts`, and `GET /runner/repositories` in
      `apps/api/src/modules/runners/`.
      Check: tests that sessions, MCP tokens, and read-only tokens are refused, that both assignment and token scope apply,
      that disabled repositories and credentials are missing, and that the last contact is stored. The route test from
      T005 contains the new route.
- [ ] T010 [US2] Add `/admin/settings/runners` with components in `apps/web/app/components/modules/runners/`, reuse the
      dialog from T007 for runner tokens, and add texts in all 17 languages.
      Check: unit tests and `apps/web/tests/e2e/runners.spec.ts` for administration, conflicts, token creation, and
      hidden access for other roles; browser check as in T007.

**Checkpoint**: A program can authenticate as a runner. It receives no work yet.

## Phase 5: User Story 3 - Safe reservations (Priority: P3)

**Goal**: Later job types share one tested reservation.

**Independent test**: Claim test entries in parallel, let a lease expire, and repeat a result.

- [ ] T011 [US3] Add `runner-lease.ts` in `apps/api/src/modules/runners/` with exclusive claims, a lease of 10 minutes,
      extension, and validation of results as in [data-model.md](data-model.md#lease).
      Check: `runner-lease.integration.spec.ts` with a test table covers parallel claims, expiry with a new `leaseId`, a
      refused old lease, cancelled entries, and a repeated result.

## Phase 6: Documentation and completion

- [ ] T012 Add the handbook pages `api-tokens.md` and `runners.md` for all languages in
      `apps/website/content/*/docs/next/`, update `api-access.md`, `settings.md`, `navigation.json`, and `COVERAGE.md`.
      State that runners receive work only with later versions.
      Check: website content checks and links.
- [ ] T013 Run every check in [quickstart.md](quickstart.md), repair regressions in scoped commits, record the results in
      issue #140, and then commit one minor changeset for `repovio` and one changeset for `@repovio/website` in
      `.changeset/`.

## Dependencies

```text
T001 -> T002 -> T003 -> T004 -> T005 -> T006 -> T007
                          T004, T005 -> T008 -> T009
                                T007, T008 -> T010
                                      T002 -> T011
                                T007, T010 -> T012
                                       all -> T013
```

## Parallel opportunities

T011 is independent after T002. T007 can run beside T008 and T009 once T006 is complete. In one checkout the tasks are
still implemented in numerical order, so that each commit is validated on its own.

## Implementation strategy

The MVP is User Story 1 (T001 to T007). All tasks belong to one pull request for issue #140, which stays a draft until
T013 is complete. The job endpoints are not part of it and are added to issue #141.
