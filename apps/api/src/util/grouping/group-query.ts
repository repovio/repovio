import type { GroupResultSchema } from '@repovio/schemas';
import type { z } from 'zod';

import type { AppAbility } from '../../casl/types.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { ForeignKeyGroupField, GroupCondition, GroupField } from './group-fields.js';

type SortDirection = 'asc' | 'desc';

/** Response with the groups of one level. */
export type GroupResult = z.infer<typeof GroupResultSchema>;

/** Validated request for the groups of one level. */
export interface GroupQuery {
  by: [string];
  orderBy?: Record<string, SortDirection | { _all: SortDirection }>;
  skip: number;
  take: number;
}

interface Group {
  count: number;
  value: boolean | string | null;
}

interface GroupOrder {
  by: 'count' | 'value';
  direction: SortDirection;
}

/** Part of a Query Kit service that counts records under the access rules of its resource. */
interface GroupableService {
  /**
   * Count the records that match a condition.
   *
   * @param options - Condition of the list.
   * @param ability - Access of the caller.
   * @returns The number of records.
   */
  count(options: { where?: never }, ability?: AppAbility): Promise<number>;
  /**
   * Count the records of every value of a column.
   *
   * @typeParam T - Row of the result.
   * @param options - Column, condition, order, and range.
   * @param ability - Access of the caller.
   * @returns One row per value.
   */
  groupBy<T>(options: never, ability?: AppAbility): Promise<T[]>;
}

/** Everything that defines one level of groups. */
interface GroupQueryOptions {
  ability: AppAbility;
  fields: Readonly<Record<string, GroupField>>;
  query: GroupQuery;
  service: GroupableService;
  /** Condition of the list, including its search and fixed restrictions. */
  where: unknown;
}

const textOrder = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/**
 * Count the records of a list for every value of one field.
 *
 * All counts use the ability restriction of the list, so they add up to its total. Names are loaded only for groups
 * that contain visible records.
 *
 * @param prisma - Database client that reads the names of related records.
 * @param options - Resource service, fields, condition, and request.
 * @returns One page of groups and the names of related records.
 */
export async function queryGroups(prisma: PrismaService, options: GroupQueryOptions): Promise<GroupResult> {
  const { skip, take } = options.query;
  const [name] = options.query.by;
  // The contract of the request contains only fields of the list.
  const field = options.fields[name]!;
  const order = readOrder(options.query.orderBy);

  if (field.kind === 'scalar')
    return { items: toItems(name, await readGroups(options, order, field.nullable, { skip, take })) };
  if (field.kind === 'condition') {
    const groups = sortGroups(
      await countConditions(options, field.groups),
      order,
      /** Keep the defined order of the values. */ (value) =>
        field.groups.findIndex(/** Find the value. */ (group) => group.value === value),
    );
    return { items: toItems(name, groups.slice(skip, skip + take)) };
  }

  const groups = await readGroups(options, order);
  const names = await loadNames(prisma, field, groups);
  const page = sortGroups(groups, order, /** Sort by name. */ (value) => names.get(String(value)) ?? '').slice(
    skip,
    skip + take,
  );
  const labels = Object.fromEntries(
    page.flatMap(
      /** Name every related record of the page. */ ({ value }) =>
        value === null ? [] : [[String(value), names.get(String(value)) ?? String(value)]],
    ),
  ) as Record<string, string>;
  return { items: toItems(name, page), labels };
}

/**
 * Convert groups to the row format of Query Kit.
 *
 * @param name - Name of the grouping field.
 * @param groups - Groups of the response.
 * @returns One row per group.
 */
function toItems(name: string, groups: Group[]): GroupResult['items'] {
  return groups.map(
    /** Name the value after its field. */ ({ count, value }) =>
      ({ [name]: value, _count: { _all: count } }) as GroupResult['items'][number],
  );
}

/**
 * Read the requested order of the groups.
 *
 * @param orderBy - Validated order of the request.
 * @returns The order, by default ascending by value.
 */
function readOrder(orderBy: GroupQuery['orderBy']): GroupOrder {
  const [order = 'asc'] = Object.values(orderBy ?? {});
  return typeof order === 'object' ? { by: 'count', direction: order._all } : { by: 'value', direction: order };
}

/**
 * Group by a column in the database.
 *
 * @param options - Resource service, condition, and ability.
 * @param order - Requested order.
 * @param nullable - Whether the column can be empty.
 * @param page - Requested range, or nothing for all groups.
 * @returns The groups in the requested order.
 */
