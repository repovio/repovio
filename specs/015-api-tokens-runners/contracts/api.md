# API Contract: API Tokens and Runners

All paths are below `/api/v1`. Contracts are strict Zod schemas in `libs/schemas`.

## Token management (session only)

| Endpoint                 | Result                                                                    |
| ------------------------ | ------------------------------------------------------------------------- |
| `GET /api-tokens`        | Own tokens; all tokens for system administrators; never secrets or hashes |
| `POST /api-tokens`       | 201 with metadata and `token`, `Cache-Control: no-store`                  |
| `DELETE /api-tokens/:id` | 204, also for unknown tokens and tokens of others, which remain unchanged |

Creation input: `name`, `permissions`, `allRepositories`, `repositoryIds`, optional `expiresAt`, optional `runnerId`.
Invalid combinations answer 400, grants beyond the caller's rights 403.

## Runner administration (session of a system administrator)

| Endpoint              | Result                                                                      |
| --------------------- | --------------------------------------------------------------------------- |
| `GET /runners`        | Runners with assigned repositories and last contact                         |
| `POST /runners`       | 201; input `name`, `repositoryIds`; 409 if a repository is already assigned |
| `PATCH /runners/:id`  | 200; optional `name`, `repositoryIds`; 404 for revoked runners              |
| `DELETE /runners/:id` | 204; revokes the runner and its tokens and releases its repositories        |

## Permissions

| Permission                                                         | Accepted routes                                                                     |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| `repositories:read`                                                | `GET /repositories`, `GET /repositories/:id`, without members                       |
| `workflow-runs:read`                                               | `GET /workflow-runs`, `GET /workflow-runs/needs-attention`                          |
| `work-items:read`                                                  | `GET /issues` and `/pull-requests`, each also `/summary`, `/filter-options`, `/:id` |
| `security-alerts:read`                                             | `GET /security-alerts`, `/summary`, `/filter-options`, `/:id`                       |
| `packages:read`                                                    | None until #141                                                                     |
| `runner:packages`, `runner:labels`, `runner:merge`, `runner:agent` | `GET /runner/repositories`; job routes from #141 to #143                            |

Accepted routes carry `x-api-token-permissions` in the OpenAPI document. Responses: 401 for an invalid token or a route
that does not accept tokens, 403 for a missing permission, 404 for a record outside the token's repositories.

Filters, sorting, and selections of API tokens may use only fields and relations of the queried resource. Relations that
reach further, such as repository members or the other repositories of a provider account, are refused with 400, because
a filter discloses whether a record matches.

## Runner interface

`GET /runner/repositories` returns `id`, `providerType`, `baseUrl`, `owner`, and `name` of enabled repositories.

The following protocol is fixed here and implemented by each job type from #141 onward:

| Endpoint                          | Result                                                                |
| --------------------------------- | --------------------------------------------------------------------- |
| `POST /runner/jobs/claim`         | 200 with data and `leaseId`, `leaseExpiresAt`; 204 when there is none |
| `POST /runner/jobs/:id/heartbeat` | 204; 409 for a wrong or expired lease                                 |
| `POST /runner/jobs/:id/result`    | 204, also when repeated; 409 for a wrong or expired lease             |

Jobs contain data only, never commands or credentials. Results use fixed error codes instead of free text.
