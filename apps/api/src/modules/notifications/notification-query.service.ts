import { Injectable } from '@nestjs/common';
import { QueryService, type BaseDelegateTypeMap, type QueryOptionsMap } from '@querry-kit/nest/core';
import { resolveRepositoryAccess } from '../../casl/repository-access.js';

import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { readableWhere } from '../../casl/casl-prisma.js';
import { CaslSubject } from '../../casl/casl-subject.js';
import type { AppAbility } from '../../casl/types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { nullableField, repositoryField, scalarField, type GroupFields } from '../../util/grouping/group-fields.js';
import { queryGroups, type GroupResult } from '../../util/grouping/group-query.js';
import type { AuthenticatedUser } from '../auth/types.js';
import type {
  NotificationChannelGroupQueryDto,
  NotificationChannelQueryDto,
  NotificationDeliveryGroupQueryDto,
  NotificationDeliveryQueryDto,
} from './dto/notification-query.dto.js';

interface NotificationTypeMapBase extends BaseDelegateTypeMap {
  createInput: never;
  uncheckedCreateInput: never;
  updateManyMutationInput: never;
  uncheckedUpdateManyInput: never;
  updateInput: never;
  uncheckedUpdateInput: never;
}

/** Defines the notification channel type map contract shared by its consumers. */ export interface NotificationChannelTypeMap extends NotificationTypeMapBase {
  select: Prisma.NotificationChannelSelect;
  include: Prisma.NotificationChannelInclude;
  whereInput: Prisma.NotificationChannelWhereInput;
  orderByWithRelationInput: Prisma.NotificationChannelOrderByWithRelationInput;
  whereUniqueInput: Prisma.NotificationChannelWhereUniqueInput;
  scalarFieldEnum: Prisma.NotificationChannelScalarFieldEnum;
  aggregateInputType: Prisma.NotificationChannelAggregateArgs;
}

/** Defines the notification delivery type map contract shared by its consumers. */ export interface NotificationDeliveryTypeMap extends NotificationTypeMapBase {
  select: Prisma.NotificationDeliverySelect;
  include: Prisma.NotificationDeliveryInclude;
  whereInput: Prisma.NotificationDeliveryWhereInput;
  orderByWithRelationInput: Prisma.NotificationDeliveryOrderByWithRelationInput;
  whereUniqueInput: Prisma.NotificationDeliveryWhereUniqueInput;
  scalarFieldEnum: Prisma.NotificationDeliveryScalarFieldEnum;
  aggregateInputType: Prisma.NotificationDeliveryAggregateArgs;
}

/**
 * Build notification resource permissions from the authenticated user role.
 *
 * @param prisma - Database client used for persisted application state.
 * @param abilityFactory - Factory for role- and membership-aware CASL abilities.
 * @param user - Authenticated user whose identity and permissions apply to the operation.
 * @returns Notification permissions for the current user role.
 */
async function buildAbility(
  prisma: PrismaService,
  abilityFactory: CaslAbilityFactory,
  user: AuthenticatedUser,
): Promise<AppAbility> {
  const memberships = await resolveRepositoryAccess(prisma, user.id);
  return abilityFactory.createForUser(user, memberships);
}

const channelGroupFields: GroupFields<'notification-channels/query'> = {
  deliveryMode: scalarField,
  enabled: scalarField,
  type: scalarField,
};

/** Query Kit adapter for global notification channels. */
@Injectable()
export class NotificationChannelsQueryService extends QueryService<
  typeof PrismaService.prototype.notificationChannel,
  NotificationChannelTypeMap,
  typeof PrismaService.prototype.notificationChannel,
  QueryOptionsMap<NotificationChannelTypeMap>,
  AppAbility,
  CaslSubject.NotificationChannel
> {
  /**
   * Initialize NotificationChannelsQueryService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param abilityFactory - Factory for role- and membership-aware CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: CaslAbilityFactory,
  ) {
    super(prisma.notificationChannel, {
      preserveJsonWhereTypes: true,
      subject: CaslSubject.NotificationChannel,
      accessibleWhere: readableWhere,
    });
  }

  /**
   * Resolve the resource read ability for the authenticated user.
   *
   * @param user - Authenticated user whose identity and permissions apply to the operation.
   * @returns The CASL ability used for resource queries and DTO projection.
   */
  getReadAbility(user: AuthenticatedUser): Promise<AppAbility> {
    return buildAbility(this.prisma, this.abilityFactory, user);
  }

  /**
   * Convert resource filters and sorting into Query Kit options with stable default ordering.
   *
   * @param query - Validated filters, sorting, pagination, or time-range options.
   * @returns Query Kit options with explicit relation loading and stable default sorting.
   */
  toQueryOptions(query: NotificationChannelQueryDto): QueryOptionsMap<NotificationChannelTypeMap>['query'] {
    return {
      ...query,
      where: this.toWhere(query),
      orderBy: query.orderBy ?? [{ name: 'asc' }, { id: 'asc' }],
    } as QueryOptionsMap<NotificationChannelTypeMap>['query'];
  }

  /**
   * Combine the filter of a list request with its search.
   *
   * @param query - Validated list or group request.
   * @returns The condition for the requested records.
   */
  private toWhere(
    query: Pick<NotificationChannelQueryDto, 'search' | 'where'>,
  ): Prisma.NotificationChannelWhereInput | undefined {
    const { search, where } = query;
    const searchWhere: Prisma.NotificationChannelWhereInput | undefined = search
      ? { name: { contains: search, mode: 'insensitive' } }
      : undefined;
    return searchWhere
      ? { AND: [where ?? {}, searchWhere] }
      : (where as Prisma.NotificationChannelWhereInput | undefined);
  }

  /**
   * Count the readable channels for every value of one field.
   *
   * @param query - Validated grouping field, filters, order, and range.
   * @param ability - CASL ability that restricts the counted records.
   * @returns One page of groups with the names of related records.
   */
  async queryGroups(query: NotificationChannelGroupQueryDto, ability: AppAbility): Promise<GroupResult> {
    return queryGroups(this.prisma, {
      ability,
      fields: channelGroupFields,
      query,
      service: this,
      where: this.toWhere(query),
    });
  }
}

