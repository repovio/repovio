# Implementation Plan: Runner Assignment in Repository Settings

**Branch**: `claude/confident-rubin-gm5hau` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #161](https://github.com/repovio/repovio/issues/161)

## Summary

The dialog for Runners asks only for a name. A new card in the settings of a Repository shows, changes, and clears its
Runner through one new idempotent endpoint. The database stays unchanged.

## Technical Context

**Language/Version**: TypeScript on Node.js 26.15.1

**Primary Dependencies**: NestJS, Prisma, Zod; Nuxt, Nuxt UI

**Storage**: PostgreSQL, existing table `runner_repositories`, no migration

**Testing**: Node test runner (schemas), API unit and PostgreSQL integration tests, Playwright

**Constraints**: Compatible with the API of release 3.0.0; 17 languages in the web app

## Constitution Check

- **Bounded scope**: Passes. Only issue #161.
- **Read-only providers**: Passes. Only local configuration changes; no provider is called.
- **Authorization and secrets**: Passes. The endpoint requires `Manage Runner`, which only System Administrators have, and
  accepts no API token. Responses contain no credentials.
- **Idempotency and leases**: Passes. Repeating a request changes nothing, and the existing lease rules apply.
- **Verification and localization**: Passes. Tests cover every requirement, and all 17 languages are updated.

The check after the design has the same result. There are no violations to justify.

## Design

### API and schemas

- `libs/schemas/src/api/runners.ts`: `ApiAssignRunnerSchema`, and `repositoryIds` with the default `[]` for creation.
- `apps/api/src/modules/runners/`: `RunnersService.assign(repositoryId, runnerId | null)` and a
  `RepositoryRunnerController` for [`PUT /repositories/{repositoryId}/runner`](contracts/api.md).
- `apps/api/bruno/runners/`: a request for the assignment.

### Web app

- `runners/runner-dialog.vue`: only the name; the selection of Repositories and the message for conflicts are removed.
- `repositories/details/runner-card.vue` (new): first card in **Updates and automation**. It contains a selection of active
  Runners with the option **No runner**, the last contact, a note before the previous Runner loses access, and **Save**.
  The button stays in its loading state until the response. Without active Runners, it links to the page for Runners.
- `repositories/details/updates-card.vue`: reloads its status after a change, so that **No runner is assigned.** is current.
- All 17 locale files: changed dialog and guide texts, new texts for the card, and no unused texts.

### Documentation

- Handbook (`docs/next`): `runners.md` and `repositories.md` in every language of the website.
- `integrations/n8n/README.md`: the setup step that assigns Repositories.

## Project Structure

```text
libs/schemas/src/api/runners.ts
apps/api/src/modules/runners/
apps/web/app/components/modules/runners/runner-dialog.vue
apps/web/app/components/modules/repositories/details/{runner-card,settings-page,updates-card}.vue
apps/web/i18n/locales/*.json
apps/web/tests/e2e/{runners,repository-settings}.spec.ts
apps/website/content/*/docs/next/
```

## Risks

- **Merge conflicts**: [#162](https://github.com/repovio/repovio/pull/162) changes the same locale files. The changed keys
  differ, so conflicts are easy to resolve.
- **Work in progress**: After a change, work that the previous Runner has leased waits up to 10 minutes. This prevents two
  Runners from working on it at the same time.
- **Translations**: Texts other than English and German are not reviewed by native speakers. The pull request says so.
