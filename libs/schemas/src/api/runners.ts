import { z } from 'zod';

import { providerTypes } from '../contracts.js';

import { codingAgents } from './repositories.js';

const nameSchema = z.string().trim().min(1).max(100);
const repositoryIdsSchema = z
  .array(z.uuid())
  .max(1_000)
  .refine(
    /** Checks that each repository occurs once. */ (ids) => new Set(ids).size === ids.length,
    'Expected unique repositories.',
  );
const timestampSchema = z.iso.datetime({ offset: true });

/** Registration of an external program. Repositories are usually assigned to it later. */
export const ApiCreateRunnerSchema = z.strictObject({
  name: nameSchema,
  repositoryIds: repositoryIdsSchema.default([]),
});

/** Changes to an active runner. Omitted fields stay unchanged; repositories are replaced as a whole. */
export const ApiUpdateRunnerSchema = z.strictObject({ name: nameSchema, repositoryIds: repositoryIdsSchema }).partial();

/** Runner that a repository gets instead of its current one. Null clears the assignment. */
export const ApiAssignRunnerSchema = z.strictObject({ runnerId: z.uuid().nullable() });

/** Runner with its assigned repositories. It holds no credential of its own. */
export const ApiRunnerSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  createdAt: timestampSchema,
  lastSeenAt: timestampSchema.nullable(),
  revokedAt: timestampSchema.nullable(),
  repositories: z.array(z.strictObject({ id: z.uuid(), name: z.string(), owner: z.string() })),
});

/** Repository that a runner may work on. The runner needs its own credentials for the provider. */
export const ApiRunnerRepositorySchema = z.strictObject({
  id: z.uuid(),
  providerType: z.enum(providerTypes),
  baseUrl: z.string().nullable(),
  owner: z.string(),
  name: z.string(),
  codingAgent: z.enum(codingAgents),
  codingProjectKey: z.string().nullable(),
});

/** Input for a new runner. */
export type CreateRunner = z.input<typeof ApiCreateRunnerSchema>;
/** Validated changes to a runner. */
export type UpdateRunner = z.output<typeof ApiUpdateRunnerSchema>;
/** Validated assignment of a runner to one repository. */
export type AssignRunner = z.output<typeof ApiAssignRunnerSchema>;
/** Runner with its assigned repositories. */
export type Runner = z.infer<typeof ApiRunnerSchema>;