const deliveryGroupFields: GroupFields<'notification-deliveries/query'> = {
  eventType: nullableField,
  kind: scalarField,
  notificationChannelId: { kind: 'foreignKey', label: 'notificationChannel' },
  repositoryId: repositoryField,
  status: scalarField,
};

/** Query Kit adapter for system-administrator notification delivery history. */
@Injectable()
export class NotificationDeliveriesQueryService extends QueryService<
  typeof PrismaService.prototype.notificationDelivery,
  NotificationDeliveryTypeMap,
  typeof PrismaService.prototype.notificationDelivery,
  QueryOptionsMap<NotificationDeliveryTypeMap>,
  AppAbility,
  CaslSubject.NotificationDelivery
> {
  /**
   * Initialize NotificationDeliveriesQueryService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param abilityFactory - Factory for role- and membership-aware CASL abilities.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityFactory: CaslAbilityFactory,
  ) {
    super(prisma.notificationDelivery, {
      preserveJsonWhereTypes: true,
      subject: CaslSubject.NotificationDelivery,
      accessibleWhere: readableWhere,
    });
  }

  /**
   * Resolve the resource read ability for the authenticated user.
   *
   * @param user - Authenticated user whose identity and permissions apply to the operation.
   * @returns The CASL ability used for resource queries and DTO projection.
   */
  getReadAbility(user: AuthenticatedUser): Promise<AppAbility> {
    return buildAbility(this.prisma, this.abilityFactory, user);
  }

  /**
   * Convert resource filters and sorting into Query Kit options with stable default ordering.
   *
   * @param query - Validated filters, sorting, pagination, or time-range options.
   * @returns Query Kit options with explicit relation loading and stable default sorting.
   */
  toQueryOptions(query: NotificationDeliveryQueryDto): QueryOptionsMap<NotificationDeliveryTypeMap>['query'] {
    return {
      ...query,
      where: this.toWhere(query),
      orderBy: query.orderBy ?? [{ createdAt: 'desc' }, { id: 'desc' }],
    } as QueryOptionsMap<NotificationDeliveryTypeMap>['query'];
  }

  /**
   * Combine the filter of a list request with its search.
   *
   * @param query - Validated list or group request.
   * @returns The condition for the requested records.
   */
  private toWhere(
    query: Pick<NotificationDeliveryQueryDto, 'search' | 'where'>,
  ): Prisma.NotificationDeliveryWhereInput | undefined {
    const { search, where } = query;
    const searchWhere: Prisma.NotificationDeliveryWhereInput | undefined = search
      ? {
          OR: [
            { workflowRun: { workflowName: { contains: search, mode: 'insensitive' } } },
            { pullRequest: { title: { contains: search, mode: 'insensitive' } } },
            { issue: { title: { contains: search, mode: 'insensitive' } } },
            { securityAlert: { title: { contains: search, mode: 'insensitive' } } },
            { packageUpdate: { packageName: { contains: search, mode: 'insensitive' } } },
            { updateRequest: { items: { some: { packageName: { contains: search, mode: 'insensitive' } } } } },
            { repository: { name: { contains: search, mode: 'insensitive' } } },
            { notificationChannel: { name: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : undefined;
    return searchWhere
      ? { AND: [where ?? {}, searchWhere] }
      : (where as Prisma.NotificationDeliveryWhereInput | undefined);
  }

  /**
   * Count the readable deliveries for every value of one field.
   *
   * @param query - Validated grouping field, filters, order, and range.
   * @param ability - CASL ability that restricts the counted records.
   * @returns One page of groups with the names of related records.
   */
  async queryGroups(query: NotificationDeliveryGroupQueryDto, ability: AppAbility): Promise<GroupResult> {
    return queryGroups(this.prisma, {
      ability,
      fields: deliveryGroupFields,
      query,
      service: this,
      where: this.toWhere(query),
    });
  }
}
