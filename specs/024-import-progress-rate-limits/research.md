# Research: Import Progress and Provider Rate Limits

## 1. Why the job has no explanation today

`failRequest` stores the reset time in `ProviderAccount.rateLimitResetAt` and `Provider rate limit reached.` in the job.
`enqueueRepository` runs for every enabled Repository at each polling interval and resets `lastError` to null and
`runAfter` to now. `claimNextRequest` skips the account until the reset time. The job is then pending, with a past time and
no error. Other Repositories of the account never had an error. `lastError` is therefore no reliable source.

**Decision**: Derive the explanation from the reset time of the Provider Account.

## 2. Exposing the hold

**Decision**: Add `rateLimitedUntil` to the sync job and to `syncState` of the Repository detail. It is the reset time if
the request is `PENDING` and the time is in the future, and null otherwise. Add the existing `runAfter` to `syncState`.
One server function computes the value for both responses.

**Rationale**: The server clock decides when a hold ends, as it does for the queue, so a wrong browser clock has no effect.
Both responses are already restricted to readable Repositories. No migration is necessary.

**Alternatives considered**: Returning the raw time lets each client repeat the rule. A new job status would change
filters, groups, and the summary. Writing the reset time to every job duplicates state that must be kept in sync.

## 3. Displayed retry time

**Decision**: Show the later of `rateLimitedUntil` and `runAfter`, in the message and in the **Scheduled** column of Jobs.
The queue needs both to have passed. `formatDateTime` already uses the browser timezone and the configured format.

## 4. Outdated rate-limit error

`claimCandidate` keeps `lastError`, so a rate-limit error remains after the hold and during the next attempt.

**Decision**: One web helper decides which note applies: a hold first, then no note for a rate-limit error of a pending or
running job, and otherwise the error. Jobs, the **Workflow runs** page, and the sync card of the Overview use it.

**Alternatives considered**: Clearing `lastError` when claiming also hides useful errors, and notifications read it.

## 5. Updating the status

**Decision**: The Repository detail context gets `refreshSyncState`, which replaces only `syncState` and `lastSyncAt`. The
**Workflow runs** page calls it every 5 seconds while a Synchronization is active, as Jobs does, and every 30 seconds
otherwise. It pauses while the page is hidden, offline, or left, and never overlaps requests. A response that started
before a manual fetch or a change of the Repository is ignored.

**Rationale**: The status socket reports running work of the whole system without a Repository, and a held job never runs.
The automatic refresh of tables can be turned off, which must not freeze the progress.

**Alternatives considered**: Repository-specific socket events would need their own authorization and are a larger change.

## 6. Empty state

`Repository.lastSyncAt` is set only after a Synchronization that includes workflows succeeds.

**Decision**: While an import is active, the table says that runs are being retrieved. Without `lastSyncAt`, it says that
none have been imported yet. Otherwise it shows the normal empty state.

## 7. Which Synchronizations to show

**Decision**: All that include workflows. The issue asks for the initial import and a manual fetch. Repovio stores no
origin, and a rate limit affects scheduled ones as well. The status is one compact row to limit movement of the table.

**Alternatives considered**: Storing the origin needs a migration and rules for merged requests. Remembering a manual fetch
in the browser loses it after a reload and hides it from other users.
