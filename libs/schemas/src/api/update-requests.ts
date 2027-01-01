import { z } from 'zod';

import { commitShaSchema, packageUpdateTypes, updateRequestStates } from './package-updates.js';

const timestampSchema = z.iso.datetime({ offset: true });

/** Steps that a runner performs for an approved update. */
export const updateJobKinds = ['APPLY', 'REPAIR', 'AI_REPAIR', 'MERGE'] as const;
/** Fixed reasons for a failed step. Runners cannot send free text. */
export const updateJobErrorCodes = [
  'VERSION_MISMATCH',
  'HEAD_CHANGED',
  'CHECKS_NOT_PASSED',
  'RULE_FAILED',
  'TIME_LIMIT',
  'NOT_ALLOWED',
  'INTERNAL',
] as const;
/** Reasons why updates of a repository cannot be approved. */
export const updateBlockers = ['PROVIDER_NOT_SUPPORTED', 'NOT_ENABLED', 'NO_RUNNER', 'NO_CHECKS'] as const;
/** Reasons why no AI attempt can be allowed for a request that needs help. */
export const aiRepairBlockers = [
  'ALREADY_ATTEMPTED',
  'NO_PULL_REQUEST',
  'AGENT_NOT_SUPPORTED',
  'NO_CODING_PROJECT',
] as const;
/** Largest number of package updates in one approval. */
export const maximumUpdateBundle = 200;

/** Approval of one major update, or of a bundle of patch and minor updates of one repository. */
export const ApiCreateUpdateRequestSchema = z.strictObject({
  packageUpdateIds: z
    .array(z.uuid())
    .min(1)
    .max(maximumUpdateBundle)
    .refine(/** Checks that each update occurs once. */ (ids) => new Set(ids).size === ids.length),
});

/** Confirmation for exactly the commit that the user has seen. */
export const ApiConfirmCommitSchema = z.strictObject({ headSha: commitShaSchema });

/** Approved update or bundle with its progress. */
export const ApiUpdateRequestSchema = z.strictObject({
  id: z.uuid(),
  repositoryId: z.uuid(),
  repositoryOwner: z.string(),
  repositoryName: z.string(),
  state: z.enum(updateRequestStates),
  stateChangedAt: timestampSchema,
  /** Largest update type of the bundle. */
  updateType: z.enum(packageUpdateTypes),
  cancelReason: z.enum(['USER', 'ACCESS_LOST', 'PULL_REQUEST_CLOSED', 'VERSION_MISMATCH']).nullable(),
  pullRequestNumber: z.string().nullable(),
  headSha: z.string().nullable(),
  failureUrl: z.string().nullable(),
  createdAt: timestampSchema,
  finishedAt: timestampSchema.nullable(),
  items: z.array(
    z.strictObject({
      id: z.uuid(),
      manager: z.string(),
      manifest: z.string(),
      packageName: z.string(),
      fromVersion: z.string(),
      toVersion: z.string(),
      updateType: z.enum(packageUpdateTypes),
    }),
  ),
});

/** Update request with its complete history. */
export const ApiUpdateRequestDetailSchema = ApiUpdateRequestSchema.extend({
  /** Whether the caller may cancel the request, confirm its merge, and allow an AI repair. */
  canManage: z.boolean(),
  /** Null when an AI repair can be allowed. */
  aiRepairBlocker: z.enum(aiRepairBlockers).nullable(),
  aiTimeLimitMinutes: z.number().int(),
  pullRequestUrl: z.string().nullable(),
  runnerLastSeenAt: timestampSchema.nullable(),
  decisions: z.array(
    z.strictObject({
      id: z.uuid(),
      kind: z.enum(['APPLY', 'MERGE', 'AI_REPAIR', 'CANCEL']),
      username: z.string(),
      headSha: z.string().nullable(),
      createdAt: timestampSchema,
    }),
  ),
  jobs: z.array(
    z.strictObject({
      id: z.uuid(),
      kind: z.enum(updateJobKinds),
      repairRule: z.string().nullable(),
      status: z.enum(['AVAILABLE', 'LEASED', 'SUCCEEDED', 'NO_CHANGE', 'FAILED', 'CANCELLED']),
      errorCode: z.enum(updateJobErrorCodes).nullable(),
      attempt: z.number().int(),
      createdAt: timestampSchema,
      startedAt: timestampSchema.nullable(),
      finishedAt: timestampSchema.nullable(),
    }),
  ),
});

