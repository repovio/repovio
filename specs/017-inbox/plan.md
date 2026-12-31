# Implementation Plan: Inbox for Issues and Pull Requests

**Branch**: `claude/practical-newton-51y921` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #142](https://github.com/repovio/repovio/issues/142), part of
[#139](https://github.com/repovio/repovio/issues/139)

## Summary

Port the module `work-item-workflow`, the label tasks of the runner, and the inbox pages of the predecessor project onto
Fastify, the shared Zod contracts, and user groups.

## Technical Context

**Primary Dependencies**: Existing stack

**Storage**: PostgreSQL 19; three unchanged migrations of the predecessor project

**Testing**: Jest unit and PostgreSQL integration tests, runner scripts against a local provider double, web unit tests,
Playwright

## Constitution Check

- **Read-only provider integration**: Passes. The adapters gain only a read of comments. Labels are written by
  `integrations/n8n`.
- **Authorization in queries**: Passes. The new subject `WorkItem` uses the same grants as issues and pull requests.
- **Secrets**: Passes. Task results accept fixed codes only.
- **Idempotency**: Passes. Status changes lock their entry; label tasks use the existing leases.

## Decisions

- **One status change at a time**: A pure function decides every transition. Services lock the entry, apply the change,
  and store it with its reason or decision in one transaction.
- **Same transaction as the synchronization**: An entry follows its issue or pull request in the transaction that stores
  it, so that no intermediate state is visible.
- **Fixed query contract**: The list accepts a view, a kind, and a repository only. Free conditions on relations could
  reveal data of other users.
- **Prepared tables**: The migration for tasks also contains the kinds for merges and agents. The runner interface
  accepts only labels until [#143](https://github.com/repovio/repovio/issues/143).
- **Label names**: The defaults start with `repovio-`. Labels of the predecessor are replaced at the next status change.

## Structure

- `libs/schemas/src/api/inbox.ts`, `work-item-states.ts`, `work-item-tasks.ts`: Contracts
- `apps/api/src/modules/work-item-workflow`: Status, decisions, comments, label mirror
- `apps/api/src/modules/runners/work-item-tasks.*`: Claim, heartbeat, result
- `integrations/n8n`: Workflow and script for labels
- `apps/web/app/components/modules/inbox`: List, details, decisions

## Risks

- Comments are available for GitHub only. Other providers show a link to the original.
