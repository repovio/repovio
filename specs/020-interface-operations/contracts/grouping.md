# Grouping contract

`GET /<resource>/group-by` counts the records of a list for every value of one field. It accepts the filter and the search
of the list. For the second level, the filter also contains the value of the first level.

```json
{
  "items": [{ "repositoryId": "1f0c…", "_count": { "_all": 12 } }],
  "labels": { "1f0c…": "repovio/repovio" }
}
```

- `labels` exists only for related records and names the values of the response.
- `null` is the group of records without a value and comes last.
- Unsupported fields return status 400.

| List                                 | Fields                                                                                                          |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `workflow-runs`, `…/needs-attention` | `status`, `workflowId`, `event`, `repositoryId`, `providerType`                                                 |
| `workflow-runs/awaiting-approval`    | `workflowId`, `event`, `repositoryId`, `providerType`                                                           |
| `issues`                             | `state`, `milestone`, `authorId`, `repositoryId`, `providerType`                                                |
| `pull-requests`                      | `state`, `draft`, `workflowStatus`, `targetBranch`, `authorId`, `repositoryId`, `providerType`                  |
| `package-updates`                    | `updateType`, `manager`, `packageName`, `fixesSecurityAlert`, `repositoryId`, `providerType`                    |
| `security-alerts`                    | `severity`, `state`, `packageName`, `ecosystem`, `tool`, `ruleId`, `secretType`, `repositoryId`, `providerType` |
| `repositories`                       | `owner`, `enabled`, `providerAccountId`, `providerType`                                                         |
| `jobs/repository-sync`               | `status`, `providerAccountId`, `providerType`                                                                   |
| `notification-channels/query`        | `type`, `enabled`, `deliveryMode`                                                                               |
| `notification-deliveries/query`      | `status`, `kind`, `eventType`, `notificationChannelId`, `repositoryId`                                          |
| `users`                              | `role`, `authProvider`                                                                                          |
| `provider-accounts`                  | `providerType`, `enabled`                                                                                       |

## Notes

- `groupValueWhere` in `@repovio/schemas` translates a group into the filter of its list. The web application and the
  tests of the API use the same function.
- `fixesSecurityAlert` requires access to security alerts. Other users receive status 400.
- API tokens cannot read groups.