async function readGroups(
  options: GroupQueryOptions,
  order: GroupOrder,
  nullable = false,
  page?: { skip: number; take: number },
): Promise<Group[]> {
  const { ability, query, service, where } = options;
  const [name] = query.by;
  const rows = await service.groupBy<Record<string, unknown> & { _count: { _all: number } }>(
    {
      _count: { _all: true },
      by: [name],
      orderBy:
        order.by === 'count'
          ? [{ _count: { id: order.direction } }, { [name]: 'asc' }]
          : [{ [name]: nullable ? { nulls: 'last', sort: order.direction } : order.direction }],
      where,
      ...page,
    } as never,
    ability,
  );
  return rows.map(
    /** Read the value under the name of its column. */ (row) => ({
      count: row._count._all,
      value: row[name] as Group['value'],
    }),
  );
}

/**
 * Count the records of groups that are described by conditions.
 *
 * @param options - Resource service, condition, and ability.
 * @param conditions - Values with their conditions.
 * @returns The groups with at least one record.
 */
async function countConditions(options: GroupQueryOptions, conditions: readonly GroupCondition[]): Promise<Group[]> {
  const { ability, service, where } = options;
  const groups = await Promise.all(
    conditions.map(
      /** Combine the condition with the filter of the list. */ async (condition) => ({
        count: await service.count({ where: { AND: [where ?? {}, condition.where] } as never }, ability),
        value: condition.value,
      }),
    ),
  );
  return groups.filter(/** Leave out empty groups. */ ({ count }) => count > 0);
}

/**
 * Sort groups by their count or by the visible value. Records without a value come last.
 *
 * @param groups - Groups to sort.
 * @param order - Requested order.
 * @param sortValue - Position or name that represents a value.
 * @returns A sorted copy.
 */
function sortGroups(
  groups: Group[],
  order: GroupOrder,
  sortValue: (value: Group['value']) => number | string,
): Group[] {
  const factor = order.direction === 'asc' ? 1 : -1;
  return [...groups].sort(
    /** Compare counts first when they are the order, and values otherwise. */ (left, right) => {
      if (order.by === 'count' && left.count !== right.count) return (left.count - right.count) * factor;
      if (left.value === null || right.value === null)
        return Number(left.value === null) - Number(right.value === null);
      const [first, second] = [sortValue(left.value), sortValue(right.value)];
      const difference =
        typeof first === 'number' && typeof second === 'number'
          ? first - second
          : textOrder.compare(String(first), String(second)) ||
            textOrder.compare(String(left.value), String(right.value));
      return difference * (order.by === 'count' ? 1 : factor);
    },
  );
}

/**
 * Load the readable names of related records.
 *
 * @param prisma - Database client.
 * @param field - Grouping field that names the kind of record.
 * @param groups - Groups whose values are identifiers.
 * @returns Names by identifier.
 */
async function loadNames(
  prisma: PrismaService,
  field: ForeignKeyGroupField,
  groups: Group[],
): Promise<Map<string, string>> {
  const ids = groups.flatMap(/** Skip the group without a value. */ ({ value }) => (value ? [String(value)] : []));
  if (ids.length === 0) return new Map();
  const where = { id: { in: ids } };
  switch (field.label) {
    case 'notificationChannel': {
      const channels = await prisma.notificationChannel.findMany({ select: { id: true, name: true }, where });
      return new Map(channels.map(/** Use the name of the channel. */ ({ id, name }) => [id, name]));
    }
    case 'providerAccount': {
      const accounts = await prisma.providerAccount.findMany({ select: { displayName: true, id: true }, where });
      return new Map(accounts.map(/** Use the name of the account. */ ({ displayName, id }) => [id, displayName]));
    }
    case 'providerActor': {
      const actors = await prisma.providerActor.findMany({ select: { id: true, username: true }, where });
      return new Map(actors.map(/** Use the provider username. */ ({ id, username }) => [id, username]));
    }
    case 'repository': {
      const repositories = await prisma.repository.findMany({ select: { id: true, name: true, owner: true }, where });
      return new Map(repositories.map(/** Use the full name. */ ({ id, name, owner }) => [id, `${owner}/${name}`]));
    }
    case 'workflow': {
      const workflows = await prisma.workflow.findMany({
        select: { id: true, name: true, repository: { select: { name: true, owner: true } } },
        where,
      });
      return new Map(
        workflows.map(
          /** Distinguish workflows with the same name in several repositories. */ ({ id, name, repository }) => [
            id,
            `${name} (${repository.owner}/${repository.name})`,
          ],
        ),
      );
    }
  }
}
