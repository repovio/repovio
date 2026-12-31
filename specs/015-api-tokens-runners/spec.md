# Feature Specification: API Tokens and Runners

**Feature Branch**: `claude/practical-newton-51y921`

**Created**: 2026-12-31

**Status**: Draft

**Input**: [Issue #140](https://github.com/repovio/repovio/issues/140), the first work package of
[#139](https://github.com/repovio/repovio/issues/139). Source behavior: the predecessor project, version 1.8.0
(`9e4e170`).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Give a program restricted read access (Priority: P1)

A user creates a named API token with selected permissions and repositories, copies it once, and lets a script read that
data. The user can revoke the token at any time.

**Why this priority**: Every later package that uses an external program depends on this access.

**Independent Test**: Create a token for one repository and one permission, then call permitted and other endpoints.

**Acceptance Scenarios**:

1. **Given** a token for repository A with the permission to read issues, **When** it lists issues, **Then** only issues
   of A are returned, even if its owner is a system administrator.
2. **Given** the same token, **When** it calls an endpoint of another permission, **Then** access is refused.
3. **Given** an owner who gains access to repository B through a user group, **When** a token limited to A is used,
   **Then** B stays inaccessible.
4. **Given** an owner who loses access to A, **When** the token is used again, **Then** A is no longer accessible.
5. **Given** a created token, **When** its creation dialog is closed, **Then** the secret cannot be displayed again.

### User Story 2 - Register a runner (Priority: P2)

A system administrator registers a runner, assigns repositories, and creates a runner token for a program in their own
network. The program lists its repositories; the administrator sees when it last made contact.

**Why this priority**: Approved work needs an identified executor, but reading works without one.

**Independent Test**: Register a runner, use its token to list assigned repositories, then revoke the runner.

**Acceptance Scenarios**:

1. **Given** a runner with two repositories and a token limited to one, **When** it lists repositories, **Then** it
   receives only that one, without provider credentials.
2. **Given** a repository assigned to one runner, **When** it is assigned to another, **Then** the change is refused.
3. **Given** a revoked runner, **When** any of its tokens is used, **Then** access is refused and its repositories can
   be assigned to another runner.
4. **Given** a runner token whose owner is no longer a system administrator, **When** it is used, **Then** access is
   refused.

### User Story 3 - Reserve work safely (Priority: P3)

Later packages hand work to runners through temporary reservations, so that an interrupted runner never blocks work and
two runners never perform the same work.

**Why this priority**: It has no visible effect until the first job type exists, but defines the protocol for all of
them.

**Independent Test**: Reserve test entries in parallel, let a reservation expire, and report results repeatedly.

**Acceptance Scenarios**:

1. **Given** one available entry, **When** two runners ask at the same time, **Then** exactly one receives it.
2. **Given** an expired reservation, **When** a runner asks again, **Then** the entry is offered with a new reservation,
   and results for the old reservation are refused.
3. **Given** a stored result, **When** the same result is reported again, **Then** nothing changes.

### Edge Cases

- All selected repositories were deleted: the token accesses nothing; it never falls back to all repositories.
- The token expires or is revoked while a request is authenticated: access is refused.
- A manager becomes a viewer: security alerts are no longer readable with existing tokens.
- An MCP token or sign-in session is used on the runner interface, or an API token on MCP: access is refused.
- A database already contains the predecessor's tables: the upgrade does not run their migrations again.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: Users MUST be able to create, list, and revoke their own API tokens; system administrators MUST also see
  and revoke the tokens of other users.
- **FR-002**: A token MUST have a name, at least one permission, either selected repositories or all repositories of its
  owner, and an optional expiry in the future.
- **FR-003**: Read permissions MUST cover repositories, workflow runs, work items, security alerts, and packages. Runner
  permissions MUST cover packages, labels, merging, and agents.
- **FR-004**: Every request MUST be limited to the intersection of the token's grant and the owner's current access.
  User groups count toward the owner's access but MUST NOT extend a selection of repositories.
- **FR-005**: Endpoints MUST refuse API tokens unless they explicitly accept one of the token's permissions.
- **FR-006**: Tokens MUST NOT manage tokens, runners, users, settings, or credentials, and MUST NOT make decisions.
- **FR-007**: The secret MUST be shown only in the creation response and stored only as a hash. It MUST NOT be logged.
- **FR-008**: System administrators MUST be able to register, rename, assign repositories to, and revoke runners. A
  repository MUST belong to at most one runner.
- **FR-009**: Runner permissions MUST require a token bound to an active runner and owned by a system administrator.
- **FR-010**: A runner MUST be able to list its assigned, enabled repositories without credentials. Repovio MUST NOT
  open connections to runners or send them commands or provider credentials.
- **FR-011**: Reservations of runner work MUST be exclusive, expire without a heartbeat, and accept each result once.
- **FR-012**: The settings MUST offer pages for API tokens and, for system administrators, runners in all 17 languages.
- **FR-013**: `PLAN.md`, the constitution, and `GLOSSARY.md` MUST define approvals, API tokens, and runners and keep
  Repovio read-only toward providers.
- **FR-014**: The predecessor's migrations `add_runners`, `add_api_tokens`, and `make_runner_tokens_optional` MUST keep
  their names and contents.

### Key Entities

- **API Token**: Credential of a User with permissions, a repository scope, an optional expiry, and an optional Runner.
- **Runner**: External program registered by a System Administrator, with assigned Repositories and its last contact.
- **Lease**: Temporary, exclusive reservation of one entry of runner work.

## Success Criteria _(mandatory)_

- **SC-001**: An automated check over every API route finds no route that accepts an API token without being declared.
- **SC-002**: Access changes of the owner and revocations apply to the next request of a token.
- **SC-003**: Parallel requests for work never return the same entry twice within a valid reservation.
- **SC-004**: Without tokens or runners, existing installations behave as before the upgrade.
- **SC-005**: Both settings pages are usable at phone and desktop width in every application language.

## Assumptions

- Job types, and with them any provider write by a runner, are added by issues #141 to #143.
- Tokens of the predecessor are not accepted by Repovio, as is already the case for MCP tokens. Users create new ones
  when they move; the migration guide of #139 covers this.
- Permissions of a token cannot be changed after creation.
