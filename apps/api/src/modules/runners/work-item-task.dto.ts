import { ApiClaimWorkItemTaskSchema, ApiWorkItemTaskResultSchema, ApiWorkItemTaskSchema } from '@repovio/schemas';

import type { Prisma } from '../../generated/prisma/client.js';
import { createZodDto } from '../../util/schema-dto.js';
import { toWire } from '../../util/to-wire.js';
import type { LabelTaskPayload } from '../work-item-workflow/label-mirror.service.js';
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

/** Leased task. It contains only data, never commands, URLs, or credentials. */
export class WorkItemTaskDto extends createZodDto(ApiWorkItemTaskSchema) {
  /**
   * Map a leased task to the data that the runner needs.
   *
   * @param model - Persisted task with its item.
   * @param lease - Lease created for the runner.
   * @returns The task without internal state.
   */
  static fromModel(
    model: Prisma.WorkItemTaskGetPayload<{ include: typeof workItemTaskInclude }>,
    lease: RunnerLease,
  ): WorkItemTaskDto {
    const { appliedLabel, issue, kind, pullRequest, repositoryId } = model.workItem;
    const { addLabel } = model.payload as unknown as LabelTaskPayload;
    return WorkItemTaskDto.schema.parse(
      toWire({
        addLabel,
        id: model.id,
        itemKind: kind,
        kind: model.kind,
        leaseExpiresAt: lease.expiresAt,
        leaseId: lease.id,
        number: Number((issue ?? pullRequest)?.number),
        removeLabel: appliedLabel === addLabel ? null : appliedLabel,
        repositoryId,
      }),
    );
  }
}
