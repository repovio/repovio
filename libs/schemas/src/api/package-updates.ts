import { z } from 'zod';

const timestampSchema = z.iso.datetime({ offset: true });
const nameSchema = z.string().max(255).regex(/\S/);
const versionSchema = z.string().max(128).regex(/\S/);

/** Full hash of a Git commit, as SHA-1 or SHA-256. */
export const commitShaSchema = z.string().regex(/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/);

/** Sizes of a version change, largest first. */
export const packageUpdateTypes = ['MAJOR', 'MINOR', 'PATCH'] as const;

/** Largest number of versions that a runner may report for one repository. */
export const maximumInventoryUpdates = 3_000;

/** One available package version reported by a runner. */
export const ApiInventoryUpdateSchema = z.strictObject({
  manager: z.string().max(64).regex(/\S/),
  manifest: z.string().max(512).regex(/\S/),
  packageName: nameSchema,
  currentVersion: versionSchema,
  newVersion: versionSchema,
  updateType: z.enum(['major', 'minor', 'patch']),
  engineBranch: nameSchema,
});

/** Complete package inventory of one repository; it replaces the previous one. */
export const ApiPackageInventorySchema = z.strictObject({
  capturedAt: timestampSchema,
  commitSha: commitShaSchema,
  /** Names of the configured repair rules in execution order. */
  repairRules: z
    .array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/))
    .max(20)
    .refine(/** Checks that each rule occurs once. */ (rules) => new Set(rules).size === rules.length),
  updates: z.array(ApiInventoryUpdateSchema).max(maximumInventoryUpdates),
});

/** States of an approved update. */
export const updateRequestStates = [
  'QUEUED',
  'CHECKING',
  'REPAIRING',
  'NEEDS_HELP',
  'AI_REPAIRING',
  'AWAITING_MERGE',
  'MERGING',
  'COMPLETED',
  'CANCELLED',
] as const;

/** Available version of one package in one repository. */
export const ApiPackageUpdateSchema = z.strictObject({
  id: z.uuid(),
  repositoryId: z.uuid(),
  repositoryOwner: z.string(),
  repositoryName: z.string(),
  manager: z.string(),
  manifest: z.string(),
  packageName: z.string(),
  currentVersion: z.string(),
  newVersion: z.string(),
  updateType: z.enum(packageUpdateTypes),
  /** Whether the update fixes an open vulnerability; null without access to security alerts. */
  fixesSecurityAlert: z.boolean().nullable(),
  activeRequestId: z.uuid().nullable(),
  activeRequestState: z.enum(updateRequestStates).nullable(),
  createdAt: timestampSchema,
});

/** Permission-scoped counters, filter values, and inventory ages. */
export const ApiPackageUpdateOverviewSchema = z.strictObject({
  available: z.number().int().nonnegative(),
  major: z.number().int().nonnegative(),
  /** Null without access to any security alerts. */
  security: z.number().int().nonnegative().nullable(),
  managers: z.array(z.string()),
  inventories: z.array(
    z.strictObject({
      repositoryId: z.uuid(),
      repositoryOwner: z.string(),
      repositoryName: z.string(),
      capturedAt: timestampSchema,
      /** Whether the inventory is older than 48 hours. */
      outdated: z.boolean(),
    }),
  ),
});

/** Validated inventory of a runner. */
export type PackageInventory = z.output<typeof ApiPackageInventorySchema>;
/** Available version of one package in one repository. */
export type PackageUpdate = z.infer<typeof ApiPackageUpdateSchema>;
/** Permission-scoped summary of available updates. */
export type PackageUpdateOverview = z.infer<typeof ApiPackageUpdateOverviewSchema>;
/** Size of a version change. */
export type PackageUpdateType = (typeof packageUpdateTypes)[number];
/** State of an approved update. */
export type UpdateRequestState = (typeof updateRequestStates)[number];
/** State of the package data of one repository. */
export type PackageInventoryStatus = PackageUpdateOverview['inventories'][number];
