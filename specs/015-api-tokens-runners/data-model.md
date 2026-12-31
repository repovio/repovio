# Data Model: API Tokens and Runners

All tables come from unchanged migrations of the predecessor project. Prisma models are stored in one file per model.

## ApiToken (`api_tokens`)

| Field             | Rule                                                    |
| ----------------- | ------------------------------------------------------- |
| `name`            | 1 to 100 characters after trimming                      |
| `tokenHash`       | Unique SHA-256 hash; never returned                     |
| `tokenPrefix`     | First 20 characters, for recognition                    |
| `permissions`     | At least one; unknown stored values grant nothing       |
| `allRepositories` | True exactly when no repository is selected at creation |
| `expiresAt`       | Empty or in the future at creation                      |
| `lastUsedAt`      | Updated by each successful authentication               |
| `revokedAt`       | Set once                                                |
| `userId`          | Owner; deleting the user deletes the token              |
| `runnerId`        | Set exactly when the token has runner permissions       |

State: `REVOKED` if `revokedAt` is set, otherwise `EXPIRED` if `expiresAt` has passed, otherwise `ACTIVE`.

## ApiTokenRepository (`api_token_repositories`)

Selected repository of a token, unique per token and repository. It is deleted with either side. A token with
`allRepositories = false` and no remaining rows accesses nothing.

## Runner (`runners`)

| Field                      | Rule                                                                 |
| -------------------------- | -------------------------------------------------------------------- |
| `name`                     | 1 to 100 characters after trimming                                   |
| `lastSeenAt`               | Updated by each authenticated runner request                         |
| `revokedAt`                | Set once; also revokes tokens and removes assignments                |
| `tokenHash`, `tokenPrefix` | Kept for the unchanged migration; Repovio never reads or writes them |

## RunnerRepository (`runner_repositories`)

Assignment of one repository to one runner; `repositoryId` is unique. `repairRules` stays empty until #141.

## Effective access of a token

```text
permitted repositories = access of the owner now (role, memberships, groups)
                         ∩ selected repositories, unless allRepositories
                         ∩ repositories assigned to the runner, if runnerId is set
security alerts        = permitted repositories that the owner manages
```

## Lease

Columns shared by the later job tables: `status`, `leaseId`, `leaseExpiresAt`, `attempt`, `startedAt`, `updatedAt`.

```text
AVAILABLE --claim--> LEASED --result--> SUCCEEDED | FAILED | ...
LEASED --10 minutes without heartbeat, next claim--> LEASED (new leaseId, attempt + 1)
```

A claim locks its row with `FOR UPDATE SKIP LOCKED`. A result needs the current, unexpired `leaseId`. Repeating a stored
result with the same `leaseId` changes nothing.
