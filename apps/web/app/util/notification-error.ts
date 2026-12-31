/** Translation key of every fixed reason that the API returns. */
const errorKinds = {
  'Apprise notification delivery failed': 'unknown',
  'Browser push delivery failed': 'pushFailed',
  'Browser push is not configured': 'pushNotConfigured',
  'Browser push subscription expired': 'subscriptionExpired',
  'No browser push subscriptions are registered': 'noDevices',
  'Notification delivery failed': 'unknown',
  'The destination of the notification channel is invalid': 'invalidConfiguration',
  'The notification channel failed': 'unknown',
  'The notification channel is disabled': 'channelDisabled',
  'The notification service did not find the recipient': 'recipientNotFound',
  'The notification service did not respond in time': 'timeout',
  'The notification service does not allow this message': 'notAllowed',
  'The notification service is not reachable': 'unreachable',
  'The notification service received too many messages': 'rateLimited',
  'The notification service rejected the credentials': 'credentialsRejected',
  'The notification service rejected the message': 'rejected',
  'The notification service reported an internal error': 'serviceError',
} as const;

/** Kind of a delivery error with a translation. */
export type NotificationErrorKind = (typeof errorKinds)[keyof typeof errorKinds];

/** Split a credential-free delivery error into its kind and status code, or return null for other messages. */
export function parseNotificationError(message: string): { kind: NotificationErrorKind; status: string | null } | null {
  const [, text = '', status = null] = /^(.*?)(?: \((\d{3})\))?\.$/.exec(message) ?? [];
  return Object.hasOwn(errorKinds, text) ? { kind: errorKinds[text as keyof typeof errorKinds], status } : null;
}
