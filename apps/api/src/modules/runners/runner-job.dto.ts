import {
  ApiClaimRunnerJobSchema,
  ApiRunnerJobResultSchema,
  ApiRunnerJobSchema,
  ApiRunnerLeaseSchema,
} from '@repovio/schemas';

import { type Prisma, UpdateJobKind } from '../../generated/prisma/client.js';
import { createZodDto } from '../../util/schema-dto.js';
import { toWire } from '../../util/to-wire.js';
import type { RunnerLease } from './runner-lease.js';

/** Relations required to describe a leased job. */
export const runnerJobInclude = {
  updateRequest: {
    include: {
      items: { orderBy: [{ packageName: 'asc' }, { manifest: 'asc' }, { id: 'asc' }] },
      repository: { select: { aiTimeLimitMinutes: true, codingAgent: true, codingProjectKey: true } },
    },
  },
} satisfies Prisma.UpdateJobInclude;

/**
 * Name the branch that belongs to exactly one update request.
 *
 * @param requestId - Local identifier of the update request.
 * @returns The branch that the runner creates and that proves the origin of a pull request.
 */
export function updateBranchName(requestId: string): string {
  return `repovio/${requestId}`;
}

/** Selection of the jobs that a runner can perform. */
export class RunnerJobClaimDto extends createZodDto(ApiClaimRunnerJobSchema) {}

/** Extension of a lease. */
export class RunnerJobHeartbeatDto extends createZodDto(ApiRunnerLeaseSchema) {}

/** Outcome of a job without free-form logs. */
export class RunnerJobResultDto extends createZodDto(ApiRunnerJobResultSchema) {}

/** Leased job. It contains only data, never commands, URLs, or credentials. */
export class RunnerJobDto extends createZodDto(ApiRunnerJobSchema) {
  /**
   * Map a leased job to the data that the runner needs.
   *
   * @param model - Persisted job with its request and items.
   * @param lease - Lease created for the runner.
   * @returns The job without internal state.
   */
  static fromModel(
    model: Prisma.UpdateJobGetPayload<{ include: typeof runnerJobInclude }>,
    lease: RunnerLease,
  ): RunnerJobDto {
    const { items, pullRequestNumber, repository, repositoryId } = model.updateRequest;
    const aiRepair = model.kind === UpdateJobKind.AI_REPAIR;
    return RunnerJobDto.schema.parse(
      toWire({
        branchName: updateBranchName(model.updateRequestId),
        // Without a project, the runner refuses the job instead of using a wrong tool.
        codingProjectKey: aiRepair && repository.codingAgent === 'OPENCODE' ? repository.codingProjectKey : null,
        expectedHeadSha: model.headSha || null,
        id: model.id,
        items: items.map(
          /** Projects one exact version change. */ (item) => ({
            fromVersion: item.fromVersion,
            manager: item.manager,
            manifest: item.manifest,
            packageName: item.packageName,
            toVersion: item.toVersion,
          }),
        ),
        kind: model.kind,
        leaseExpiresAt: lease.expiresAt,
        leaseId: lease.id,
        pullRequestNumber: pullRequestNumber === null ? null : Number(pullRequestNumber),
        repairRule: model.repairRule || null,
        repositoryId,
        timeLimitSeconds: aiRepair ? repository.aiTimeLimitMinutes * 60 : null,
      }),
    );
  }
}
