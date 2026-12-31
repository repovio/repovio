import { z } from 'zod';

import { ApiUserQuerySchema } from './api/auth.js';
import { ApiNotificationChannelQuerySchema, ApiNotificationDeliveryQuerySchema } from './api/notifications.js';
import { ApiProviderAccountQuerySchema, ApiRepositorySyncJobQuerySchema } from './api/providers.js';
import { ApiRepositoryQuerySchema } from './api/repositories.js';
import { ApiSecurityAlertQuerySchema } from './api/security-alerts.js';
import { ApiIssueQuerySchema, ApiPullRequestQuerySchema } from './api/work-items.js';
import { ApiWorkflowRunQuerySchema } from './api/workflow-runs.js';
import { type Filter, integer, resourceQuerySchemas } from './queries.js';

/** Largest number of groups in one response. */
export const maximumGroups = 1000;

/** Fields that divide a list into groups, by the path of the list below the API version. */
export const groupFields = {
  issues: ['state', 'milestone', 'authorId', 'repositoryId', 'providerType'],
  'jobs/repository-sync': ['status', 'providerAccountId', 'providerType'],
  'notification-channels/query': ['type', 'enabled', 'deliveryMode'],
  'notification-deliveries/query': ['status', 'kind', 'eventType', 'notificationChannelId', 'repositoryId'],
  'package-updates': ['updateType', 'manager', 'packageName', 'fixesSecurityAlert', 'repositoryId', 'providerType'],
  'provider-accounts': ['providerType', 'enabled'],
  'pull-requests': ['state', 'draft', 'workflowStatus', 'targetBranch', 'authorId', 'repositoryId', 'providerType'],
  repositories: ['owner', 'enabled', 'providerAccountId', 'providerType'],
  'security-alerts': [
    'severity',
    'state',
    'packageName',
    'ecosystem',
    'tool',
    'ruleId',
    'secretType',
    'repositoryId',
    'providerType',
  ],
  users: ['role', 'authProvider'],
  'workflow-runs': ['status', 'workflowId', 'event', 'repositoryId', 'providerType'],
  'workflow-runs/awaiting-approval': ['workflowId', 'event', 'repositoryId', 'providerType'],
  'workflow-runs/needs-attention': ['status', 'workflowId', 'event', 'repositoryId', 'providerType'],
} as const;

/** List that can count its records by the values of a field. */
export type GroupedList = keyof typeof groupFields;

/** Field that divides one list into groups. */
export type GroupFieldName<L extends GroupedList> = (typeof groupFields)[L][number];

const direction = z.enum(['asc', 'desc']);

/**
 * Build the request for the groups of one list.
 *
 * @param list - Query contract of the list, which supplies the filter and the search.
 * @param names - Fields that divide the list into groups.
 * @returns A strict query contract.
 */
function createGroupQuerySchema<const Shape extends z.ZodRawShape, const Name extends string>(
  list: z.ZodObject<Shape>,
  names: readonly [Name, ...Name[]],
) {
  // The filters keep their types here, because the contract of the list defines them.
  const filters = Object.fromEntries(
    ['where', 'search', 'labels'].flatMap(
      /** Take over the filters that the list supports. */ (name) =>
        name in list.shape ? [[name, list.shape[name as keyof Shape]]] : [],
    ),
  ) as unknown as Pick<Shape, Extract<keyof Shape, 'labels' | 'search' | 'where'>>;
  return z
    .strictObject({
      ...filters,
      by: z.tuple([z.enum(names)]),
      orderBy: z.record(z.string(), z.union([direction, z.strictObject({ _all: direction })])).optional(),
      _count: z.strictObject({ _all: z.literal(true) }).optional(),
      skip: integer.pipe(z.number().nonnegative()).default(0),
      take: integer
        .pipe(
          z
            .number()
            .min(1)
            // One more group shows whether another page exists.
            .max(maximumGroups + 1),
        )
        .default(25),
    })
    .refine(
      /** Accept only the group value or the number of records as the order. */ (query) => {
        // The generic filters hide the known properties from the compiler.
        const { by, orderBy } = query as unknown as { by: [string]; orderBy?: Record<string, unknown> };
        if (!orderBy) return true;
        const [[name, order] = [], ...others] = Object.entries(orderBy);
        return others.length === 0 && name === (typeof order === 'object' ? '_count' : by[0]);
      },
      { message: 'The order of the groups is not supported.', path: ['orderBy'] },
    );
}

/** Requests for the groups of every list. */
export const groupQuerySchemas = {
  issues: createGroupQuerySchema(ApiIssueQuerySchema, groupFields.issues),
  'jobs/repository-sync': createGroupQuerySchema(ApiRepositorySyncJobQuerySchema, groupFields['jobs/repository-sync']),
  'notification-channels/query': createGroupQuerySchema(
    ApiNotificationChannelQuerySchema,
    groupFields['notification-channels/query'],
  ),
  'notification-deliveries/query': createGroupQuerySchema(
    ApiNotificationDeliveryQuerySchema,
    groupFields['notification-deliveries/query'],
  ),
  'package-updates': createGroupQuerySchema(resourceQuerySchemas.PackageUpdate, groupFields['package-updates']),
  'provider-accounts': createGroupQuerySchema(ApiProviderAccountQuerySchema, groupFields['provider-accounts']),
  'pull-requests': createGroupQuerySchema(ApiPullRequestQuerySchema, groupFields['pull-requests']),
  repositories: createGroupQuerySchema(ApiRepositoryQuerySchema, groupFields.repositories),
  'security-alerts': createGroupQuerySchema(ApiSecurityAlertQuerySchema, groupFields['security-alerts']),
  users: createGroupQuerySchema(ApiUserQuerySchema, groupFields.users),
  'workflow-runs': createGroupQuerySchema(ApiWorkflowRunQuerySchema, groupFields['workflow-runs']),
  'workflow-runs/awaiting-approval': createGroupQuerySchema(
    ApiWorkflowRunQuerySchema,
    groupFields['workflow-runs/awaiting-approval'],
  ),
};

/** Value that the records of a group have in common; null contains the records without a value. */
export const GroupValueSchema = z.union([z.string(), z.boolean(), z.null()]);

/** Groups of one level with the names of related records. */
export const GroupResultSchema = z.strictObject({
  items: z.array(
    z.object({ _count: z.strictObject({ _all: z.number().int().nonnegative() }) }).catchall(GroupValueSchema),
  ),
  labels: z.record(z.string(), z.string()).optional(),
});

/** Value of one group. */
export type GroupValue = z.infer<typeof GroupValueSchema>;

/**
 * Describe the records of one group with the filter of the list.
 *
 * @typeParam L - List that contains the group.
 * @param list - Path of the list below the API version.
 * @param field - Field that divides the list into groups.
 * @param value - Value of the group.
 * @returns A filter for the records of the group.
 */
export function groupValueWhere<L extends GroupedList>(list: L, field: GroupFieldName<L>, value: GroupValue): Filter {
  if (field === 'authorId') return { author: value === null ? null : { id: value } };
  if (field === 'providerType' && list !== 'provider-accounts') {
    const repository = { providerAccount: { providerType: value } };
    return list === 'repositories' || list === 'jobs/repository-sync' ? repository : { repository };
  }
  if (field === 'status' && list === 'jobs/repository-sync')
    return { syncRequest: value === null ? null : { status: value } };
  return { [field]: value };
}
