# Feature Specification: Clear Errors, Grouped Tables, Search, Help Links, and Guides

**Feature Branch**: `claude/practical-newton-51y921`

**Created**: 2026-12-31

**Status**: Accepted

**Input**: [Issue #145](https://github.com/repovio/repovio/issues/145), the sixth work package of
[#139](https://github.com/repovio/repovio/issues/139). Source behavior: the predecessor project, version 1.8.0
(`9e4e170`), specifications 003 and 012.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Understand what went wrong (Priority: P1)

**Acceptance Scenarios**:

1. **Given** several failed parts of a page, **When** the page is shown, **Then** one message names them and offers one
   retry for all of them.
2. **Given** a list that failed to load, **When** the page is shown, **Then** it does not claim that there are no entries.
3. **Given** a database without all migrations of the release, **When** a user opens Repovio, **Then** one banner says so,
   requests that need the database get one stable error, and background jobs pause.
4. **Given** the missing migrations were applied, **When** at most 15 seconds have passed, **Then** Repovio continues
   without a restart.

### User Story 2 - Group every table (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a table, **When** the user opens the grouping menu, **Then** it offers the fields of the
   [grouping contract](contracts/grouping.md).
2. **Given** two grouping fields, **When** a group is opened, **Then** it shows its subgroups, and a subgroup shows its
   rows.
3. **Given** a user with access through a user group, **When** groups are counted, **Then** the counts contain exactly the
   records that the list shows to this user.
4. **Given** a chosen grouping, **When** the user returns to the page, **Then** it is still set.

### User Story 3 - Find actions and entries (Priority: P3)

**Acceptance Scenarios**:

1. **Given** the term `#264` or `264`, **When** the user searches, **Then** issues and pull requests with this number come
   first.
2. **Given** one kind of result fails, **When** the user searches, **Then** the other results are shown and the failed kind
   is named.
3. **Given** an action of the predecessor, **When** the user searches for the text of its button, **Then** Repovio finds it.

### User Story 4 - Open the matching handbook section (Priority: P3)

**Acceptance Scenarios**:

1. **Given** any settings area, **When** the user selects its help link, **Then** the matching section of the handbook
   opens in a new tab, in the language of the application if the handbook has it.
2. **Given** a renamed section, **When** the checks run, **Then** they fail and name the broken link.

### User Story 5 - Learn Repovio with guides (Priority: P3)

**Acceptance Scenarios**:

1. **Given** a system administrator and no repository, **When** they sign in, **Then** a setup guide leads from the
   provider account to the first webhook delivery and recognizes completed steps.
2. **Given** a page that a user has not visited, **When** they open it, **Then** a short guide explains it once, on all of
   their browsers.
3. **Given** the help window, **When** the user selects a guide, **Then** its page opens and the guide plays again.
4. **Given** the automatic start is turned off, **When** the user opens a new page, **Then** no guide starts.
5. **Given** a user without access to a function, **When** they open the help window, **Then** its guide is not listed.

## Requirements _(mandatory)_

- **FR-001**: A page MUST show one message for all loading errors, and name only parts that failed.
- **FR-002**: Repovio MUST compare its migrations with the database. Failed and rolled back migrations count as missing.
  A newer database MUST NOT block anything.
- **FR-003**: Health, version, and the endpoints for the session MUST stay available while migrations are missing.
- **FR-004**: Error responses MUST NOT name tables, columns, or stored values.
- **FR-005**: Groups MUST use the same authorization as the list. Unsupported fields and fields that the user may not read
  MUST be refused.
- **FR-006**: Grouping MUST support up to two levels. The counts of all groups MUST add up to the total of the list.
- **FR-007**: The status of guides MUST be stored per user. Unknown guides and guides of another role MUST be refused.
- **FR-008**: Guides MUST NOT submit a form or change anything at a provider. Every guide MUST be skippable.
- **FR-009**: Guides MUST work with the keyboard and a screen reader, respect reduced motion, and fit 360 pixels.
- **FR-010**: Texts MUST be available in all 17 languages of the application and 13 languages of the handbook.

## Success Criteria _(mandatory)_

- **SC-001**: Every tested combination of failed requests leads to at most one message.
- **SC-002**: For every field of the grouping contract, the counts add up to the total of the list.
- **SC-003**: Every help link leads to an existing section, which a check proves.

## Out of Scope

- Applying migrations from the interface
- A new layout of the inbox, and collapsing the groups of the sidebar
- Grouping by dates or by relations with several values, such as labels
- Grouping of small lists inside a card, such as the members of a repository
