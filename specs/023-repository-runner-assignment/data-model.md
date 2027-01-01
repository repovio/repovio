# Data Model: Runner Assignment in Repository Settings

No migration. `RunnerRepository` (`runner_repositories`) stays as it is; `repositoryId` is already unique.

| Change            | Effect on the row of the Repository                                 |
| ----------------- | ------------------------------------------------------------------- |
| Assign            | Created with `runnerId` and empty `repairRules`                     |
| Change            | `runnerId` replaced, `repairRules` emptied until the next inventory |
| Save the same     | Unchanged                                                           |
| Clear             | Deleted; repeating it changes nothing                               |
| Revoke the Runner | Deleted, as before                                                  |
