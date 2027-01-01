# Feature Specification: Merges and Agent Plans After an Approval

**Feature Branch**: `claude/practical-newton-51y921`

**Created**: 2026-12-31

**Status**: Accepted

**Input**: [Issue #143](https://github.com/repovio/repovio/issues/143), the fourth work package of
[#139](https://github.com/repovio/repovio/issues/139). Source behavior: the predecessor project, version 1.8.0
(`9e4e170`), specification 002, user stories 3 and 4.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Merge an approved pull request (Priority: P1)

A manager approves a GitHub pull request in the inbox. The runner merges it after all checks have passed.

**Independent Test**: Approve a pull request, let its checks pass, and run the runner script against a local double of the
provider.

**Acceptance Scenarios**:

1. **Given** a repository without this opt-in, **When** a pull request is approved, **Then** no merge task exists.
2. **Given** the opt-in, **When** all checks of the approved commit have passed, **Then** the runner merges exactly this
   commit into the approved target branch.
3. **Given** a failed check, or no check within an hour, **When** the approval is processed, **Then** the entry fails and
   shows the reason.
4. **Given** a draft or a pull request without any known check, **When** a manager opens it, **Then** the inbox shows why
   it cannot be approved yet.
5. **Given** a new commit, another target branch, or a conflict, **When** the runner checks again immediately before the
   merge, **Then** it merges nothing and reports the reason.

### User Story 2 - Let an agent plan an issue (Priority: P1)

A manager approves an issue, reads the plan of an agent, and approves it or requests changes.

**Acceptance Scenarios**:

1. **Given** the opt-in and an approved issue, **When** the runner receives the task, **Then** the agent gets a prompt with
   the approved title and description. Comments of the issue are not included.
2. **Given** a finished agent, **When** its files pass the checks of the runner, **Then** the runner commits them to a new
   branch and comments the plan on the issue. The entry becomes **Planned**.
3. **Given** a plan, **When** the manager requests changes, **Then** the same chat continues and creates a new revision.
4. **Given** a withdrawn approval, changed content, or an expired time limit, **When** the agent works, **Then** the runner
   stops it, and nothing is published.
5. **Given** a changed workflow, agent configuration, or symbolic link, **When** the runner checks the files, **Then** it
   discards the complete result.

### User Story 3 - Change the prompts (Priority: P2)

A system administrator changes the prompts for all repositories, and a manager those of one repository.

**Acceptance Scenarios**:

1. **Given** no own text, **When** a task is created, **Then** the text of the next wider scope applies.
2. **Given** a text without a required placeholder or with an unknown one, **When** it is saved, **Then** it is refused
   with the name of the placeholder.
3. **Given** a text, **When** the user opens the preview, **Then** the complete prompt for an example issue is shown.

## Requirements _(mandatory)_

- **FR-001**: Repovio MUST NOT write to a provider. Only the runner merges, pushes, and comments.
- **FR-002**: Every automation MUST be off by default and enabled per repository. An earlier approval MUST NOT start one.
- **FR-003**: Immediately before a merge, the runner MUST check the commit, the target branch, conflicts, and all checks.
- **FR-004**: An approval MUST be withdrawn before a task is handed out if its user lost the access.
- **FR-005**: The agent MUST run in an isolated container without provider credentials and without access to Repovio, n8n,
  or the local network.
- **FR-006**: Titles and descriptions MUST be marked as text of a third party in every prompt.
- **FR-007**: Repovio MUST NOT send paths or commands to the runner. It sends the agent and a project name, which the
  runner checks against its own allowlist.
- **FR-008**: An agent task MUST NOT be handed out twice.
- **FR-009**: Only signed-in system administrators MUST be able to change global prompts, and only managers of the
  repository its own prompts. API tokens MUST NOT access prompts.
- **FR-010**: Plans are untrusted Markdown and MUST be rendered without active content.
- **FR-011**: Texts MUST be available in all 17 languages of the application and 13 languages of the handbook.

## Success Criteria _(mandatory)_

- **SC-001**: No test finds a merge of another commit than the approved one.
- **SC-002**: A cancelled, refused, or incomplete result leaves nothing at the provider.
- **SC-003**: Migrations of the predecessor project are unchanged, so that its database can be used.

## Out of Scope

- The implementation of an approved plan by an agent. The predecessor does not have it either; it needs its own issue.
- Merges and agent tasks for GitLab and Forgejo.
- Notifications about entries: with [#144](https://github.com/repovio/repovio/issues/144)