/** Whether the caller can approve package updates of one repository. */
export const ApiUpdateRepositoryStatusSchema = z.strictObject({
  repositoryId: z.uuid(),
  repositoryOwner: z.string(),
  repositoryName: z.string(),
  /** Null when updates can be approved. */
  blocker: z.enum(updateBlockers).nullable(),
  canManage: z.boolean(),
  runnerLastSeenAt: timestampSchema.nullable(),
});

/** Jobs that a runner can perform. AI repairs are leased only when they are requested. */
export const ApiClaimRunnerJobSchema = z.strictObject({
  kinds: z
    .array(z.enum(updateJobKinds))
    .min(1)
    .refine(/** Checks that each kind occurs once. */ (kinds) => new Set(kinds).size === kinds.length)
    .default(['APPLY', 'REPAIR', 'MERGE']),
});

/** Leased job. It contains only data, never commands, URLs, or credentials. */
export const ApiRunnerJobSchema = z.strictObject({
  id: z.uuid(),
  leaseId: z.uuid(),
  leaseExpiresAt: timestampSchema,
  kind: z.enum(updateJobKinds),
  repositoryId: z.uuid(),
  branchName: z.string(),
  items: z.array(
    z.strictObject({
      manager: z.string(),
      manifest: z.string(),
      packageName: z.string(),
      fromVersion: z.string(),
      toVersion: z.string(),
    }),
  ),
  pullRequestNumber: z.number().int().nullable(),
  expectedHeadSha: z.string().nullable(),
  repairRule: z.string().nullable(),
  /** Name of the coding project for an AI repair. */
  codingProjectKey: z.string().nullable(),
  timeLimitSeconds: z.number().int().nullable(),
});

/** Extension of a lease. */
export const ApiRunnerLeaseSchema = z.strictObject({ leaseId: z.uuid() });

/** Outcome of a job. Free-form logs are refused, so that credentials cannot reach Repovio. */
export const ApiRunnerJobResultSchema = z.strictObject({
  leaseId: z.uuid(),
  outcome: z.enum(['SUCCEEDED', 'NO_CHANGE', 'FAILED']),
  pullRequestNumber: z.number().int().min(1).max(2_147_483_647).nullish(),
  headSha: commitShaSchema.nullish(),
  errorCode: z.enum(updateJobErrorCodes).nullish(),
});

/** Reason why no AI attempt can be allowed. */
export type AiRepairBlocker = (typeof aiRepairBlockers)[number];
/** Outcome of a job reported by a runner. */
export type RunnerJobResult = z.output<typeof ApiRunnerJobResultSchema>;
/** Reason why updates of a repository cannot be approved. */
export type UpdateBlocker = (typeof updateBlockers)[number];
/** Step that a runner performs. */
export type UpdateJobKind = (typeof updateJobKinds)[number];
/** Whether the caller can approve package updates of one repository. */
export type UpdateRepositoryStatus = z.infer<typeof ApiUpdateRepositoryStatusSchema>;
/** Approved update or bundle with its progress. */
export type UpdateRequest = z.infer<typeof ApiUpdateRequestSchema>;
/** Update request with its complete history. */
export type UpdateRequestDetail = z.infer<typeof ApiUpdateRequestDetailSchema>;
/** One approved version change. */
export type UpdateRequestItem = UpdateRequest['items'][number];
/** One runner job of an approved update. */
export type UpdateJob = UpdateRequestDetail['jobs'][number];
