# Feature Specification: Package Updates

**Feature Branch**: `claude/practical-newton-51y921`

**Created**: 2026-12-31

**Status**: Accepted

**Input**: [Issue #141](https://github.com/repovio/repovio/issues/141), the second work package of
[#139](https://github.com/repovio/repovio/issues/139). Source behavior: the predecessor project, version 1.8.0
(`9e4e170`), specifications 001 and 018.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - See outdated packages (Priority: P1)

A user opens **Package updates** and sees the newer versions of the packages in the assigned repositories. Updates that
fix an open vulnerability come first.

**Independent Test**: Send an inventory for two repositories and open the page as a viewer of one of them.

**Acceptance Scenarios**:

1. **Given** an inventory from the assigned runner, **When** a user with access opens the page, **Then** each available
   version is listed with its current version, type, package manager, and file.
2. **Given** a user without access to the security alerts of a repository, **When** the list, a filter, or a sort order
   uses the security marker, **Then** the marker is not revealed.
3. **Given** a newer inventory, **When** it no longer contains a version, **Then** this version leaves the list.
4. **Given** an inventory older than 48 hours, **When** the page opens, **Then** it warns about outdated data.

### User Story 2 - Approve updates (Priority: P1)

A manager selects updates, also of several repositories, checks the planned pull requests, and approves exact versions.

**Independent Test**: Approve patch, minor, and major updates of two repositories and read the resulting requests.

**Acceptance Scenarios**:

1. **Given** selected updates, **When** the manager confirms them, **Then** one request exists for the patch and minor
   updates of each repository, and one for each major update.
2. **Given** a request, **When** anyone opens it, **Then** it shows who approved which versions and when.
3. **Given** a user group that grants management of a repository, **When** a member approves an update, **Then** the
   approval is accepted. When the right ends, steps that have not started are canceled.
4. **Given** a viewer, a repository without opt-in, without runner, or without successful checks, or a provider other
   than GitHub, **When** an approval is attempted, **Then** it is refused with the reason.

### User Story 3 - Receive a tested pull request (Priority: P1)

The runner of the user creates a pull request with exactly the approved versions. Repovio follows its checks.

**Independent Test**: Claim and finish each kind of job against a synchronized pull request.

**Acceptance Scenarios**:

1. **Given** passed checks, **When** the request contains only patch and minor updates, **Then** a merge job for exactly
   this commit is offered. A major update waits for a confirmation of the displayed commit.
2. **Given** a failed check, **When** repair rules are configured, **Then** each rule is offered once, in order.
   Afterward, the request asks for help.
3. **Given** a new commit in the pull request, **When** it is synchronized, **Then** its checks are evaluated again.
4. **Given** an interrupted runner, **When** its lease expires, **Then** the job is offered again, except for an AI
   repair, which ends.

### User Story 4 - Allow one AI repair (Priority: P2)

A manager allows exactly one attempt of a coding agent for a request that needs help.

**Acceptance Scenarios**:

1. **Given** a request that needs help and a configured project, **When** a manager confirms the displayed commit,
   **Then** one AI repair is offered to runners that ask for it.
2. **Given** a successful AI repair, **When** all checks pass, **Then** the merge always waits for a confirmation.

### Edge Cases

- Two versions of one package in one file cannot be approved together.
- An approval that is given twice at the same time starts one request.
- A request can be canceled until its merge has started. The pull request stays open.
- Free-form logs from a runner are refused, so that credentials cannot reach Repovio.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Repovio MUST accept an inventory only from the runner that is assigned to an enabled repository, and only
  if it is newer than the stored one. The first inventory MUST be a silent baseline.
- **FR-002**: Lists, filters, counters, and groups MUST be limited to repositories that the caller may read.
- **FR-003**: Approvals, confirmations, and cancellations MUST be made by a signed-in manager and MUST be recorded with
  user, time, and commit. API tokens MUST NOT be able to decide.
- **FR-004**: Updates MUST be disabled for each repository until a system administrator enables them.
- **FR-005**: Repovio MUST NOT call a writing endpoint of a provider. Every write belongs to the runner.
- **FR-006**: Jobs MUST contain only data. They MUST NOT contain commands, URLs, or credentials.
- **FR-007**: A repeated result MUST NOT change anything.
- **FR-008**: The runner MUST enforce its own allowlist and MUST refuse versions other than the approved ones.
- **FR-009**: All visible texts MUST exist in every supported language.

## Success Criteria _(mandatory)_

- **SC-001**: An inventory with 1,000 updates is imported in less than 10 seconds.
- **SC-002**: The table shows a changed state within 20 seconds without a reload.
- **SC-003**: No test finds data of a repository that the caller may not read.

## Assumptions

- Package updates cover GitHub repositories, as in the predecessor project.
- Notifications about new versions and finished requests belong to
  [#144](https://github.com/repovio/repovio/issues/144).
- Jobs for labels, approved merges, and agent plans belong to [#142](https://github.com/repovio/repovio/issues/142) and
  [#143](https://github.com/repovio/repovio/issues/143).
