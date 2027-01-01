# Tasks: Runner Assignment in Repository Settings

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md),
[contracts/api.md](contracts/api.md), [quickstart.md](quickstart.md)

Each task is one validated commit and includes its tests. No setup or shared foundation is necessary.

## Phase 1: User Story 1 - Assign a Runner from the Repository (Priority: P1), MVP

**Goal**: An administrator sees, changes, and clears the Runner of a Repository in its settings.

**Independent test**: Assign, change, and clear a Runner, and check the access of each Runner after every step.

- [x] T001 [US1] Add `ApiAssignRunnerSchema` in `libs/schemas/src/api/runners.ts`, and `RunnersService.assign` with
      `PUT /repositories/{repositoryId}/runner` in `apps/api/src/modules/runners/`, plus a Bruno request in
      `apps/api/bruno/runners/`.
      Check: schema tests; PostgreSQL integration tests for assigning, changing, clearing, repeating, emptied Repair Rules,
      unknown Repositories, revoked Runners, parallel requests, refused roles and tokens, and refused access of the
      previous Runner, including a held Lease; OpenAPI export.
- [x] T002 [US1] Add `runner-card.vue` in `apps/web/app/components/modules/repositories/details/` to `settings-page.vue`,
      reload the status in `updates-card.vue` after a change, and add the API client and the texts in all 17 files of
      `apps/web/i18n/locales/`.
      Check: `apps/web/tests/e2e/repository-settings.spec.ts` for every state in the specification, the loading button, and
      errors; browser check in English, German, and Arabic at 390 and 1440 pixels.

**Checkpoint**: Assignments can be managed completely from the Repository.

## Phase 2: User Story 2 - Add a Runner by Name (Priority: P2)

**Goal**: A new Runner needs only a name and starts without Repositories.

**Independent test**: Add and rename a Runner; the first has no Repositories, and renaming keeps the assignments.

- [x] T003 [US2] Make `repositoryIds` optional for creation in `libs/schemas/src/api/runners.ts`, remove the selection of
      Repositories from `apps/web/app/components/modules/runners/runner-dialog.vue`, and update the dialog and guide texts
      in all 17 locale files. Remove unused texts.
      Check: schema and integration tests with and without `repositoryIds`; `apps/web/tests/e2e/runners.spec.ts` for
      creating, the token dialog, renaming with kept assignments, and errors.

## Phase 3: Documentation and completion

- [ ] T004 Update `runners.md` and `repositories.md` in `apps/website/content/*/docs/next/` for all 13 languages, and the
      setup step in `integrations/n8n/README.md`.
      Check: website content checks.
- [ ] T005 Run every check in [quickstart.md](quickstart.md), repair regressions in scoped commits, and commit one minor
      changeset for `repovio` and one patch changeset for `@repovio/website` in `.changeset/`.

## Dependencies

```text
T001 -> T002 -> T003 -> T004 -> T005
```

T003 follows T002, so that assignments are possible at every commit. The tasks share files and run in sequence.
T001 and T002 form the MVP.
