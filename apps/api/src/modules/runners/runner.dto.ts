import {
  ApiAssignRunnerSchema,
  ApiCreateRunnerSchema,
  ApiRunnerRepositorySchema,
  ApiRunnerSchema,
  ApiUpdateRunnerSchema,
} from '@repovio/schemas';

import type { Prisma } from '../../generated/prisma/client.js';
import { createZodDto } from '../../util/schema-dto.js';
import { toWire } from '../../util/to-wire.js';

/** Safe projection without the unused credential columns. */
export const runnerSelect = {
  createdAt: true,
  id: true,
  lastSeenAt: true,
  name: true,
  repositories: {
    orderBy: [{ repository: { owner: 'asc' } }, { repository: { name: 'asc' } }],
    select: { repository: { select: { id: true, name: true, owner: true } } },
  },
  revokedAt: true,
} satisfies Prisma.RunnerSelect;

/** Validated registration of a runner. */
export class CreateRunnerDto extends createZodDto(ApiCreateRunnerSchema) {}

/** Validated changes to a runner. */
export class UpdateRunnerDto extends createZodDto(ApiUpdateRunnerSchema) {}

/** Validated assignment of a runner to one repository. */
export class AssignRunnerDto extends createZodDto(ApiAssignRunnerSchema) {}

/** Repository that a runner may work on. */
export class RunnerRepositoryDto extends createZodDto(ApiRunnerRepositorySchema) {}

/** Runner with its assigned repositories. */
export class RunnerDto extends createZodDto(ApiRunnerSchema) {
  /**
   * Map a runner without exposing assignment internals.
   *
   * @param model - Record loaded with the safe projection.
   * @returns The public runner metadata.
   */
  static fromModel(model: Prisma.RunnerGetPayload<{ select: typeof runnerSelect }>): RunnerDto {
    return RunnerDto.schema.parse(
      toWire({
        ...model,
        repositories: model.repositories.map(/** Projects the repository. */ ({ repository }) => repository),
      }),
    );
  }
}
