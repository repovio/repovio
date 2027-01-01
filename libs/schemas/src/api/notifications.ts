import { z } from 'zod';

import { resourceQuerySchema, resourceQuerySchemas } from '../queries.js';

import {
  ApiNotificationChannelTypeSchema,
  ApiNotificationDeliveryModeSchema,
  ApiNotificationEventTypeSchema,
  ApiUrgentSeveritySchema,
} from './notification-values.js';
import { httpsUrlSchema, optionalInput } from './validation.js';

/** Shared BrowserPushStatus boundary schema. */
export const ApiBrowserPushStatusSchema = z.strictObject({
  available: z.boolean(),
  publicKey: z.union([z.null(), z.string()]),
  subscriptionCount: z.number(),
});

/** Shared RegisterBrowserPushSubscription boundary schema. */
export const ApiRegisterBrowserPushSubscriptionSchema = z.strictObject({
  endpoint: httpsUrlSchema.max(4096),
  keys: z.strictObject({ auth: z.unknown().optional(), p256dh: z.unknown().optional() }),
});

/** Shared RemoveBrowserPushSubscription boundary schema. */
export const ApiRemoveBrowserPushSubscriptionSchema = z.strictObject({
  endpoint: httpsUrlSchema.max(4096),
});

/** Shared NotificationEventSubscriptionInput boundary schema. */
export const ApiNotificationEventSubscriptionInputSchema = z.strictObject({
  eventType: ApiNotificationEventTypeSchema,
  repositoryIds: optionalInput(
    z
      .array(z.uuid())
      .refine(
        /** Validates input against `new Set(value).size === value.length`. */ (value) =>
          new Set(value).size === value.length,
        { message: 'Duplicate values are not allowed.' },
      ),
  ),
  workflowPatterns: optionalInput(
    z
      .array(z.string().max(1024))
      .refine(
        /** Validates input against `new Set(value).size === value.length`. */ (value) =>
          new Set(value).size === value.length,
        { message: 'Duplicate values are not allowed.' },
      ),
  ),
});

/** Shared NotificationRulePreviewInput boundary schema. */
export const ApiNotificationRulePreviewInputSchema = z.strictObject({
  eventSubscriptions: z.array(ApiNotificationEventSubscriptionInputSchema).min(1),
});

/** Shared NotificationRulePreviewMatch boundary schema. */
export const ApiNotificationRulePreviewMatchSchema = z.strictObject({
  eventType: ApiNotificationEventTypeSchema,
  id: z.string(),
  repositoryName: z.string(),
  repositoryOwner: z.string(),
  url: z.string(),
  workflowName: z.string(),
});

/** Shared NotificationRulePreview boundary schema. */
export const ApiNotificationRulePreviewSchema = z.strictObject({
  matches: z.array(ApiNotificationRulePreviewMatchSchema),
  status: z.union([
    z.literal('MATCHES'),
    z.literal('NO_RESULTS'),
    z.literal('NEVER_SYNCHRONIZED'),
    z.literal('SYNCHRONIZATION_FAILED'),
    z.literal('PARTIAL'),
  ]),
});

/** Shared NotificationChannel boundary schema. */
export const ApiNotificationChannelSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  type: ApiNotificationChannelTypeSchema,
  enabled: z.boolean(),
  urlScheme: z.union([z.null(), z.string()]),
  eventSubscriptions: z.array(
    z.strictObject({
      eventType: ApiNotificationEventTypeSchema,
      repositoryIds: z.array(z.string()),
      workflowPatterns: z.array(z.string()),
    }),
  ),
  browserRecipients: z.array(
    z.strictObject({
      id: z.string(),
      username: z.string(),
      firstName: z.string().nullable().optional(),
      lastName: z.string().nullable().optional(),
    }),
  ),
  canManage: z.boolean(),
  requiresReconfiguration: z.boolean(),
  deliveryMode: ApiNotificationDeliveryModeSchema,
  urgentSeverity: ApiUrgentSeveritySchema,
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

/** Write-only destination of a channel, which depends on its type. */
export const ApiNotificationChannelConfigurationSchema = z.union([
  z.strictObject({
    from: z.string(),
    password: z.string().optional(),
    port: z.number().optional(),
    recipients: z.array(z.string()),
    security: z.union([z.literal('NONE'), z.literal('STARTTLS'), z.literal('TLS')]),
    smtpHost: z.string(),
    username: z.string().optional(),
  }),
  z.strictObject({
    priority: z.union([z.literal('low'), z.literal('moderate'), z.literal('normal'), z.literal('high')]).optional(),
    serverUrl: z.string(),
    token: z.string(),
  }),
  z.strictObject({
    password: z.string().optional(),
    priority: z
      .union([z.literal('default'), z.literal('low'), z.literal('high'), z.literal('min'), z.literal('max')])
      .optional(),
    serverUrl: z.string().optional(),
    token: z.string().optional(),
    topic: z.string(),
    username: z.string().optional(),
  }),
  z.strictObject({ webhookUrl: z.string() }),
  z.strictObject({ botToken: z.string(), chatId: z.string() }),
  z.strictObject({ url: z.string() }),
]);

