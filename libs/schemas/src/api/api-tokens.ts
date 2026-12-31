import { z } from 'zod';

/** Permissions that an API token can hold. Each one opens only the routes that declare it. */
export const apiTokenPermissions = [
  'repositories:read',
  'workflow-runs:read',
  'work-items:read',
  'security-alerts:read',
  'packages:read',
  'runner:packages',
  'runner:labels',
  'runner:merge',
  'runner:agent',
] as const;

/** One explicitly granted API permission. */
export type ApiTokenPermission = (typeof apiTokenPermissions)[number];

/** Permissions that work only in a token of a runner. */
export type RunnerPermission = Extract<ApiTokenPermission, `runner:${string}`>;

/**
 * Distinguish permissions that need a runner from read permissions.
 *
 * @param permission - Permission of a token.
 * @returns True for permissions of the runner interface.
 */
export function isRunnerPermission(permission: ApiTokenPermission): permission is RunnerPermission {
  return permission.startsWith('runner:');
}

const timestampSchema = z.iso.datetime({ offset: true });

/**
 * Check a list for repeated values.
 *
 * @param values - Values to compare.
 * @returns True when every value occurs once.
 */
const isUnique = (values: readonly string[]): boolean => new Set(values).size === values.length;

/** Requested grants for a new API token owned by the caller. */
export const ApiCreateApiTokenSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(100),
    permissions: z.array(z.enum(apiTokenPermissions)).min(1).refine(isUnique, 'Expected unique permissions.'),
    allRepositories: z.boolean(),
    repositoryIds: z.array(z.uuid()).max(1_000).refine(isUnique, 'Expected unique repositories.'),
    expiresAt: timestampSchema.nullish(),
    runnerId: z.uuid().nullish(),
  })
  .refine(
    /** An empty selection must never be mistaken for all repositories. */ ({ allRepositories, repositoryIds }) =>
      allRepositories === (repositoryIds.length === 0),
    { message: 'Select repositories or allow all of them.', path: ['repositoryIds'] },
  )
  .refine(
    /** Runner permissions and a runner belong together. */ ({ permissions, runnerId }) =>
      permissions.some(isRunnerPermission) === Boolean(runnerId),
    { message: 'Runner permissions require a runner.', path: ['runnerId'] },
  );

/** Safe API token metadata without the secret or its hash. */
export const ApiApiTokenSchema = z.strictObject({
  id: z.uuid(),
  userId: z.uuid(),
  username: z.string(),
  name: z.string(),
  tokenPrefix: z.string(),
  permissions: z.array(z.enum(apiTokenPermissions)),
  allRepositories: z.boolean(),
  repositoryIds: z.array(z.uuid()),
  runnerId: z.uuid().nullable(),
  runnerName: z.string().nullable(),
  status: z.enum(['ACTIVE', 'EXPIRED', 'REVOKED']),
  createdAt: timestampSchema,
  expiresAt: timestampSchema.nullable(),
  lastUsedAt: timestampSchema.nullable(),
  revokedAt: timestampSchema.nullable(),
});

/** Creation response, the only one that contains the bearer secret. */
export const ApiCreatedApiTokenSchema = ApiApiTokenSchema.extend({ token: z.string() });

/** Validated input for a new API token. */
export type CreateApiToken = z.output<typeof ApiCreateApiTokenSchema>;
/** Safe API token metadata. */
export type ApiToken = z.infer<typeof ApiApiTokenSchema>;
/** Safe API token metadata with the secret that is shown once. */
export type CreatedApiToken = z.infer<typeof ApiCreatedApiTokenSchema>;
