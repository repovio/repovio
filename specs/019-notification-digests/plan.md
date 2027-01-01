# Implementation Plan: Notification Digests, Telegram, and New Events

**Branch**: `claude/practical-newton-51y921` | **Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

**Input**: [Issue #144](https://github.com/repovio/repovio/issues/144), part of
[#139](https://github.com/repovio/repovio/issues/139)

## Summary

Extend the existing deliveries with a due time and a digest, add Telegram to the guided channels, and announce package
versions, updates, and changes in the inbox.

## Technical Context

**Primary Dependencies**: Existing stack and the bundled Apprise

**Storage**: PostgreSQL 19; five unchanged migrations of the predecessor project

**Testing**: Jest unit and PostgreSQL integration tests, web unit tests, Playwright

## Constitution Check

- **Read-only provider integration**: Passes. Nothing is sent to a provider.
- **Authorization in queries**: Passes. Personal notifications keep their restriction to visible repositories.
- **Secrets**: Passes. Bot tokens are encrypted like other destinations. Errors contain fixed texts only.
- **Idempotency**: Passes. Deliveries keep their unique key per channel and event; announcements are repeated safely.

## Decisions

- **One delivery per event**: A digest is a group of deliveries with the same identifier. History, personal
  notifications, and attribution therefore work without a second model.
- **Derived identifier**: The identifier of a digest depends on the channel and its due time, so that several instances
  fill the same digest without a lock.
- **Fixed error texts**: The API stores English sentences from a closed list, which the application translates.
- **Expired devices**: Repovio keeps its own handling of expired browser devices and recipient attribution.
- **Digest in browser push**: The notification names the number of events and the first repositories, because its size is
  limited.

## Structure

- `apps/api/src/modules/notifications`: Schedule, digest text, error reasons, Telegram, delivery
- `apps/api/src/modules/{package-updates,update-requests,work-item-workflow}`: Announcements
- `libs/schemas/src/api/notifications.ts`: Contracts
- `apps/web/app/components/modules/notifications`: Channel setup, delivery details

## Risks

- Many package versions can appear at once. The handbook recommends a digest for this event.
- The digest contains links to repositories. As before, only system administrators configure channels.
