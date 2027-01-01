# Feature Specification: Notification Digests, Telegram, and New Events

**Feature Branch**: `claude/practical-newton-51y921`

**Created**: 2026-12-31

**Status**: Accepted

**Input**: [Issue #144](https://github.com/repovio/repovio/issues/144), the fifth work package of
[#139](https://github.com/repovio/repovio/issues/139). Source behavior: the predecessor project, version 1.8.0
(`9e4e170`), specification 001, user story 1, and specification 016.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Receive one message instead of many (Priority: P1)

A system administrator lets a channel collect its events and send them hourly or daily.

**Independent Test**: Create a channel with a digest, trigger events in two repositories, and let the digest become due.

**Acceptance Scenarios**:

1. **Given** an existing channel, **When** Repovio is upgraded, **Then** the channel keeps sending one message per event.
2. **Given** an hourly or daily digest, **When** it is due, **Then** one message lists its events by repository, each once.
3. **Given** no new event, **When** the digest would be due, **Then** nothing is sent.
4. **Given** a security alert at or above the configured severity, **When** it is opened, **Then** it is sent immediately.
5. **Given** a failed digest, **When** it is tried again, **Then** the whole message is repeated, but not to a device that
   already received it.

### User Story 2 - Use Telegram (Priority: P2)

A system administrator enters a bot token and a chat in the guided setup.

**Acceptance Scenarios**:

1. **Given** a valid token and chat ID or public name, **When** the channel is saved, **Then** both are encrypted and never
   returned.
2. **Given** an invalid token or chat, **When** the channel is saved, **Then** the field with the problem is named.

### User Story 3 - Hear about updates and the inbox (Priority: P1)

A channel subscribes to new package versions, updates that need a decision or are completed, and entries of the inbox.

**Acceptance Scenarios**:

1. **Given** a package in several manifests, **When** a new version appears, **Then** it is announced once per repository.
2. **Given** the first inventory of a repository, **When** it is imported, **Then** nothing is announced.
3. **Given** a decision of a user, **When** the status changes, **Then** nobody is notified about their own decision.
4. **Given** an automatic change, **When** an entry waits for a decision again, **Then** the message links to the inbox.

### User Story 4 - Select events by area (Priority: P3)

**Acceptance Scenarios**:

1. **Given** the events of an area, **When** the checkbox of the area is selected, **Then** all of its events are selected
   and existing filters stay.
2. **Given** some selected events, **When** the area is shown, **Then** its checkbox shows the mixed state.

### User Story 5 - Understand a failed delivery (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a refused token, an unknown recipient, or an unreachable service, **When** a delivery fails, **Then** the
   history shows this reason and the status code, but no output of Apprise.

## Requirements _(mandatory)_

- **FR-001**: The default delivery mode MUST be immediate, also for existing channels.
- **FR-002**: An hourly digest MUST be due at the full hour, a daily one at 08:00 in the time zone of the server.
- **FR-003**: Every event MUST be sent to a channel at most once after a successful delivery.
- **FR-004**: Opened alerts at or above a selectable severity MUST bypass the digest. The default is **High**; exposed
  secrets without a severity count as high.
- **FR-005**: A digest MUST fit the limit of every transport and link to the remaining events.
- **FR-006**: The digest MUST start with the numbers of new, completed, and waiting entries. Zero is left out.
- **FR-007**: Errors MUST NOT contain tokens, destination addresses, or output of Apprise.
- **FR-008**: Personal notifications MUST list the events of a digest under the current access of the recipient.
- **FR-009**: Attempts MUST keep their recipient and device for every event of a digest.
- **FR-010**: Changing the delivery mode MUST affect new events only.
- **FR-011**: Texts MUST be available in all 17 languages of the application and 13 languages of the handbook.

## Success Criteria _(mandatory)_

- **SC-001**: Ten events of an hour produce one message.
- **SC-002**: No test finds a credential in a response, a log, or the delivery history.
- **SC-003**: Migrations of the predecessor project are unchanged, so that its database can be used.

## Out of Scope

- Own digest times or time zones per channel
- Notifications to individual users other than browser push
