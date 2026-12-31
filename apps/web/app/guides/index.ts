import {
  apiTokensGuide,
  authenticationGuide,
  mcpGuide,
  notificationHistoryGuide,
  notificationsGuide,
  promptsGuide,
  providersGuide,
  runnersGuide,
  settingsGuide,
  systemSettingsGuide,
  userGroupsGuide,
  usersGuide,
} from './administration';
import { alertGuides } from './alerts';
import { dashboardGuide } from './dashboard';
import {
  awaitingApprovalGuide,
  inboxGuide,
  issuesGuide,
  needsAttentionGuide,
  packageUpdatesGuide,
  pullRequestsGuide,
  updateRequestGuide,
  workflowRunsGuide,
} from './overview';
import { setupGuide } from './setup';
import type { GuideDefinition } from './types';
import { jobsGuide, repositoriesGuide, repositoryDetailsGuide } from './workspace';

/** Guides for single pages in the order of the navigation. */
export const pageGuides: readonly GuideDefinition[] = [
  dashboardGuide,
  inboxGuide,
  workflowRunsGuide,
  awaitingApprovalGuide,
  needsAttentionGuide,
  issuesGuide,
  pullRequestsGuide,
  packageUpdatesGuide,
  updateRequestGuide,
  ...alertGuides,
  repositoriesGuide,
  repositoryDetailsGuide,
  jobsGuide,
  notificationsGuide,
  notificationHistoryGuide,
  providersGuide,
  usersGuide,
  userGroupsGuide,
  settingsGuide,
  apiTokensGuide,
  mcpGuide,
  authenticationGuide,
  promptsGuide,
  runnersGuide,
  systemSettingsGuide,
];

/** All guides in the order of the help window. */
export const guides: readonly GuideDefinition[] = [setupGuide, ...pageGuides];
