# API Contract: Runner Assignment

## `PUT /repositories/{repositoryId}/runner`

Signed-in System Administrators only. API tokens and MCP tokens are refused, as for all Runner administration.

```json
{ "runnerId": "9d8c5f0e-7f43-4a3f-8a39-f0f0b3b6b7a1" }
```

`runnerId` is required; `null` clears the assignment. Unknown fields are refused.

| Status | Meaning                                                            |
| ------ | ------------------------------------------------------------------ |
| 204    | The assignment is stored. Repeating the request changes nothing.   |
| 400    | Invalid identifier or body                                         |
| 401    | No valid session                                                   |
| 403    | Not a System Administrator                                         |
| 404    | The Repository does not exist, or the Runner is unknown or revoked |

## `POST /runners`

`repositoryIds` becomes optional with the default `[]`. Everything else stays unchanged.
