# Feature Specification: Runner Assignment in Repository Settings

**Feature Branch**: `claude/confident-rubin-gm5hau`

**Created**: 2027-01-01

**Status**: Draft

**Input**: [Issue #161](https://github.com/repovio/repovio/issues/161), "Assign runners from repository settings after
creation". Related: [#140](https://github.com/repovio/repovio/issues/140).

## User Scenarios & Testing

### User Story 1 - Assign a Runner from the Repository (Priority: P1)

A System Administrator opens the settings of a tracked Repository, sees which Runner is assigned, and selects another
one or clears the assignment.

**Why this priority**: Without it, no assignment would be possible once the dialog for Runners no longer offers one.

**Independent Test**: Assign, change, and clear a Runner in the settings of one Repository and check after each step
which Runner can access the Repository.

**Acceptance Scenarios**:

1. **Given** a Repository without a Runner, **When** an administrator selects an active Runner and saves, **Then** the
   settings show this Runner, and it can access the Repository.
2. **Given** a Repository assigned to Runner A, **When** an administrator selects Runner B and saves, **Then** B is the
   only assigned Runner, and the next request of A for this Repository is refused.
3. **Given** a Repository assigned to a Runner, **When** an administrator clears the assignment, **Then** no Runner can
   access the Repository.
4. **Given** an assignment from before this change, **When** nobody changes it, **Then** it remains in effect and is shown.
5. **Given** a Manager or Viewer, **When** they try to read or change an assignment, **Then** access is refused.

---

### User Story 2 - Add a Runner by Name (Priority: P2)

A System Administrator adds a Runner with only a name. It starts without Repositories.

**Why this priority**: It completes the separation of both steps but depends on User Story 1 for assignments.

**Independent Test**: Add a Runner and check that it has no Repositories and that its token can be created.

**Acceptance Scenarios**:

1. **Given** the dialog **Add runner**, **When** it opens, **Then** it asks only for a name, and its description says that
   Repositories are assigned in their settings.
2. **Given** a valid name, **When** the administrator confirms, **Then** the Runner exists with zero Repositories, and the
   dialog for its first token opens as before.
3. **Given** a Runner with Repositories, **When** an administrator renames it, **Then** its assignments stay unchanged.

### Edge Cases

- A Runner is revoked while it is being assigned: the assignment fails, and no assignment to a revoked Runner remains.
- Two administrators assign different Runners at the same time: exactly one assignment remains, and the last one wins.
- The assigned Runner is saved again: nothing changes, including the Repair Rules that the Runner reported.
- The previous Runner holds a Lease: its heartbeats and results for the Repository are refused. The work is offered again
  when the Lease expires, as after an interruption.
- No active Runner exists: the settings say so and link to the page for Runners.
- Loading or saving fails: the settings show an error, and the selection is kept.

## Requirements

### Functional Requirements

- **FR-001**: The dialog **Add runner** MUST ask only for a name and create a Runner with zero assigned Repositories.
- **FR-002**: The dialog **Edit runner** MUST change only the name and keep all assignments.
- **FR-003**: System Administrators MUST be able to see, set, change, and clear the Runner of a tracked Repository in its
  settings. Other roles MUST NOT be able to read or change it.
- **FR-004**: Only active Runners MUST be offered and accepted.
- **FR-005**: A Repository MUST have at most one assigned Runner, also with parallel requests.
- **FR-006**: Changing or clearing an assignment MUST revoke the access of the previous Runner to this Repository from its
  next request on, without changing its other assignments or its tokens.
- **FR-007**: A newly assigned Runner MUST NOT inherit Repair Rules that the previous Runner reported.
- **FR-008**: Existing assignments MUST remain in effect without a migration or any action.
- **FR-009**: All changed texts MUST exist in English and German, and in the 15 other languages of the web app.
- **FR-010**: Existing API clients that register or change Runners with Repositories MUST continue to work.

### Key Entities

- **Runner**: Existing entity, see the [glossary](../../GLOSSARY.md). It now starts without Repositories.
- **Runner assignment**: The existing connection of one Repository to at most one Runner.

## Success Criteria

- **SC-001**: An administrator can change the Runner of a Repository without leaving its settings.
- **SC-002**: After a change or removal, 100% of the following requests of the previous Runner for this Repository are
  refused.
- **SC-003**: All assignments that exist before the update exist unchanged after it.

## Assumptions

- "Authorized administrator" means System Administrator. Only this role administers Runners today (`PLAN.md`), and it is
  also the only role that can open the settings of a Repository.
- The dialog **Edit runner** loses its selection of Repositories too. Otherwise, two places would manage assignments.
- The list of Runners continues to show the assigned Repositories.

## Out of Scope

- Assigning several Repositories at once, a history of assignments, and ending Leases early.
