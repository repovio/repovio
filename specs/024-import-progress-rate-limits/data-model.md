# Data Model: Import Progress and Provider Rate Limits

No database change. Two existing responses get derived fields; see [contracts/api.md](contracts/api.md).

## Derived values

| Value              | Source                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------ |
| `rateLimitedUntil` | `ProviderAccount.rateLimitResetAt` if the request is `PENDING` and the time is in the future, otherwise null |
| Earliest retry     | The later of `rateLimitedUntil` and `runAfter`                                                               |
| Import completed   | `Repository.lastSyncAt` is set                                                                               |

## Status on the Workflow runs page

Only if the scopes contain `WORKFLOWS`. The first matching row applies.

| Request                                       | Status                                | Empty table         |
| --------------------------------------------- | ------------------------------------- | ------------------- |
| `PENDING` with `rateLimitedUntil`             | Paused by rate limit, with retry time | Being retrieved     |
| `PENDING` with an error other than rate limit | Queued, with reason and retry time    | Being retrieved     |
| `PENDING`                                     | Queued                                | Being retrieved     |
| `RUNNING` with a total above 0                | Phase, count, and progress            | Being retrieved     |
| `RUNNING`                                     | Phase and indeterminate progress      | Being retrieved     |
| `FAILED`                                      | Failed, with reason                   | By import completed |
| `WARNING`, `IDLE`                             | None                                  | By import completed |

**By import completed**: the normal empty state if an import has succeeded, otherwise "not imported yet".
