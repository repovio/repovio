# Validation: Import Progress and Provider Rate Limits

## Automated checks

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm --dir apps/web e2e tests/e2e/jobs.spec.ts tests/e2e/repository-detail.spec.ts tests/e2e/workflow-import-status.spec.ts
```

The API integration tests need the PostgreSQL test database. States are in [data-model.md](data-model.md).

## Scenarios

1. Open the **Workflow runs** page of a Repository with a queued job. It says that the import is queued.
2. Let the mocked job run, first without and then with a total. The phase, the indicator, and the count advance.
3. Complete the import without runs. The normal empty state appears. Repeat with runs. The table shows them.
4. Fail the import. The failure appears above the table, and a Repository without an import has no normal empty state.
5. Set a hold in the future. Jobs and the page show the same reason and retry time, in two different timezones.
6. Let the hold expire with the page open and a rate-limit error in the job. Both pages show a normal queued job.
7. Check the status in English and German at 390 and 1440 pixels, and in Arabic from right to left.
