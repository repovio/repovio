# Tasks: Import Progress and Provider Rate Limits

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/api.md](contracts/api.md), [quickstart.md](quickstart.md)

Each task is one validated commit and includes its tests. No setup is necessary.

## Phase 1: Foundation

**Goal**: Both API responses contain what the pages need. The queue does not change (FR-009, FR-010).

- [x] T001 Add `rateLimitedUntil` and, for `syncState`, `runAfter` to the schemas in
      `libs/schemas/src/api/{providers,repositories}.ts`. Add the rule in
      `apps/api/src/modules/providers/rate-limit-hold.ts` and use it in `providers/dto/repository-sync-job.dto.ts` and
      `repositories/dto/resource.dto.ts`. Select only `rateLimitResetAt` in addition in `repository-sync-jobs.service.ts`
      and `repositories.controller.ts`. `rateLimitedUntil` is null when the job is not `PENDING`, when the account has no
      hold, and when the hold has expired.
      Check: unit tests of the rule for every job status and for a future, expired, and missing time; DTO tests of both
      responses; a PostgreSQL integration test in which another Repository caused the hold and polling queued the job
      again; existing authorization tests; OpenAPI export.

**Checkpoint**: The API explains a held job. No page has changed yet.

## Phase 2: User Story 1 - Follow an Import on the Workflow Runs Page (Priority: P1), MVP

**Goal**: The **Workflow runs** page shows whether an import is queued, running, finished, or failed.

**Independent test**: Move a mocked Synchronization through all states with the page open.

- [x] T002 [US1] Add `refreshSyncState` to `apps/web/app/composables/api/repository-detail.ts` and its context type in
      `apps/web/app/types/repository-detail.ts`, and add the polling in
      `apps/web/app/composables/api/import-status-polling.ts`: 5 seconds while a Synchronization is active and 30 seconds
      otherwise, paused while hidden, offline, or left, and without overlapping requests.
      Check: unit tests for both intervals, every pause, a failed request that keeps the last status, and ignored
      responses after a manual fetch or a change of the Repository.
- [ ] T003 [US1] Add the shared rules in `apps/web/app/util/sync-status.ts`, extract
      `apps/web/app/components/modules/jobs/sync-progress.vue` from `apps/web/app/pages/jobs.vue`, and add
      `apps/web/app/components/modules/workflow-runs/import-status.vue` for the states queued, queued after an error,
      running, and failed. Compose status, empty text, and polling in
      `apps/web/app/pages/repositories/[id]/workflow-runs.vue`. Give `workflow-runs/table-page.vue` a slot above the table
      and an exposed refresh that runs when an import ends. Add the texts in all 17 files of `apps/web/i18n/locales/`.
      Check: unit tests of the rules; new `apps/web/tests/e2e/workflow-import-status.spec.ts` for these states, a known
      and an unknown total, completion with and without runs, a manual fetch, `WARNING`, and a Synchronization without
      workflows; unchanged progress in `jobs.spec.ts`; screenshots in English, German, and Arabic at 390 and 1440 pixels;
      announcements of state changes only.

**Checkpoint**: The page no longer claims that there are no runs before an import has succeeded.

## Phase 3: User Story 2 - Understand a Rate Limit (Priority: P1)

**Goal**: Jobs and the **Workflow runs** page explain a hold and its earliest retry time.

**Independent test**: Hold a Provider Account with a queued Repository, open both pages, and let the hold expire.

- [ ] T004 [US2] Extend `apps/web/app/util/sync-status.ts` by the hold and the earliest retry time, the later of
      `rateLimitedUntil` and `runAfter`. Show it in `workflow-runs/import-status.vue`, and in the notes and the
      **Scheduled** column of `apps/web/app/pages/jobs.vue`. Use the shared note in
      `repositories/details/sync-status-card.vue`, so that no page shows an outdated rate-limit error. Add the texts in
      all 17 locale files.
      Check: unit tests of the rules; `jobs.spec.ts`, `workflow-import-status.spec.ts`, and `repository-detail.spec.ts`
      for a hold with and without an error of the job, expiry without reloading, a job that failed after its last attempt,
      and two timezones; screenshots as in T003.

**Checkpoint**: Both pages answer why an import waits and when it continues.

## Phase 4: Documentation and completion

- [ ] T005 Add **Rate-Limit Hold** to `GLOSSARY.md`, and describe the status and the rate limit in `guide-jobs.md` and
      `repositories.md` in `apps/website/content/*/docs/next/` for all 13 languages.
      Check: website content checks.
- [ ] T006 Run every check in [quickstart.md](quickstart.md), repair regressions in scoped commits, and commit the
      changesets for `repovio` (minor) and `@repovio/website` (patch) in `.changeset/`.

## Dependencies

```text
T001 -> T002 -> T003 -> T004 -> T005 -> T006
```

The tasks share files and run in sequence, so none is marked as parallel. T001 to T003 form the MVP. User Story 2 reuses
the status row of User Story 1 on the **Workflow runs** page; its part for Jobs needs only T001 and the shared rules.
