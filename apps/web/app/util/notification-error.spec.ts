import { describe, expect, it } from 'vitest';

import { parseNotificationError } from './notification-error';

describe(
  'notification error presentation',
  /** Groups scenarios for notification error presentation. */ () => {
    it.each([
      ['Browser push delivery failed.', 'pushFailed', null],
      ['Browser push delivery failed (403).', 'pushFailed', '403'],
      ['Browser push is not configured.', 'pushNotConfigured', null],
      ['Browser push subscription expired.', 'subscriptionExpired', null],
      ['No browser push subscriptions are registered.', 'noDevices', null],
      ['The notification channel failed.', 'unknown', null],
      ['The notification service rejected the credentials (401).', 'credentialsRejected', '401'],
      ['The notification service did not find the recipient (400).', 'recipientNotFound', '400'],
      ['The notification service does not allow this message (403).', 'notAllowed', '403'],
      ['The notification service received too many messages (429).', 'rateLimited', '429'],
      ['The notification service rejected the message (413).', 'rejected', '413'],
      ['The notification service reported an internal error (500).', 'serviceError', '500'],
      ['The notification service did not respond in time.', 'timeout', null],
      ['The notification service is not reachable.', 'unreachable', null],
      ['The destination of the notification channel is invalid.', 'invalidConfiguration', null],
      ['The notification channel is disabled.', 'channelDisabled', null],
      ['Apprise notification delivery failed.', 'unknown', null],
      ['Notification delivery failed.', 'unknown', null],
    ] as const)(
      'classifies %s',
      /** Verifies that it classifies %s. */ (message, kind, status) => {
        expect(parseNotificationError(message)).toEqual({ kind, status });
      },
    );

    it.each(['An unknown reason.', 'Browser push delivery failed with status 403.', 'constructor.', ''])(
      'leaves %j to the caller',
      /** Verifies that it leaves %j to the caller. */ (message) => {
        expect(parseNotificationError(message)).toBeNull();
      },
    );
  },
);
