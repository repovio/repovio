# Research: Runner Assignment in Repository Settings

## 1. Endpoint for the assignment

**Decision**: Add `PUT /repositories/{repositoryId}/runner` with `{ "runnerId": "<uuid>" | null }` in the runners module.

**Rationale**: `PATCH /runners/{id}` replaces the complete list of one Runner and answers 409 when a Repository belongs
to another Runner. A change would need two requests, would lose parallel changes of other Repositories, and would leave
the Repository without a Runner in between. One idempotent request per Repository avoids this.

**Alternatives considered**: A field in `PATCH /repositories/{id}` mixes the Runner administration with settings that
other rules protect.

## 2. Reading the assignment

**Decision**: The card loads `GET /runners`. It returns all Runners with their Repositories, so one response provides the
options and the current assignment.

**Alternatives considered**: A separate `GET` adds a request and a second state that can differ from the list.

## 3. Atomic change

**Decision**: In one transaction, lock the active Runner as `RunnersService.update` does, and then upsert the row, which is
unique for each Repository. Skip the write when the Runner is already assigned. Otherwise, clear the Repair Rules.

**Rationale**: The lock prevents an assignment to a Runner that is being revoked. The unique index guarantees one
assignment, and parallel changes end with the last one. No migration is necessary.

## 4. Revoking access

**Decision**: No additional step. Tokens (`ApiTokenService.resolveScope`) and jobs (`whereRunnerRepository`) check the
assignment in every request. New tests prove it for a change and a removal, including a held Lease.

**Consequence**: A token that is limited to selected Repositories does not include later assignments. The handbook says so.

## 5. Compatibility of the API

**Decision**: `repositoryIds` becomes optional for `POST /runners` with an empty list as default. `PATCH /runners/{id}`
stays unchanged.

**Rationale**: Release 3.0.0 contains both. The web app no longer sends the field, which fulfills the issue without a
breaking change.

## 6. Confirmation

**Decision**: No extra dialog. The card has an explicit **Save** button and says before saving that the previous Runner
loses access. The change can be undone at any time.
