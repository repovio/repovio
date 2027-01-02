# Implementation Plan: Import Progress and Provider Rate Limits

**Branch**: `claude/compassionate-gauss-01myu4` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #169](https://github.com/repovio/repovio/issues/169)

## Summary

The API returns the time until which a provider rate limit holds a pending Synchronization. The **Workflow runs** page of a
Repository shows the queue state, progress, rate limit, or failure above the table and refreshes it while it is open. Jobs
shows the same explanation and the real retry time. The queue and the database stay unchanged.

## Technical Context

**Language/Version**: TypeScript on Node.js 26.15.1

**Primary Dependencies**: NestJS, Prisma, Zod; Nuxt, Nuxt UI, VueUse

**Storage**: PostgreSQL, existing columns, no migration

**Testing**: Jest unit and PostgreSQL integration tests (API), Vitest (web), Playwright

**Performance Goals**: One Repository detail request every 5 seconds per open page with an active import, otherwise every
30 seconds

**Constraints**: Additive API changes; no new provider requests; 17 languages in the web app

## Constitution Check

- **Bounded scope**: Passes. Only issue #169. The Overview card only adopts the shared rule for outdated errors, because
  it would otherwise contradict the page next to it.
- **Read-only providers**: Passes. No provider request is added or changed.
- **Authorization and secrets**: Passes. Both queries keep their restrictions and select only the reset time in addition.
- **Durable synchronization**: Passes. Claims, retries, and leases do not change.
- **Verification and localization**: Passes. Tests cover every requirement, and all 17 languages are updated.

The check after the design has the same result. There are no violations to justify.

## Design

### API and schemas

- `libs/schemas/src/api/{providers,repositories}.ts`: new fields from [contracts/api.md](contracts/api.md).
- `apps/api/src/modules/providers/rate-limit-hold.ts` (new): the rule for `rateLimitedUntil`, with a reference time.
- `repository-sync-job.dto.ts`, `resource.dto.ts`: use the rule. The job query and the detail query select
  `rateLimitResetAt` of the Provider Account.

### Web app

- `app/util/sync-status.ts` (new): which note applies, the earliest retry time, and whether an import is active.
- `app/composables/api/repository-detail.ts`: `refreshSyncState`, which ignores outdated responses.
- `app/composables/api/import-status-polling.ts` (new): 5 and 30 seconds, paused while hidden or offline.
- `components/modules/jobs/sync-progress.vue` (new): phase, count, and indicator, extracted from `pages/jobs.vue` so that
  both pages render the same progress.
- `components/modules/workflow-runs/import-status.vue` (new): one compact row for each state in
  [data-model.md](data-model.md), with a live region for state changes only.
- `pages/repositories/[id]/workflow-runs.vue`: composes the status, the matching empty text, and the polling.
  `workflow-runs/table-page.vue` gets a slot above the table and exposes its refresh, which runs when an import ends.
- `pages/jobs.vue`: rate-limit note with retry time, no outdated note, and the real time in **Scheduled**.
- `repositories/details/sync-status-card.vue`: uses the shared note.
- All 17 locale files: new texts.

### Documentation

- `GLOSSARY.md`: **Rate-Limit Hold**.
- Handbook (`docs/next`): `guide-jobs.md` and `repositories.md` in every language of the website that has them.

## Project Structure

```text
libs/schemas/src/api/
apps/api/src/modules/{providers,repositories}/
apps/web/app/{util,composables/api,pages}/
apps/web/app/components/modules/{jobs,workflow-runs,repositories/details}/
apps/web/i18n/locales/*.json
apps/web/tests/e2e/
apps/website/content/*/docs/next/
GLOSSARY.md
```

## Test Strategy

- **API**: the hold rule (future, expired, missing, each job status), both DTOs, and an integration test in which another
  Repository of the account caused the hold and polling queued the job again.
- **Web units**: the note and retry-time rules, the polling intervals and pauses, and ignored outdated responses.
- **Browser**: every row of the status table, the transition to rows and to the empty state, expiry of a hold, a fixed
  timezone, and both pages in English, German, and Arabic with screenshots.

## Risks

- **Movement of the table**: Scheduled and webhook-triggered Synchronizations show the row briefly. It stays one line high.
- **Retry time**: The worker runs every 5 seconds and handles one Repository per account at a time, so the import can start
  later than shown. The text says "earliest".
- **Translations**: Texts other than English and German are not reviewed by native speakers. The pull request says so.
