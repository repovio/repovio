import { z } from 'zod';

/** Domain events to which a channel can subscribe. */
export const notificationEventTypes = [
  'WORKFLOW_RUN_SUCCEEDED',
  'WORKFLOW_RUN_FAILED',
  'WORKFLOW_RUN_RECOVERED',
  'PULL_REQUEST_OPENED',
  'PULL_REQUEST_CLOSED',
  'PULL_REQUEST_REOPENED',
  'PULL_REQUEST_MERGED',
  'ISSUE_OPENED',
  'ISSUE_CLOSED',
  'ISSUE_REOPENED',
  'DEPENDENCY_ALERT_OPENED',
  'DEPENDENCY_ALERT_RESOLVED',
  'CODE_ALERT_OPENED',
  'CODE_ALERT_RESOLVED',
  'SECRET_ALERT_OPENED',
  'SECRET_ALERT_RESOLVED',
  'PACKAGE_UPDATE_AVAILABLE',
  'UPDATE_ACTION_REQUIRED',
  'UPDATE_COMPLETED',
  'WORK_ITEM_ACTION_REQUIRED',
  'WORK_ITEM_STATUS_CHANGED',
] as const;

/** Shared NotificationEventType boundary schema. */
export const ApiNotificationEventTypeSchema = z.enum(notificationEventTypes);

/** Transports of a notification channel. */
export const notificationChannelTypes = [
  'EMAIL',
  'GOTIFY',
  'NTFY',
  'DISCORD',
  'TELEGRAM',
  'CUSTOM_APPRISE',
  'BROWSER_PUSH',
] as const;

/** Shared NotificationChannelType boundary schema. */
export const ApiNotificationChannelTypeSchema = z.enum(notificationChannelTypes);

/** Immediate delivery, or digests at the full hour or once a day. */
export const notificationDeliveryModes = ['IMMEDIATE', 'HOURLY', 'DAILY'] as const;

/** Shared NotificationDeliveryMode boundary schema. */
export const ApiNotificationDeliveryModeSchema = z.enum(notificationDeliveryModes);

/** Severities that can be selected as the lower bound for security alerts that bypass a digest. */
export const urgentSeverities = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const;

/** Lowest severity that bypasses a digest, or null to collect every alert. */
export const ApiUrgentSeveritySchema = z.enum(urgentSeverities).nullable();
