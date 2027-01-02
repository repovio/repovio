# API Contract: Import Progress and Provider Rate Limits

Additive fields. Endpoints, permissions, and status codes do not change.

## `GET /jobs/repository-sync` (each item)

| Field              | Type                    | Meaning                                                                   |
| ------------------ | ----------------------- | ------------------------------------------------------------------------- |
| `rateLimitedUntil` | ISO 8601 string or null | End of the provider rate limit that holds this pending job, in the future |

## `GET /repositories/{id}` (`syncState`)

| Field              | Type                    | Meaning                                |
| ------------------ | ----------------------- | -------------------------------------- |
| `rateLimitedUntil` | ISO 8601 string or null | As above                               |
| `runAfter`         | ISO 8601 string or null | Scheduled time; null without a request |

`rateLimitedUntil` is null when the job is not `PENDING`, when the account has no hold, and when the hold has expired.
The job can start once both `rateLimitedUntil` and `runAfter` have passed.
