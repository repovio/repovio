# Implementation Plan: API Tokens and Runners

**Branch**: `claude/practical-newton-51y921` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #140](https://github.com/repovio/repovio/issues/140), part of
[#139](https://github.com/repovio/repovio/issues/139)

## Summary

Port the `api-tokens` and `runners` modules of the predecessor project (version 1.8.0) onto Repovio's Fastify, Zod, and
user-group foundation. A separate guard accepts API tokens only on routes that declare a permission. Every token request
gets its own restricted ability, computed from the token and the current direct and group access of its owner. Runners
and the shared lease logic follow without a job type, because the first job type belongs to
[#141](https://github.com/repovio/repovio/issues/141).

## Technical Context

**Language/Version**: TypeScript with the existing compiler aliases, Node.js 26.13.1, pnpm 12.21.0

**Primary Dependencies**: NestJS/Fastify, `nestjs-zod`, `@repovio/schemas`, CASL, `@querry-kit/nest`, Prisma, Nuxt 4,
Nuxt UI; no new dependency

**Storage**: PostgreSQL 19; four new tables from three unchanged migrations of the predecessor project

**Testing**: Jest unit and PostgreSQL integration tests, schema tests, web unit tests, Playwright

**Target Platform**: Self-hosted Docker Compose deployment and modern browsers

**Project Type**: Existing pnpm/Nx monorepo with API, web app, shared schemas, and website

**Constraints**: No provider writes, no outgoing connection to runners, secrets stored only as SHA-256 hashes

**Scale/Scope**: 4 tables, 8 endpoints, 2 settings pages, 17 application languages, 2 handbook pages

## Constitution Check

| Principle                     | Result                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| I. Approved architecture      | #139 requires amending `PLAN.md`, the constitution, and the glossary; this is the first task |
| II. Read-only providers       | Pass. No provider call is added. The amendment states the boundary for runners explicitly    |
| III. Authorization, secrets   | Pass. Token scope is applied in Prisma queries through CASL; DTO filtering stays as well     |
| IV. Durable, idempotent work  | Pass. Leases are database records with exclusive claims and repeatable results               |
| V. Verified, documented, i18n | Pass. Tests, OpenAPI, Bruno, handbook, and all 17 locales belong to the feature              |

Re-check after design: pass. The constitution changes from 1.0.0 to 1.1.0 (expanded guidance, no removed principle).

## Design

### Access of a token

1. `ApiTokenGuard` replaces `JwtAuthGuard` in `Authenticated()`. A route without `AcceptsApiToken` continues to the
   session check, which refuses the token with 401. A declared route without a matching permission answers 403.
2. `ApiTokenService.authenticate` loads the token by hash, checks expiry, revocation, owner, and runner, and resolves
   the owner's access through the existing `resolveRepositoryAccess`. It intersects that access with the token's
   selection.
3. The request user carries `apiToken` and the reduced role `VIEWER`. `CaslAbilityFactory.createForUser` returns the
   ability of the token whenever `apiToken` is present, so memberships loaded later by a query service cannot widen it.
4. `security-alerts-query.service.ts` decides by role before it uses the ability. It needs an explicit token branch
   limited to managed repositories; the predecessor's version of this service cannot be copied.
5. `GET /repositories` and `GET /repositories/:id` return no members to API tokens, because they identify other users.
6. Accepted routes are lists, details, summaries, and filter options, as in the predecessor. The `group-by` routes,
   which only serve the web tables, stay closed.

### Runners

- `RunnerAuthGuard` accepts only API tokens that are bound to an active runner. The separate runner tokens of early
  predecessor versions are not ported; their columns remain because the migration is unchanged.
- `GET /runner/repositories` accepts every runner permission and records the last contact.
- `runner-lease.ts` contains claiming, expiry, and validation. It is tested against a temporary table with the columns
  shared by both later job tables.
- The claim, heartbeat, and result endpoints are specified in [the contract](contracts/api.md) but are added together
  with the first job type in #141. See [decision 3](research.md#3-job-endpoints-without-a-job-type).

### Web application

- `/admin/settings/api-tokens` for every user and `/admin/settings/runners` for system administrators, based on the
  existing MCP token card.
- One create dialog serves both pages. It offers only permissions that at least one route accepts, so `packages:read`
  appears with #141. Security alerts are offered only to managers and system administrators.

## Project Structure

### Documentation (this feature)

```text
specs/015-api-tokens-runners/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.md
├── checklists/requirements.md
└── tasks.md             # Created after approval of this plan
```

### Source Code (repository root)

```text
PLAN.md, GLOSSARY.md, .specify/memory/constitution.md
libs/schemas/src/api/{api-tokens,runners}.ts
apps/api/
├── prisma/{api-token,api-token-repository,runner,runner-repository}.prisma
├── prisma/migrations/2026122{7110000,9140000,9150000}_*
├── src/casl/                          # Token ability, Runner subject
├── src/modules/auth/                  # Authenticated decorator, user type
├── src/modules/{api-tokens,runners}/
├── src/modules/{issues,pull-requests,repositories,security-alerts,workflow-runs}/  # Opened routes
└── bruno/{api-tokens,runners}/
apps/web/
├── app/components/modules/{api-tokens,runners}/
├── app/pages/admin/settings/{api-tokens,runners}.vue
├── i18n/locales/*.json                # 17 languages
└── tests/e2e/{api-tokens,runners}.spec.ts
apps/website/content/*/docs/next/{api-tokens,runners}.md, api-access.md
```

**Structure Decision**: Existing monorepo layout with one module per feature. `CaslModule` provides `ApiTokenService`,
because every feature module already imports it for the guards behind `Authenticated()`.

## Delivery

1. Governance documents.
2. Schemas, Prisma models, and unchanged migrations.
3. Token service, guard, ability, and management endpoints.
4. Opened read routes with the check over all routes.
5. Runner administration, runner authentication, and lease logic.
6. Settings pages and translations.
7. Handbook, Bruno requests, and feature-wide verification.

Each step becomes at least one task and commit. One changeset for `repovio` (minor) and one for the website follow at
the end.

## Risks

- **Every protected route changes its guard.** The check over all registered routes and the existing authorization tests
  must pass before any route is opened.
- **Migrations are applied out of order.** #141 adds migrations dated before `add_api_tokens`. The upgrade is tested
  with `prisma migrate deploy` on a database that already contains the later ones.
- **Quality of translations.** The predecessor covers 8 of the 17 languages. The others are written without review by
  native speakers, which the pull request states.

## Complexity Tracking

No constitution violation needs a justification.
