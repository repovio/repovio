# Implementation Plan: Merges and Agent Plans After an Approval

**Branch**: `claude/practical-newton-51y921` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #143](https://github.com/repovio/repovio/issues/143), part of
[#139](https://github.com/repovio/repovio/issues/139)

## Summary

Port the merge tasks, the agent tasks, the prompts, and the isolated agent container of the predecessor project onto the
inbox, the shared Zod contracts, and user groups.

## Technical Context

**Primary Dependencies**: Existing stack; the container of the agent is separate and pins its own programs

**Storage**: PostgreSQL 19; three unchanged migrations of the predecessor project

**Testing**: Jest unit and PostgreSQL integration tests, runner scripts and the network gateway against local doubles, web
unit tests, Playwright

## Constitution Check

- **Read-only provider integration**: Passes. Merges, commits, and comments are written by `integrations/n8n`.
- **Authorization in queries**: Passes. Prompts use the current direct and group access; a hidden repository answers 404.
- **Secrets**: Passes. The provider token exists only on the host of the runner, outside the container of the agent.
- **Idempotency**: Passes. Results can be reported again; an expired merge is offered again because the runner recognizes a
  finished one, and an expired agent task fails.

## Decisions

- **Checks twice**: Repovio offers a merge only after its stored checks have passed. The runner reads them again at the
  provider immediately before the merge, because the stored state can be outdated.
- **Reasons before the approval**: The details name why an approval would lead to nothing, so that the button is hidden
  instead of failing later.
- **Prompt in the task**: The task stores the finished prompt. A later change applies to new tasks only.
- **Same task contract**: Labels, merges, and plans use one interface. Each kind needs its own token permission.
- **Agent without network access**: The container reaches only the hosts of an allowlist, through a gateway that refuses
  private addresses.

## Structure

- `libs/schemas/src/api/prompts.ts`, `inbox.ts`, `work-item-tasks.ts`: Contracts
- `apps/api/src/modules/prompt-templates`: Prompts and placeholders
- `apps/api/src/modules/work-item-workflow`: Merge and agent tasks, reasons that block an approval
- `apps/api/src/modules/runners/work-item-tasks.*`: Claim, heartbeat, result
- `integrations/n8n`: Workflows and scripts for merges and agents; `agent/` contains the container
- `apps/web/app/components/modules/{inbox,prompts,repositories}`: Plans, decisions, settings

## Risks

- An agent follows untrusted text. The container, the checks of the runner, and the review of the plan limit the effect.
- Workflows of a repository can run for the pushed branch. The guide explains how to restrict them first.
