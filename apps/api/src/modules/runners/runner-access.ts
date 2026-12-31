import type { ApiTokenPermission } from '@repovio/schemas';

import type { Prisma } from '../../generated/prisma/client.js';

/** Runner that sent a request, limited to the token that it used. */
export interface RunnerAccess {
  /** Local identifier of the active runner. */
  id: string;
  /** Permissions of the token. */
  permissions: readonly ApiTokenPermission[];
  /** Repositories that the token permits at the time of the request. */
  repositoryIds: string[];
}

/**
 * Restrict repositories to enabled ones that are assigned to the runner and permitted by its token.
 *
 * @param runner - Authenticated runner.
 * @returns A Prisma predicate for repositories.
 */
export function whereRunnerRepository(runner: RunnerAccess): Prisma.RepositoryWhereInput {
  return { enabled: true, id: { in: runner.repositoryIds }, runnerAssignment: { runnerId: runner.id } };
}
