import {
  ApiNotificationChannelQuerySchema,
  ApiNotificationDeliveryQuerySchema,
  groupQuerySchemas,
} from '@repovio/schemas';
import { createZodDto } from '../../../util/schema-dto.js';

/** Defines the notification channel query dto class contract. */ export class NotificationChannelQueryDto extends createZodDto(
  ApiNotificationChannelQuerySchema,
) {}
/** Defines the notification delivery query dto class contract. */ export class NotificationDeliveryQueryDto extends createZodDto(
  ApiNotificationDeliveryQuerySchema,
) {}

/** Request for the groups of the notification channels. */
export class NotificationChannelGroupQueryDto extends createZodDto(groupQuerySchemas['notification-channels/query']) {}

/** Request for the groups of the delivery history. */
export class NotificationDeliveryGroupQueryDto extends createZodDto(
  groupQuerySchemas['notification-deliveries/query'],
) {}
