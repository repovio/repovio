# Research: API Tokens and Runners

Compared: the predecessor project linked in [#139](https://github.com/repovio/repovio/issues/139), at `9e4e170`, and
Repovio `729d9a0`.

## 1. Effect of user groups

- **Decision**: Groups count as current access of the owner. A token with selected repositories never reaches others. A
  token for all repositories follows the owner's access, including access through groups.
- **Rationale**: The token never has more rights than its owner or its selection, and the option keeps its literal
  meaning. The predecessor reads only direct memberships, which would exclude users who have access only through a
  group.
- **Alternatives considered**: Ignoring groups for tokens (tokens would not work for these users); fixing the list of
  repositories when the token is created (identical to selecting repositories).

## 2. Request identity

- **Decision**: Attach the token's access to the request user and return its ability from `createForUser`.
- **Rationale**: Repovio's query services load memberships again by user ID. Without this central branch, group grants
  and the administrator role of the owner would widen a token.
- **Alternatives considered**: A separate parameter in each query service (easy to forget in a new service).
- **Finding**: `SecurityAlertsQueryService` refuses the role `VIEWER` and returns no restriction for administrators.
  Both methods need a token branch and dedicated tests.

## 3. Job endpoints without a job type

- **Decision**: Deliver the lease logic now and the claim, heartbeat, and result endpoints with their first job type.
- **Rationale**: In the predecessor these endpoints read `update_jobs`, which belongs to the package updates of #141.
  Now they could only answer "no work" and would need an abstraction without a user. The lease logic still proves the
  acceptance criterion for interrupted jobs.
- **Alternatives considered**: Endpoints with a handler registry and no handler (matches the text of #140 literally, but
  adds an unused abstraction); moving `add_update_requests` here (pulls the tables of #141 forward).

## 4. Token formats

- **Decision**: Issue `repovio_api_` tokens with 256 random bits, store SHA-256 hashes, and refuse the predecessor's
  tokens.
- **Rationale**: Repovio already renamed and refuses the predecessor's MCP tokens. Runners need a new address in any
  case. A slow password hash is unnecessary for random 256-bit values.
- **Alternatives considered**: Accepting the predecessor's token prefix permanently (keeps an old format without an end
  date).

## 5. Migrations

- **Decision**: Copy the three migrations byte for byte, with names and timestamps.
- **Rationale**: Prisma identifies applied migrations by name and checksum. They depend only on `users` and
  `repositories`, which exist in both projects.
- **To verify during implementation**: `prisma migrate deploy` with migrations that arrive in a different order.

## 6. Pagination of token and runner lists

- **Decision**: Return plain arrays, as for MCP tokens.
- **Rationale**: Installations have few entries. Resource queries would add filters that no page uses.
