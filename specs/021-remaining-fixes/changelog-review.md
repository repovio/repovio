# Review of the Predecessor's Changelog

This review covers the versions 1.1.0 to 1.8.0. Earlier versions belong to the shared history.

- **Ported**: moved to Repovio with the named pull request.
- **Already solved**: Repovio had its own solution, which stays.
- **Dropped**: not moved, with the reason.

"This change" is the pull request for [issue #146](https://github.com/repovio/repovio/issues/146).

## 1.8.0

| Entry                                                                       | Result                                                           |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `d3a8315` Group the events of a notification channel by area                | Ported in [#153](https://github.com/repovio/repovio/pull/153)    |
| `d3a8315` Approve several package updates at once                           | Ported in [#150](https://github.com/repovio/repovio/pull/150)    |
| `d3a8315`, `54d548f` Open rows with a click, also with a hidden link column | Already solved. Rows open independently of their columns.        |
| `54d548f` Icon for the state of an approved update                          | Ported in [#150](https://github.com/repovio/repovio/pull/150)    |
| `9c75460` Reason of failed notifications through Apprise                    | Ported in [#153](https://github.com/repovio/repovio/pull/153)    |
| `d3a8315` Expired push subscriptions as the reason of a failed test         | Already solved. The delivery history names them for each device. |

## 1.7.0

| Entry                                                                    | Result                                                                                                                  |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `c6349c5` Collapse the groups in the sidebar by default                  | Dropped. Repovio keeps its own navigation, whose groups are expanded.                                                   |
| `0319467` Open the dashboard instead of an error on administration pages | Already solved with the access check of these pages                                                                     |
| `13ed520` Reliable browser push                                          | Already solved with the enrollment check for each device. This change adds safe status and error codes.                 |
| `074c45a` Correct value of `canManage` after changing a channel          | Already solved                                                                                                          |
| `0e0ffe8` Synchronize repositories with Dependabot alerts                | Already solved for the pages of the list. This change keeps the other alert types when GitHub rejects one.              |
| `e29fb0f` Approval note as a warning, default sizes in the inbox         | Ported in [#151](https://github.com/repovio/repovio/pull/151)                                                           |
| `9e20cc7` Reject repeated search terms and names that are not text       | Already solved with the shared contracts. This change adds a test for all lists.                                        |
| `8a315f6` Name of the switch for OIDC sign-in                            | Ported in this change                                                                                                   |
| `6f75ee9` Chats of the agent in OpenChamber                              | Ported in [#152](https://github.com/repovio/repovio/pull/152)                                                           |
| `1618cb4` Unique names for the column switches                           | Already solved with the same version of the table package                                                               |
| `7e48ccb` Readable warnings in light mode                                | Ported in [#152](https://github.com/repovio/repovio/pull/152)                                                           |
| `189afce` Find add actions by the text of their button                   | Ported in [#154](https://github.com/repovio/repovio/pull/154)                                                           |
| `3d413be` Complete workflow in the prompts for agents                    | Ported in [#152](https://github.com/repovio/repovio/pull/152)                                                           |
| `f7afaec` Remove the update banner                                       | Dropped. Repovio deliberately asks before it activates a new version ([specification 003](../003-pwa-support/spec.md)). |
| `8d1e47a` Keep the page while the server is temporarily unavailable      | Ported in this change                                                                                                   |
| `44142e7` Which tokens the workflows need                                | Ported in [#150](https://github.com/repovio/repovio/pull/150) and [#152](https://github.com/repovio/repovio/pull/152)   |

## 1.6.0

| Entry                                             | Result                                                                                                                   |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `c175b1c` Agent plans for approved issues         | Ported in [#152](https://github.com/repovio/repovio/pull/152)                                                            |
| `bd5bebd` Full names of the inbox views on phones | Ported in [#151](https://github.com/repovio/repovio/pull/151)                                                            |
| `219736d` Test environment with a tunnel          | Dropped. It is a private setup of the maintainer, depends on an external tunnel service, and does not change the images. |

## 1.5.0

| Entry                                                                | Result                                                                                                 |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `58d14ef` Documentation links in the settings                        | Ported in [#154](https://github.com/repovio/repovio/pull/154)                                          |
| `ed4f4ce` Guides and setup guide                                     | Ported in [#154](https://github.com/repovio/repovio/pull/154)                                          |
| `64a3028` Repository page with tabs and settings                     | Already solved ([specification 002](../002-repository-detail-navigation/spec.md))                      |
| `4b5a9a7` Status 400 for malformed identifiers, large request bodies | Large bodies ported in [#154](https://github.com/repovio/repovio/pull/154), identifiers in this change |
| `254b2fd` Status 409 for duplicates and 404 for missing records      | Ported in [#154](https://github.com/repovio/repovio/pull/154)                                          |
| `c39e966` Merge permission for runner tokens                         | Ported in [#152](https://github.com/repovio/repovio/pull/152)                                          |
| `13f15d8` Tell wrong credentials from other sign-in failures         | Ported in [#154](https://github.com/repovio/repovio/pull/154)                                          |
| `13f15d8` Back button while a table is loading                       | Already solved. Opening a table navigates only once.                                                   |
| `6296470` Update of `node-forge`                                     | Already solved with a newer version                                                                    |

## 1.4.0

| Entry                                                              | Result                                                                                                                |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `69302bf` API tokens and status labels                             | Ported in [#147](https://github.com/repovio/repovio/pull/147) and [#151](https://github.com/repovio/repovio/pull/151) |
| `431f0b1` Grouping, infinite scroll, approvals and jobs as tables  | Grouping ported in [#154](https://github.com/repovio/repovio/pull/154), the rest was already solved                   |
| `431f0b1` Restrict the delivery history                            | Ported in [#154](https://github.com/repovio/repovio/pull/154)                                                         |
| `5cebd09` Merge approved pull requests                             | Ported in [#152](https://github.com/repovio/repovio/pull/152)                                                         |
| `0894f7a` Combined search and command palette                      | Already solved. Missing results and actions were ported in [#154](https://github.com/repovio/repovio/pull/154).       |
| `5dbf3c6` Safe HTML in descriptions, numbers in search and filters | Ported in [#151](https://github.com/repovio/repovio/pull/151) and [#154](https://github.com/repovio/repovio/pull/154) |

## 1.1.0 to 1.3.0

| Entry                                                                | Result                                                        |
| -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `d5cbef3` One message for loading errors, missing migrations         | Ported in [#154](https://github.com/repovio/repovio/pull/154) |
| `0da41f6` Accept only documented filter and sort fields              | Already solved with the shared contracts                      |
| `2e36339` Inbox with approvals                                       | Ported in [#151](https://github.com/repovio/repovio/pull/151) |
| `2e36339` Notifications about decisions and entries in digests       | Ported in [#153](https://github.com/repovio/repovio/pull/153) |
| `0b4a289`, `0116605`, `49ea90f` Package updates, runner, AI repair   | Ported in [#150](https://github.com/repovio/repovio/pull/150) |
| `9f644ec` Digests, Telegram, names of security alerts in the history | Ported in [#153](https://github.com/repovio/repovio/pull/153) |
| `5a4eba3` Known vulnerabilities in dependencies                      | Already solved with newer versions                            |

## Open issues of the predecessor

On 2026-12-31, only issue 256 is open: digests, package overview, and approved updates. Two of its tasks are not
finished:

- **T024, use the updates in the predecessor's own repository and turn off Dependabot there**: Dropped, because the
  repository is archived.
- **T029, review the complete feature with a real runner**: Not done. Repovio contains the ported runner with its tests,
  but nobody has run it against a real n8n instance, a real provider, or a real coding agent with Repovio. The first
  installation that uses it should follow the [runner guide](../../integrations/n8n/README.md) with one test repository.
