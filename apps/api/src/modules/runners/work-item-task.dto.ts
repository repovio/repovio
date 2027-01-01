import { ApiClaimWorkItemTaskSchema, ApiWorkItemTaskResultSchema, ApiWorkItemTaskSchema } from '@repovio/schemas';

import { type Prisma, WorkItemTaskKind } from '../../generated/prisma/client.js';
import { createZodDto } from '../../util/schema-dto.js';
import { toWire } from '../../util/to-wire.js';
import type { AgentTaskPayload } from '../work-item-workflow/agent-task.service.js';
import type { LabelTaskPayload } from '../work-item-workflow/label-mirror.service.js';
import type { MergeTaskPayload } from '../work-item-workflow/work-item-merge.service.js';
import type { RunnerLease } from './runner-lease.js';

/** Relations required to describe a leased task. */
export const workItemTaskInclude = {
  workItem: {
    select: {
      appliedLabel: true,
      issue: { select: { number: true } },
      kind: true,
      pullRequest: { select: { number: true } },
      repositoryId: true,
    },
  },
} satisfies Prisma.WorkItemTaskInclude;

/** Selection of the tasks that a runner can perform. */
export class WorkItemTaskClaimDto extends createZodDto(ApiClaimWorkItemTaskSchema) {}

/** Outcome of a task without free-form logs. */
export class WorkItemTaskResultDto extends createZodDto(ApiWorkItemTaskResultSchema) {}

/** Persisted task with its item. */
type WorkItemTaskModel = Prisma.WorkItemTaskGetPayload<{ include: typeof workItemTaskInclude }>;

/**
 * Select the data that only one kind of task needs.
 *
 * @param model - Persisted task with its item.
 * @returns The public fields of the payload.
 */
function payloadFields(model: WorkItemTaskModel): object {
  const payload = model.payload as unknown;
  if (model.kind === WorkItemTaskKind.LABEL) {
    const { addLabel } = payload as LabelTaskPayload;
    const { appliedLabel } = model.workItem;
    return { addLabel, removeLabel: appliedLabel === addLabel ? null : appliedLabel };
  }
  if (model.kind === WorkItemTaskKind.MERGE) {
    const { expectedHeadSha, expectedTargetBranch } = payload as MergeTaskPayload;
    return { expectedHeadSha, expectedTargetBranch };
  }
  return { ...(payload as AgentTaskPayload), workItemId: model.workItemId };
}

/** Leased task. It contains only data, never commands, URLs, or credentials. */
export class WorkItemTaskDto extends createZodDto(ApiWorkItemTaskSchema) {
  /**
   * Map a leased task to the data that the runner needs.
   *
   * @param model - Persisted task with its item.
   * @param lease - Lease created for the runner.
   * @returns The task without internal state.
   */
  static fromModel(model: WorkItemTaskModel, lease: RunnerLease): WorkItemTaskDto {
    const { issue, kind, pullRequest, repositoryId } = model.workItem;
    return WorkItemTaskDto.schema.parse(
      toWire({
        ...payloadFields(model),
        id: model.id,
        itemKind: kind,
        kind: model.kind,
        leaseExpiresAt: lease.expiresAt,
        leaseId: lease.id,
        number: Number((issue ?? pullRequest)?.number),
        repositoryId,
      }),
    );
  }
}
