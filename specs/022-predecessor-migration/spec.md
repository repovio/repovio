# Feature Specification: Move From the Predecessor

**Feature Branch**: `claude/practical-newton-51y921`

**Created**: 2027-01-01

**Status**: Accepted

**Input**: Section "Migration of existing installations" of [#139](https://github.com/repovio/repovio/issues/139).

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Move an installation without losing data (Priority: P1)

**Acceptance Scenarios**:

1. **Given** a database of the predecessor in version 1.8.0, **When** Repovio applies its migrations, **Then** no migration
   runs twice, all rows keep their values, and the schema equals the one of a new installation.
2. **Given** an existing database of Repovio, **When** it is updated, **Then** all rows keep their values.
3. **Given** the guide, **When** an operator follows it, **Then** it covers the database, variables, images, encryption key,
   runners, tokens, and webhook addresses.

### User Story 2 - Keep this path open (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a later change to one of the 21 ported migrations, **When** the checks run, **Then** they fail.

## Requirements _(mandatory)_

- **FR-001**: The names and contents of the 21 ported migrations do not change.
- **FR-002**: Repovio does not change, read, or stop an installation of the predecessor on its own.
