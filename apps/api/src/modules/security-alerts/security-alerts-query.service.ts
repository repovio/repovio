import { accessibleBy } from '@casl/prisma';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { QueryService, type BaseDelegateTypeMap, type QueryOptionsMap } from '@querry-kit/nest/core';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { CaslAction } from '../../casl/casl-action.js';
import { readableWhere } from '../../casl/casl-prisma.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import type { AppAbility } from '../../casl/types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  nullableField,
  repositoryField,
  repositoryProviderTypeField,
  scalarField,
  type GroupFields,
} from '../../util/grouping/group-fields.js';
import { queryGroups, type GroupResult } from '../../util/grouping/group-query.js';
import type { AuthenticatedUser } from '../auth/types.js';
import type { SecurityAlertGroupQueryDto, SecurityAlertQueryDto } from './dto/security-alert-query.dto.js';

/** Defines the security alert type map contract shared by its consumers. */ export interface SecurityAlertTypeMap extends BaseDelegateTypeMap {
  select: Prisma.SecurityAlertSelect;
  include: Prisma.SecurityAlertInclude;
  whereInput: Prisma.SecurityAlertWhereInput;
  orderByWithRelationInput: Prisma.SecurityAlertOrderByWithRelationInput;
  whereUniqueInput: Prisma.SecurityAlertWhereUniqueInput;
  scalarFieldEnum: Prisma.SecurityAlertScalarFieldEnum;
  createInput: Prisma.SecurityAlertCreateInput;
  uncheckedCreateInput: Prisma.SecurityAlertUncheckedCreateInput;
  updateManyMutationInput: Prisma.SecurityAlertUpdateManyMutationInput;
  uncheckedUpdateManyInput: Prisma.SecurityAlertUncheckedUpdateManyInput;
  updateInput: Prisma.SecurityAlertUpdateInput;
  uncheckedUpdateInput: Prisma.SecurityAlertUncheckedUpdateInput;
  aggregateInputType: Prisma.SecurityAlertAggregateArgs;
}

const groupFields: GroupFields<'security-alerts'> = {
  ecosystem: nullableField,
  packageName: nullableField,
  providerType: repositoryProviderTypeField,
  repositoryId: repositoryField,
  ruleId: nullableField,
  secretType: nullableField,
  severity: scalarField,
  state: scalarField,
  tool: nullableField,
};

/** Query Kit security-alert service with manager-only repository restrictions. */
@Injectable()
export class SecurityAlertsQueryService extends QueryService<
  typeof PrismaService.prototype.securityAlert,
  SecurityAlertTypeMap,
  typeof PrismaService.prototype.securityAlert,
  QueryOptionsMap<SecurityAlertTypeMap>,
  AppAbility,
  CaslSubject.SecurityAlert
> {
  /**
   * Initialize the permission-aware security-alert query service.
   *
   * @param prisma - Database client used by Query Kit.
   * @param abilityFactory - Factory for repository-scoped CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: CaslAbilityFactory,
  ) {
    super(prisma.securityAlert, {
      preserveJsonWhereTypes: true,
      subject: CaslSubject.SecurityAlert,
      accessibleWhere: readableWhere,
    });
  }

  /**
   * Resolve a read ability from manager memberships or system administration.
   *
   * @param user - Authenticated caller.
   * @returns Ability restricted to managed repositories when required.
   * @throws ForbiddenException - When the caller is not a manager or system administrator.
   */
  async getReadAbility(user: AuthenticatedUser): Promise<AppAbility> {
    if (user.apiToken) return user.apiToken.ability;
    if (user.role === 'VIEWER') throw new ForbiddenException('Manager access is required.');
    const memberships = user.role === 'SYSTEM_ADMIN' ? [] : await resolveRepositoryAccess(this.prisma, user.id, true);
    return this.abilityFactory.createForUser(user, memberships);
  }

  /**
   * Return managed repository IDs, or undefined for unrestricted system administrators.
   *
   * @param user - Authenticated caller.
   * @returns Managed repository IDs, or undefined for a system administrator.
   * @throws ForbiddenException - When the caller is not a manager or system administrator.
   */
  async visibleRepositoryIds(user: AuthenticatedUser): Promise<string[] | undefined> {
    if (user.apiToken) return user.apiToken.managedRepositoryIds;
    if (user.role === 'SYSTEM_ADMIN') return undefined;
    if (user.role !== 'MANAGER') throw new ForbiddenException('Manager access is required.');
    const memberships = await resolveRepositoryAccess(this.prisma, user.id, true);
    return memberships.map(/** Projects each entry using `repositoryId`. */ ({ repositoryId }) => repositoryId);
  }

  /**
   * Convert validated search and Query Kit fields into stable query options.
   *
   * @param query - Validated security-alert list query.
   * @returns Query Kit options with stable ordering and optional search.
   */
  toQueryOptions(query: SecurityAlertQueryDto): QueryOptionsMap<SecurityAlertTypeMap>['query'] {
    return {
      ...query,
      orderBy: query.orderBy ?? [{ providerUpdatedAt: 'desc' }, { id: 'desc' }],
      where: this.toWhere(query),
    } as QueryOptionsMap<SecurityAlertTypeMap>['query'];
  }

  /**
   * Combine the filter of a list request with its search.
   *
   * @param query - Validated list or group request.
   * @returns The condition for the requested records.
   */
  private toWhere(query: Pick<SecurityAlertQueryDto, 'search' | 'where'>): Prisma.SecurityAlertWhereInput | undefined {
    const { search, where } = query;
    const searchWhere: Prisma.SecurityAlertWhereInput | undefined = search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { packageName: { contains: search, mode: 'insensitive' } },
            { ruleId: { contains: search, mode: 'insensitive' } },
            { secretType: { contains: search, mode: 'insensitive' } },
          ],
        }
      : undefined;
    return searchWhere ? { AND: [where ?? {}, searchWhere] } : (where as Prisma.SecurityAlertWhereInput | undefined);
  }

  /**
   * Count the readable alerts for every value of one field.
   *
   * @param query - Validated grouping field, filters, order, and range.
   * @param ability - CASL ability that restricts the counted records.
   * @returns One page of groups with the names of related records.
   */
  async queryGroups(query: SecurityAlertGroupQueryDto, ability: AppAbility): Promise<GroupResult> {
    return queryGroups(this.prisma, { ability, fields: groupFields, query, service: this, where: this.toWhere(query) });
  }

  /**
   * Return the Prisma restriction for alerts readable through the supplied ability.
   *
   * @param ability - Caller ability used to derive the database restriction.
   * @returns Prisma where input that enforces repository access.
   */
  visibleWhere(ability: AppAbility): Prisma.SecurityAlertWhereInput {
    return accessibleBy(ability, CaslAction.Read).ofType(
      CaslSubject.SecurityAlert as never,
    ) as Prisma.SecurityAlertWhereInput;
  }
}
