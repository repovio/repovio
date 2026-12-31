import {
  ApiApiTokenSchema,
  ApiCreateApiTokenSchema,
  ApiCreatedApiTokenSchema,
  apiTokenPermissions,
} from '@repovio/schemas';

import type { Prisma } from '../../generated/prisma/client.js';
import { createZodDto } from '../../util/schema-dto.js';
import { toWire } from '../../util/to-wire.js';

/** Safe projection that never loads the token hash. */
export const apiTokenSelect = {
  id: true,
  userId: true,
  name: true,
  tokenPrefix: true,
  permissions: true,
  allRepositories: true,
  runnerId: true,
  createdAt: true,
  expiresAt: true,
  revokedAt: true,
  lastUsedAt: true,
  repositories: { select: { repositoryId: true } },
  runner: { select: { name: true } },
  user: { select: { username: true } },
} satisfies Prisma.ApiTokenSelect;

/** Token metadata loaded with the safe projection. */
export type ApiTokenModel = Prisma.ApiTokenGetPayload<{ select: typeof apiTokenSelect }>;

/** Validated request for an API token owned by the caller. */
export class CreateApiTokenDto extends createZodDto(ApiCreateApiTokenSchema) {}

/** Safe API token metadata that never contains the hash or the secret. */
export class ApiTokenDto extends createZodDto(ApiApiTokenSchema) {
  /**
   * Map stored metadata without returning permissions that this version does not know.
   *
   * @param model - Record loaded with the safe projection.
   * @param now - Reference time for the state of the token.
   * @returns The public token metadata.
   */
  static fromModel(model: ApiTokenModel, now = new Date()): ApiTokenDto {
    const { permissions, repositories, runner, user, ...fields } = model;
    return ApiTokenDto.schema.parse(
      toWire({
        ...fields,
        permissions: apiTokenPermissions.filter(
          /** Keeps permissions that were granted. */ (permission) => permissions.includes(permission),
        ),
        repositoryIds: repositories.map(/** Projects the repository identifier. */ ({ repositoryId }) => repositoryId),
        runnerName: runner?.name ?? null,
        status: model.revokedAt ? 'REVOKED' : model.expiresAt && model.expiresAt <= now ? 'EXPIRED' : 'ACTIVE',
        username: user.username,
      }),
    );
  }
}

/** Creation response, the only one that contains the bearer secret. */
export class CreatedApiTokenDto extends createZodDto(ApiCreatedApiTokenSchema) {}
