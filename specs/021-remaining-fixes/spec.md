# Feature Specification: Remaining Fixes of the Predecessor

**Feature Branch**: `claude/practical-newton-51y921`

**Created**: 2026-12-31

**Status**: Accepted

**Input**: [Issue #146](https://github.com/repovio/repovio/issues/146), the seventh work package of
[#139](https://github.com/repovio/repovio/issues/139). Source behavior: the changelog of the predecessor project from
version 1.1.0 to 1.8.0 (`9e4e170`).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Keep the page while the server does not answer (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a stored session that cannot be checked because of a rate limit, a server error, or a missing connection,
   **When** a user opens a page, **Then** the address stays, and a message offers to try again.
2. **Given** this message, **When** the session has expired in the meantime, **Then** the next try opens the sign-in page.
3. **Given** this message on a page for another role, **When** the server answers again, **Then** the page checks the access
   before it opens.

### User Story 2 - Get a useful answer from the API (Priority: P2)

**Acceptance Scenarios**:

1. **Given** any route with an identifier in its path, **When** the identifier is malformed, **Then** the API answers with
   status 400 before it asks the database.
2. **Given** a list with a search, **When** a request repeats the search or sends another type, **Then** the API answers
   with status 400.

### User Story 3 - Keep the synchronization of a repository running (Priority: P2)

**Acceptance Scenarios**:

1. **Given** GitHub permanently rejects one type of security alert, **When** the repository is synchronized, **Then** this
   type is unavailable, and the other types are still stored.
2. **Given** invalid credentials, a rate limit, or a temporary failure, **When** the repository is synchronized, **Then**
   the synchronization fails and is repeated as before.

### User Story 4 - Find the reason of a failed browser notification (Priority: P3)

**Acceptance Scenarios**:

1. **Given** the push service rejects a message, **When** an administrator reads the delivery history or the log, **Then**
   it shows the status code, but no address, key, or answer of the push service.

## Requirements _(mandatory)_

- **FR-001**: Every changelog entry has a result in the [review](changelog-review.md).
- **FR-002**: Existing behavior of Repovio stays where it already solves the same problem.
- **FR-003**: The switch for OIDC sign-in has an accessible name and description.
- **FR-004**: New texts exist in all 17 languages of the web application.
