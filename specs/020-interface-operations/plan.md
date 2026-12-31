# Implementation Plan: Clear Errors, Grouped Tables, Search, Help Links, and Guides

**Branch**: `claude/practical-newton-51y921` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #145](https://github.com/repovio/repovio/issues/145), part of
[#139](https://github.com/repovio/repovio/issues/139)

## Summary

Port the interface and operations improvements of the predecessor on top of the existing layout, tables, and search of
Repovio.

## Technical Context

**Primary Dependencies**: Existing stack; no new packages

**Storage**: PostgreSQL 19; one unchanged migration of the predecessor project (`add_user_guides`)

**Testing**: Jest unit and PostgreSQL integration tests, web unit tests, Playwright

## Constitution Check

- **Read-only provider integration**: Passes. Guides only explain steps at a provider.
- **Authorization in queries**: Passes. Groups use the ability restriction of their list.
- **Secrets**: Passes. Guides never read fields, and errors contain fixed texts only.
- **Idempotency**: Passes. Storing the status of a guide can be repeated. Refused webhook deliveries can be sent again.

## Decisions

- **One open group**: Tables keep their existing rows and open one branch at a time, as introduced with the first grouping.
  The second level adds its groups below the open group.
- **Changed response of `group-by`**: The endpoints were not part of a release, so they can return names next to the
  counts.
- **Relations as conditions**: The browser opens a group of a relation, such as the provider type, with a filter that the
  list already supports.
- **Search and shortcuts stay**: Only missing results and actions are added.
- **Existing users see page guides once**, because earlier visits are unknown. The first guide offers to turn this off.

## Structure

- `apps/api/src/modules/health`: Schema state and guard
- `apps/api/src/util/grouping`: Fields, counts, and names of groups
- `apps/api/src/modules/guides`: Status of guides and progress of the setup
- `apps/web/app/composables/app`: Page errors, schema state, guides
- `apps/web/app/guides`: Definitions of the guides

## Risks

- A guide can point to an element that no longer exists. A test compares the definitions with the rendered pages.
- Missing migrations also refuse webhook deliveries with status 503. Providers can send them again, and polling
  synchronizes the data anyway.
