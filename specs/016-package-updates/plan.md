# Implementation Plan: Package Updates

**Branch**: `claude/practical-newton-51y921` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #141](https://github.com/repovio/repovio/issues/141), part of
[#139](https://github.com/repovio/repovio/issues/139)

## Summary

Port the modules `package-updates` and `update-requests`, the job endpoints of `runners`, and the n8n integration of the
predecessor project (version 1.8.0) onto Fastify, the shared Zod contracts, and user groups. Extends the lease logic and
the token permissions of [015](../015-api-tokens-runners/plan.md).

## Technical Context

**Primary Dependencies**: Existing stack, plus `semver` in the API to compare versions with fixed vulnerabilities

**Storage**: PostgreSQL 19; six unchanged migrations of the predecessor project

**Testing**: Jest unit and PostgreSQL integration tests, runner scripts against a local provider double, schema tests, web
unit tests, Playwright

**Constraints**: No provider write in the API; no job content that a runner would execute

## Constitution Check

- **Read-only provider integration**: Passes. The API only synchronizes. All writes are in `integrations/n8n`.
- **Authorization in queries**: Passes. Read abilities come from direct and group access, or from the token.
- **Secrets**: Passes. Results accept fixed codes only, and jobs contain no credentials.
- **Idempotency**: Passes. Jobs use durable records and leases; results are compared with the stored one.

## Decisions

- **Unchanged migrations**: Databases of the predecessor project already contain them, so names and content stay equal.
  The two later migrations for announcements follow with [#144](https://github.com/repovio/repovio/issues/144).
- **State machine**: One pure function in `update-request-state.ts` decides every transition. Services only store it.
- **Security marker**: It is stored with the update and hidden in the response, in filters, and in the default order when
  the caller may not read the alerts of the repository.
- **Branch prefix**: The runner creates `repovio/<request id>`. Open pull requests of the predecessor's runner are not
  adopted; they can be merged manually.
- **Grouping**: The table counts by update type on the server. Further group fields follow with
  [#145](https://github.com/repovio/repovio/issues/145).

## Structure

- `libs/schemas/src/api/package-updates.ts`, `update-requests.ts`: Contracts
- `apps/api/src/modules/package-updates`: Inventory import, overview, security marker
- `apps/api/src/modules/update-requests`: Decisions, progress, state machine
- `apps/api/src/modules/runners/runner-jobs.*`: Claim, heartbeat, result
- `apps/api/src/modules/workflow-runs/commit-checks.ts`: Evaluation of the checks of one commit
- `integrations/n8n`: Workflows and scripts of the runner
- `apps/web/app/components/modules/updates`: Table, dialogs, and request details

## Risks

- Real providers, n8n, Docker, and OpenCode are not part of the automated tests. The pilot in a real repository stays a
  manual step, as in the predecessor project.
