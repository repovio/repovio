import type { GroupedList, GroupValue } from '@repovio/schemas';

/** Translation keys of the fields that divide tables. */
const fieldKeys: Record<string, string> = {
  authorId: 'workItems.columns.author',
  authProvider: 'users.columns.authProvider',
  deliveryMode: 'notifications.columns.deliveryMode',
  draft: 'pullRequests.draft',
  ecosystem: 'securityAlerts.columns.ecosystem',
  enabled: 'notifications.fields.enabled',
  event: 'notifications.columns.event',
  eventType: 'notifications.columns.event',
  fixesSecurityAlert: 'packageUpdates.security',
  kind: 'notifications.columns.kind',
  manager: 'packageUpdates.columns.manager',
  milestone: 'workItems.milestone',
  notificationChannelId: 'notifications.columns.channel',
  owner: 'repositories.columns.owner',
  packageName: 'packageUpdates.columns.package',
  providerAccountId: 'jobs.columns.provider',
  providerType: 'providers.columns.type',
  repositoryId: 'workItems.repository',
  role: 'users.columns.role',
  ruleId: 'securityAlerts.columns.rule',
  secretType: 'securityAlerts.columns.secretType',
  severity: 'securityAlerts.columns.severity',
  state: 'workItems.columns.state',
  status: 'workflowRuns.columns.status',
  targetBranch: 'pullRequests.targetBranch',
  tool: 'securityAlerts.columns.scanner',
  type: 'notifications.columns.type',
  updateType: 'packageUpdates.columns.updateType',
  workflowId: 'workflowRuns.columns.workflow',
  workflowStatus: 'pullRequests.workflowStatus',
};

/** Translation prefixes of the values that are no names. A key with a list applies only there. */
const valueKeys: Record<string, string> = {
  authProvider: 'users.authProviders',
  deliveryMode: 'notifications.deliveryModes',
  eventType: 'notifications.events',
  kind: 'notifications.deliveryKinds',
  providerType: 'providers.types',
  role: 'roles',
  severity: 'securityAlerts.severities',
  state: 'workItems.states',
  'state:security-alerts': 'securityAlerts.states',
  status: 'workflowStatus',
  'status:jobs/repository-sync': 'jobs.status',
  'status:notification-deliveries/query': 'notificationDeliveryStatus',
  type: 'notifications.channelTypes',
  updateType: 'packageUpdates.types',
  workflowStatus: 'workItems.workflowStatuses',
};

/** Provide the localized names of grouped fields and their values. */
export function useGroupLabels() {
  const { t } = useI18n();

  /** Name a field in the language of the user. */
  function fieldLabel(field: string): string {
    return t(fieldKeys[field] ?? field);
  }

  /** Name the common value of a group. Related records bring their own name. */
  function valueLabel(list: GroupedList, field: string, value: GroupValue, name?: string): string {
    if (name !== undefined) return name;
    if (typeof value === 'boolean') return t(value ? 'tableGroups.yes' : 'tableGroups.no');
    // A repository without a request for a synchronization is idle.
    if (value === null)
      return t(field === 'status' && list === 'jobs/repository-sync' ? 'jobs.status.IDLE' : 'tableGroups.none');
    const prefix = valueKeys[`${field}:${list}`] ?? valueKeys[field];
    return prefix ? t(`${prefix}.${value}`) : value;
  }

  return { fieldLabel, valueLabel };
}
