/** Resources protected by Repovio authorization policies. */
export enum CaslSubject {
  All = 'all',
  User = 'User',
  UserGroup = 'UserGroup',
  ProviderAccount = 'ProviderAccount',
  Repository = 'Repository',
  Runner = 'Runner',
  WorkflowRun = 'WorkflowRun',
  Issue = 'Issue',
  PullRequest = 'PullRequest',
  SecurityAlert = 'SecurityAlert',
  PackageUpdate = 'PackageUpdate',
  UpdateRequest = 'UpdateRequest',
  WorkItem = 'WorkItem',
  NotificationChannel = 'NotificationChannel',
  NotificationDelivery = 'NotificationDelivery',
  Settings = 'Settings',
}
