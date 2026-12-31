import {
  type AiRepairBlocker,
  ApiConfirmCommitSchema,
  ApiCreateUpdateRequestSchema,
  ApiUpdateRepositoryStatusSchema,
  ApiUpdateRequestDetailSchema,
  ApiUpdateRequestSchema,
  resourceQuerySchemas,
} from '@repovio/schemas';

import type { Prisma } from '../../generated/prisma/client.js';
import { createZodDto } from '../../util/schema-dto.js';
import { toWire } from '../../util/to-wire.js';

/** Relations required to describe a request in a list. */
export const updateRequestInclude = {
  items: { orderBy: [{ packageName: 'asc' }, { manifest: 'asc' }, { id: 'asc' }] },
  repository: { select: { name: true, owner: true } },
} satisfies Prisma.UpdateRequestInclude;

/** Relations required to describe a request with its history. */
export const updateRequestDetailInclude = {
  ...updateRequestInclude,
  decisions: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  jobs: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  repository: {
    select: {
      aiTimeLimitMinutes: true,
      codingAgent: true,
      codingProjectKey: true,
      name: true,
      owner: true,
      runnerAssignment: { select: { runner: { select: { lastSeenAt: true } } } },
    },
  },
} satisfies Prisma.UpdateRequestInclude;

/** Persisted request with the relations of `updateRequestInclude`. */
export type UpdateRequestModel = Prisma.UpdateRequestGetPayload<{ include: typeof updateRequestInclude }>;

/** Persisted request with the relations of `updateRequestDetailInclude`. */
export type UpdateRequestDetailModel = Prisma.UpdateRequestGetPayload<{ include: typeof updateRequestDetailInclude }>;

/** Validated query for update requests. */
export class UpdateRequestQueryDto extends createZodDto(resourceQuerySchemas.UpdateRequest) {}

/** Approval of one major update, or of a bundle of patch and minor updates of one repository. */
export class CreateUpdateRequestDto extends createZodDto(ApiCreateUpdateRequestSchema) {}

/** Confirmation of a merge or an AI repair for exactly the commit that the user has seen. */
export class ConfirmUpdateCommitDto extends createZodDto(ApiConfirmCommitSchema) {}

/** Whether the caller can approve package updates of one repository. */
export class UpdateRepositoryStatusDto extends createZodDto(ApiUpdateRepositoryStatusSchema) {}

/**
 * Select the public fields of a request.
 *
 * @param model - Persisted request with its items and repository.
 * @returns The public fields before their conversion to transport values.
 */
function publicFields(model: UpdateRequestModel) {
  return {
    cancelReason: model.cancelReason,
    createdAt: model.createdAt,
    failureUrl: model.failureUrl,
    finishedAt: model.finishedAt,
    headSha: model.headSha,
    id: model.id,
    items: model.items.map(
      /** Projects one version change. */ (item) => ({
        fromVersion: item.fromVersion,
        id: item.id,
        manager: item.manager,
        manifest: item.manifest,
        packageName: item.packageName,
        toVersion: item.toVersion,
        updateType: item.updateType,
      }),
    ),
    pullRequestNumber: model.pullRequestNumber,
    repositoryId: model.repositoryId,
    repositoryName: model.repository.name,
    repositoryOwner: model.repository.owner,
    state: model.state,
    stateChangedAt: model.stateChangedAt,
    updateType: model.updateType,
  };
}

/** Approved update or bundle with its progress. */
export class UpdateRequestDto extends createZodDto(ApiUpdateRequestSchema) {
  /**
   * Map a persisted request to its public representation.
   *
   * @param model - Persisted request with its items and repository.
   * @returns The public update-request representation.
   */
  static fromModel(model: UpdateRequestModel): UpdateRequestDto {
    return UpdateRequestDto.schema.parse(toWire(publicFields(model)));
  }
}

/** Update request with its complete history. */
export class UpdateRequestDetailDto extends createZodDto(ApiUpdateRequestDetailSchema) {
  /**
   * Map a persisted request with its history to its public representation.
   *
   * @param model - Persisted request with items, decisions, and jobs.
   * @param context - Link to the synchronized pull request and the management right of the caller.
   * @returns The public representation with its history.
   */
  static fromModel(
    model: UpdateRequestDetailModel,
    context: { aiRepairBlocker: AiRepairBlocker | null; canManage: boolean; pullRequestUrl: string | null },
  ): UpdateRequestDetailDto {
    return UpdateRequestDetailDto.schema.parse(
      toWire({
        ...publicFields(model),
        ...context,
        aiTimeLimitMinutes: model.repository.aiTimeLimitMinutes,
        decisions: model.decisions.map(
          /** Projects one decision without the user record. */ (decision) => ({
            createdAt: decision.createdAt,
            headSha: decision.headSha,
            id: decision.id,
            kind: decision.kind,
            username: decision.username,
          }),
        ),
        jobs: model.jobs.map(
          /** Projects one step without its lease. */ (job) => ({
            attempt: job.attempt,
            createdAt: job.createdAt,
            errorCode: job.errorCode,
            finishedAt: job.finishedAt,
            id: job.id,
            kind: job.kind,
            repairRule: job.repairRule || null,
            startedAt: job.startedAt,
            status: job.status,
          }),
        ),
        runnerLastSeenAt: model.repository.runnerAssignment?.runner.lastSeenAt ?? null,
      }),
    );
  }
}
