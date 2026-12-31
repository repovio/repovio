# Feature Specification: Inbox for Issues and Pull Requests

**Feature Branch**: `claude/practical-newton-51y921`

**Created**: 2026-12-31

**Status**: Accepted

**Input**: [Issue #142](https://github.com/repovio/repovio/issues/142), the third work package of
[#139](https://github.com/repovio/repovio/issues/139). Source behavior: the predecessor project, version 1.8.0
(`9e4e170`), specification 002, user stories 1 and 2.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Decide in one place (Priority: P1)

A manager opens the **Inbox**, reads new issues and pull requests of the assigned repositories, and approves or rejects
them.

**Independent Test**: Synchronize two repositories, sign in as the manager of one of them, and decide about its entries.

**Acceptance Scenarios**:

1. **Given** an open issue or pull request, **When** it is synchronized for the first time, **Then** it is listed under
   **Needs a decision**. Entries that were closed before are not listed.
2. **Given** an entry, **When** the manager opens it, **Then** its description, comments, labels, and history are shown.
   Comments are read from the provider and not stored.
3. **Given** a manager through a direct membership or a user group, **When** they decide, **Then** the decision is stored
   with the user, the time, and the content. When the right ends, an approval is withdrawn.
4. **Given** a viewer or an API token, **When** they open the inbox, **Then** they can read but not decide.
5. **Given** several unwanted entries, **When** the manager selects them, **Then** they are rejected together. Entries
   that cannot be rejected anymore are skipped.
6. **Given** a phone, **When** the manager uses the inbox, **Then** the list and the details are separate screens, and
   every decision is reachable.

### User Story 2 - Rely on an approval (Priority: P1)

An approval applies to exactly the content that the manager saw.

**Acceptance Scenarios**:

1. **Given** displayed content, **When** the title, the description, the commit, or the target branch changes before the
   decision, **Then** the decision is refused and the new content is shown.
2. **Given** an approved entry, **When** its content changes, **Then** it returns to **Needs a decision** with the reason.
3. **Given** an entry, **When** it is closed, merged, or reopened at the provider, **Then** its status follows.
4. **Given** the pull request of a package update, **When** a manager opens it, **Then** the inbox links to the update and
   offers no own decision.

### User Story 3 - See the status at the provider (Priority: P2)

A system administrator lets the runner mirror the status as a label.

**Acceptance Scenarios**:

1. **Given** a repository without this opt-in, **When** a status changes, **Then** no task for a label exists.
2. **Given** the opt-in, **When** a status changes, **Then** the runner sets the label of the new status and removes the
   previous one. Several quick changes result in one task.
3. **Given** a label set by someone else, **When** it is synchronized, **Then** the status stays unchanged.
4. **Given** the system settings, **When** the administrator changes a name, **Then** it applies to later changes. An
   empty name disables the label of this status.

## Requirements _(mandatory)_

- **FR-001**: Repovio MUST NOT write to a provider. Only the runner sets labels.
- **FR-002**: Every read and decision MUST be restricted in the database query by the current direct and group access.
- **FR-003**: Decisions MUST require a signed-in user. API tokens MUST NOT decide.
- **FR-004**: A decision MUST contain the fingerprint of the displayed content and be refused when it is outdated.
- **FR-005**: Two decisions at the same time MUST NOT both be applied.
- **FR-006**: A runner MUST NOT receive the tasks of repositories outside its assignment and token.
- **FR-007**: Texts MUST be available in all 17 languages of the application and 13 languages of the handbook.

## Success Criteria _(mandatory)_

- **SC-001**: Each visible entry belongs to exactly one of three views, and the counters match the lists.
- **SC-002**: The inbox works without a runner.
- **SC-003**: Migrations of the predecessor project are unchanged, so that its database can be used.

## Out of Scope

- Merges, plans, and implementations after an approval, and the reasons that block such an approval: with
  [#143](https://github.com/repovio/repovio/issues/143). Without automation, no condition blocks an approval.
- Notifications about entries: with [#144](https://github.com/repovio/repovio/issues/144)
