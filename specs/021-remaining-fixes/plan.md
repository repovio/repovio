# Implementation Plan: Remaining Fixes of the Predecessor

**Branch**: `claude/practical-newton-51y921` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #146](https://github.com/repovio/repovio/issues/146), part of
[#139](https://github.com/repovio/repovio/issues/139)

## Summary

Compare each changelog entry of the predecessor with Repovio, and port only what is missing.

## Technical Context

**Primary Dependencies**: Existing stack; no new packages

**Storage**: No change

**Testing**: Jest unit and integration tests, contract tests, web unit tests, Playwright

## Constitution Check

- **Read-only provider integration**: Passes. No new provider request.
- **Authorization in queries**: Passes. Identifiers are only checked earlier.
- **Secrets**: Passes. Failures of browser push expose a status or error code only.
- **Idempotency**: Passes. Deliveries and synchronizations keep their retry behavior.

## Decisions

- **Mark the route instead of a new page**: The address stays unchanged, so a reload and the button both repeat the
  navigation with all access checks.
- **Status code in the known format**: Browser push uses the format of the other notification errors, which the web
  application already translates.
- **One test for all routes**: The test reads the routes from the server, so it also covers routes that are added later.