/** Shared CreateNotificationChannel boundary schema. */
export const ApiCreateNotificationChannelSchema = z.strictObject({
  name: z.string().max(255),
  type: optionalInput(ApiNotificationChannelTypeSchema),
  eventSubscriptions: z.array(ApiNotificationEventSubscriptionInputSchema).min(1),
  browserRecipientUserIds: optionalInput(
    z
      .array(z.uuid())
      .refine(
        /** Validates input against `new Set(value).size === value.length`. */ (value) =>
          new Set(value).size === value.length,
        { message: 'Duplicate values are not allowed.' },
      ),
  ),
  configuration: optionalInput(ApiNotificationChannelConfigurationSchema),
  url: optionalInput(z.string().max(4096)),
  enabled: optionalInput(z.boolean()),
  deliveryMode: ApiNotificationDeliveryModeSchema.optional(),
  urgentSeverity: ApiUrgentSeveritySchema.optional(),
});

/** Shared UpdateNotificationChannel boundary schema. */
export const ApiUpdateNotificationChannelSchema = z.strictObject({
  name: optionalInput(z.string().max(255)),
  eventSubscriptions: optionalInput(z.array(ApiNotificationEventSubscriptionInputSchema).min(1)),
  browserRecipientUserIds: optionalInput(
    z
      .array(z.uuid())
      .refine(
        /** Validates input against `new Set(value).size === value.length`. */ (value) =>
          new Set(value).size === value.length,
        { message: 'Duplicate values are not allowed.' },
      ),
  ),
  configuration: optionalInput(ApiNotificationChannelConfigurationSchema),
  url: optionalInput(z.string().max(4096)),
  enabled: optionalInput(z.boolean()),
  deliveryMode: ApiNotificationDeliveryModeSchema.optional(),
  urgentSeverity: ApiUrgentSeveritySchema.optional(),
});

/** Shared NotificationDeliveryAttempt boundary schema. */
export const ApiNotificationDeliveryAttemptSchema = z.strictObject({
  id: z.string(),
  notificationChannelId: z.string(),
  notificationChannelName: z.string(),
  notificationChannelType: ApiNotificationChannelTypeSchema,
  browserPushSubscriptionId: z.union([z.null(), z.string()]),
  deviceLabel: z.union([z.null(), z.string()]),
  attempt: z.number(),
  deliveredAt: z.union([z.null(), z.iso.datetime({ offset: true })]),
  error: z.union([z.null(), z.string()]),
  createdAt: z.iso.datetime({ offset: true }),
});

/** Shared NotificationDelivery boundary schema. */
export const ApiNotificationDeliverySchema = z.strictObject({
  id: z.string(),
  kind: z.union([z.literal('EVENT'), z.literal('TEST')]),
  eventType: ApiNotificationEventTypeSchema.nullable(),
  notificationChannelId: z.string(),
  notificationChannelName: z.string(),
  notificationChannelType: ApiNotificationChannelTypeSchema,
  repositoryId: z.union([z.null(), z.string()]),
  repositoryOwner: z.union([z.null(), z.string()]),
  repositoryName: z.union([z.null(), z.string()]),
  subjectKind: z.union([
    z.null(),
    z.literal('WORKFLOW_RUN'),
    z.literal('PULL_REQUEST'),
    z.literal('ISSUE'),
    z.literal('SECURITY_ALERT'),
    z.literal('PACKAGE_UPDATE'),
    z.literal('UPDATE_REQUEST'),
  ]),
  subjectTitle: z.union([z.null(), z.string()]),
  subjectUrl: z.union([z.null(), z.string()]),
  requestedBy: z
    .strictObject({
      id: z.string(),
      username: z.string(),
      firstName: z.string().nullable().optional(),
      lastName: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  requestedByUsername: z.union([z.null(), z.string()]),
  status: z.union([z.literal('PENDING'), z.literal('FAILED'), z.literal('DELIVERED')]),
  finalError: z.union([z.null(), z.string()]),
  dueAt: z.iso.datetime({ offset: true }).nullable(),
  nextAttemptAt: z.union([z.null(), z.iso.datetime({ offset: true })]),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
  attempts: z.array(ApiNotificationDeliveryAttemptSchema),
});

/** Shared NotificationSearchQuery boundary schema. */
export const ApiNotificationSearchQuerySchema = resourceQuerySchema.extend({
  search: z.string().trim().max(1024).optional(),
});

/** Shared NotificationChannelQuery boundary schema. */
export const ApiNotificationChannelQuerySchema = resourceQuerySchemas.NotificationChannel.extend(
  ApiNotificationSearchQuerySchema.pick({ search: true }).shape,
);

/** Shared NotificationDeliveryQuery boundary schema. */
export const ApiNotificationDeliveryQuerySchema = resourceQuerySchemas.NotificationDelivery.extend(
  ApiNotificationSearchQuerySchema.pick({ search: true }).shape,
);

/** Current-device endpoint lookup; endpoint content is never placed in a query string. */
export const ApiBrowserPushLookupSchema = ApiRemoveBrowserPushSubscriptionSchema;

/** Safe enrollment lookup without foreign ownership metadata. */
export const ApiBrowserPushEnrollmentSchema = z.strictObject({ enrolled: z.boolean() });

/** Recipient-scoped summary of one logical delivery, without transport credentials. */
export const ApiRecentNotificationSchema = z.strictObject({
  id: z.uuid(),
  createdAt: z.iso.datetime({ offset: true }),
  kind: ApiNotificationDeliverySchema.shape.kind,
  eventType: ApiNotificationDeliverySchema.shape.eventType,
  repository: z.strictObject({ id: z.uuid(), owner: z.string(), name: z.string() }).nullable(),
  subjectTitle: z.string(),
  subjectUrl: z.url({ protocol: /^https?$/ }).nullable(),
  status: ApiNotificationDeliverySchema.shape.status,
});

/** Five newest private deliveries, independent of administrative history. */
export const ApiRecentNotificationsSchema = z.strictObject({ items: z.array(ApiRecentNotificationSchema).max(5) });
