# Validation Guide: API Tokens and Runners

## Prerequisites

Pinned Node.js and pnpm, a disposable PostgreSQL 19 database, and synthetic users and repositories. No provider access
is needed.

## Automated checks

```sh
pnpm --dir apps/api exec prisma migrate deploy
pnpm --filter @repovio/schemas test
pnpm --dir apps/api test
pnpm --dir apps/web test
pnpm --dir apps/web e2e --trace off
pnpm lint && pnpm typecheck && pnpm format:check
```

Required evidence:

- Every registered route is called with a token that has all permissions; only the declared routes accept it.
- Each permission opens only its own routes, for owners of all three roles.
- Group grants give access to a token for all repositories, never extend a selection, and end with the group membership.
- Revocation, expiry, a changed role, and a deleted repository apply to the next request.
- Security alerts are limited to repositories that the owner manages directly or through a group.
- Parallel claims, expired leases, and repeated results behave as described in the [data model](data-model.md#lease).

## Upgrade

1. Apply the migrations to an existing Repovio database, start the API, and sign in.
2. Mark the predecessor's migrations as applied in a copy of its schema and run `prisma migrate deploy`. The three
   migrations must not run again.
3. Apply `add_api_tokens` first and an older-dated test migration afterwards, as #141 will do.

## Browser

Check both settings pages at 390 and 1440 pixels, in English, German, and Arabic (right to left):

1. Create a token, copy it, close the dialog, and confirm that the secret does not appear again.
2. Revoke it and confirm the changed state.
3. As a system administrator, register a runner, assign repositories, create its token, call
   `GET /api/v1/runner/repositories`, and see the last contact.
4. As a viewer, confirm that the runners page and the security alert permission are not available.
