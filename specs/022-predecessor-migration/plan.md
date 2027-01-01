# Implementation Plan: Move From the Predecessor

**Branch**: `claude/practical-newton-51y921` | **Date**: 2027-01-01 | **Spec**: [spec.md](spec.md)

**Input**: Part of [#139](https://github.com/repovio/repovio/issues/139)

## Summary

Secure the compatibility of both databases with tests, and describe the move in a guide.

## Decisions

- **Same migration history**: The predecessor lacks 10 older migrations of Repovio. `prisma migrate deploy` applies
  missing migrations also if later ones exist. A separate migration path is not necessary.
- **Checksums**: Prisma does not stop if an applied migration has changed. A test compares the 21 files instead.
- **Upgrade test**: The existing test for PostgreSQL upgrades also applies the history of the predecessor, stores data,
  and continues with the complete history.
- **Guide in the repository**: It complements the existing guide for PostgreSQL 19, which is also only in `docs`.

## Constitution Check

- **Read-only provider integration, authorization, idempotency**: Not affected.
- **Secrets**: Passes. Tests contain synthetic values only.
