# Feature Specification: Import Progress and Provider Rate Limits

**Feature Branch**: `claude/compassionate-gauss-01myu4`

**Created**: 2027-01-01

**Status**: Draft

**Input**: [Issue #169](https://github.com/repovio/repovio/issues/169): "Show import progress and provider rate limits in
repository sync status"

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Follow an import on the Workflow runs page (Priority: P1)

After adding a Repository or selecting **Fetch workflow runs**, a user stays on the **Workflow runs** page of the
Repository and sees whether the import is queued, running, finished, or failed.

**Why this priority**: Today the page says that no workflow runs are available while the import has not even started.

**Independent Test**: Open the page while a Synchronization of the Repository moves from queued through running to
finished, and compare the page with each state.

**Acceptance Scenarios**:

1. **Given** a queued import, **When** the page opens, **Then** it says that the import is queued and does not say that no
   workflow runs are available.
2. **Given** a running import with a known total, **When** the page shows it, **Then** it names the current phase and the
   processed and total count, and both advance without reloading the page.
3. **Given** a running import with an unknown total, **When** the page shows it, **Then** it names the phase and shows an
   indeterminate progress indicator without a count.
4. **Given** a running import, **When** it completes, **Then** the status disappears and the table shows the new runs, or
   the empty state if there are none.
5. **Given** an import that failed, **When** the page shows it, **Then** it shows the failure and its known reason
   separately from the table, and a Repository without a completed import does not show the normal empty state.

---

### User Story 2 - Understand a rate limit (Priority: P1)

A user sees in **Jobs** and on the affected **Workflow runs** page that a provider rate limit pauses the import, when
Repovio retries at the earliest, and that nothing needs to be done.

**Why this priority**: This is the reported case. The job was pending with a scheduled time in the past and no reason.

**Independent Test**: Hold a Provider Account until a future time, queue one of its Repositories, and open both pages.

**Acceptance Scenarios**:

1. **Given** a queued Synchronization whose Provider Account is held by a rate limit, **When** a user opens **Jobs** or
   the **Workflow runs** page, **Then** the page names the rate limit, shows the earliest retry time in the timezone of
   the user, and says that Repovio retries automatically.
2. **Given** the hold was caused by another Repository of the same Provider Account, **When** the user opens either page,
   **Then** the explanation is the same.
3. **Given** the scheduled polling or a user queues the Repository again during the hold, **When** the job has no error
   of its own, **Then** the explanation remains.
4. **Given** a displayed rate limit, **When** the hold expires, **Then** the explanation disappears on both pages without
   reloading, and the normal status is shown, even if the last attempt ended with a rate-limit error.

---

### Edge Cases

- The hold expires while the page is open and the worker has not claimed the job yet: the job is shown as queued.
- All attempts ended with a rate limit, so the job failed: the failure is shown, not a paused import.
- A queued retry after another temporary error: the page shows the reason and says that Repovio retries automatically.
- Security Alerts are unavailable but the workflow runs were imported: the **Workflow runs** page shows no failure.
- A Synchronization that does not include workflows, such as after an issue webhook: the page shows no import status.
- The import imports runs that the table filter hides: the table keeps its filter.
- A status request fails: the last known status remains, and the next request tries again.
- The user opens another Repository while a status request is running: its late response is ignored.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The **Workflow runs** page of a Repository MUST show the status of every queued, running, or failed
  Synchronization that includes workflows, whether it is the initial import, a manual fetch, or scheduled.
- **FR-002**: A running import MUST show its phase, with a processed and total count when the total is known, and an
  indeterminate progress indicator otherwise.
- **FR-003**: The status MUST update without user action, and the table MUST load its rows again when an import ends.
- **FR-004**: The normal empty state MUST appear only when no import is active and at least one import has succeeded.
- **FR-005**: An import failure MUST be shown separately from the empty state, with its localized reason and without
  provider details or credentials.
- **FR-006**: **Jobs** and the **Workflow runs** page MUST explain a rate limit that holds a queued Synchronization, with
  the earliest retry time and the automatic retry. **Jobs** MUST NOT show an earlier scheduled time during the hold.
- **FR-007**: Times MUST use the timezone of the browser and the configured date format.
- **FR-008**: The explanation MUST disappear when the hold expires. A rate-limit error of an earlier attempt MUST NOT
  appear while the job is queued or running without a hold. The Overview of the Repository MUST NOT contradict this.
- **FR-009**: The data MUST be visible only to users who can read the Repository, and it MUST NOT reveal other
  Repositories or data of the Provider Account beyond the time of the hold.
- **FR-010**: Synchronization, retries, and provider requests MUST NOT change.
- **FR-011**: All texts MUST exist in the 17 languages of the web app, and status changes MUST be announced to screen
  readers without announcing each count.

### Key Entities

- **Repository Sync Request**: Existing. Queue state, scopes, phase, counts, last error, and scheduled time.
- **Rate-Limit Hold**: Existing reset time of a Provider Account. Until then, none of its Synchronizations start.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A change of an active import is visible within 10 seconds, without reloading the page.
- **SC-002**: In every state of an import, the page never claims that no runs exist before an import has succeeded.
- **SC-003**: Every job that a rate limit holds shows a reason and a retry time in the future on both pages.
- **SC-004**: Within 10 seconds after a hold expires, neither page mentions it.

## Assumptions

- Repovio does not store why a Synchronization was queued. Scheduled and webhook-triggered ones therefore appear too.
- The phase covers the whole Synchronization, which can load issues, pull requests, and alerts before workflow runs.
- The global **Workflow runs** page, and the other sections of a Repository, show no import status.
- No manual override of a rate limit is added.
