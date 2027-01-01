import { subject } from '@casl/ability';
import {
  ApiPackageInventorySchema,
  ApiPackageUpdateOverviewSchema,
  ApiPackageUpdateSchema,
  groupQuerySchemas,
  resourceQuerySchemas,
} from '@repovio/schemas';

import { CaslAction } from '../../casl/casl-action.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import type { AppAbility } from '../../casl/types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { createZodDto } from '../../util/schema-dto.js';
import { toWire } from '../../util/to-wire.js';

const outdatedAfterMs = 48 * 60 * 60_000;

/** Relations shown together with an available update. */
export const packageUpdateInclude = {
  activeRequestItem: { select: { updateRequest: { select: { state: true } }, updateRequestId: true } },
  repository: { select: { name: true, owner: true } },
} satisfies Prisma.PackageUpdateInclude;

/** Package update with the relations of `packageUpdateInclude`. */
export type PackageUpdateResourceModel = Prisma.PackageUpdateGetPayload<{ include: typeof packageUpdateInclude }>;

/**
 * Decide whether an inventory is too old to describe the current state.
 *
 * @param capturedAt - Time at which the runner captured the inventory.
 * @param now - Reference time for deterministic time-dependent calculations.
 * @returns Whether the inventory is older than 48 hours.
 */
export function isInventoryOutdated(capturedAt: Date, now = new Date()): boolean {
  return now.getTime() - capturedAt.getTime() > outdatedAfterMs;
}

/** Validated query for available package updates. */
export class PackageUpdateQueryDto extends createZodDto(resourceQuerySchemas.PackageUpdate) {}

/** Complete package inventory of one repository; it replaces the previous one. */
export class PackageInventoryDto extends createZodDto(ApiPackageInventorySchema) {}

/** Permission-scoped counters, filter values, and inventory ages. */
export class PackageUpdateOverviewDto extends createZodDto(ApiPackageUpdateOverviewSchema) {}

/** Available version of one package in one repository. */
export class PackageUpdateDto extends createZodDto(ApiPackageUpdateSchema) {
  /**
   * Map a persisted update and hide its security marker from users without alert access.
   *
   * @param model - Persisted update with its repository.
   * @param ability - Caller ability that decides about the security marker.
   * @returns The public package-update representation.
   */
  static fromModel(model: PackageUpdateResourceModel, ability: AppAbility): PackageUpdateDto {
    const canReadAlerts = ability.can(
      CaslAction.Read,
      subject(CaslSubject.SecurityAlert, { repositoryId: model.repositoryId }),
    );
    return PackageUpdateDto.schema.parse(
      toWire({
        activeRequestId: model.activeRequestItem?.updateRequestId ?? null,
        activeRequestState: model.activeRequestItem?.updateRequest.state ?? null,
        createdAt: model.createdAt,
        currentVersion: model.currentVersion,
        fixesSecurityAlert: canReadAlerts ? model.fixesSecurityAlert : null,
        id: model.id,
        manager: model.manager,
        manifest: model.manifest,
        newVersion: model.newVersion,
        packageName: model.packageName,
        repositoryId: model.repositoryId,
        repositoryName: model.repository.name,
        repositoryOwner: model.repository.owner,
        updateType: model.updateType,
      }),
    );
  }
}

/** Request for the groups of the package-update list. */
export class PackageUpdateGroupQueryDto extends createZodDto(groupQuerySchemas['package-updates']) {}
