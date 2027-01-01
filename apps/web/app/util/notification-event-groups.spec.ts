import { describe, expect, it } from 'vitest';

import { notificationEventGroups, notificationEventTypes } from './notification-event-groups';

describe(
  'notification event groups',
  /** Groups scenarios for notification event groups. */ () => {
    it(
      'assigns every event to one group in display order',
      /** Verifies that it assigns every event to one group in display order. */ () => {
        expect(
          notificationEventGroups.map(/** Projects each entry. */ ({ events, key }) => [key, events.length]),
        ).toEqual([
          ['WORKFLOW_RUNS', 3],
          ['PULL_REQUESTS', 4],
          ['ISSUES', 3],
          ['SECURITY_ALERTS', 6],
          ['PACKAGE_UPDATES', 3],
          ['INBOX', 2],
        ]);
        expect(
          notificationEventGroups.flatMap(/** Projects and flattens each entry. */ ({ events }) => events),
        ).toEqual(notificationEventTypes);
      },
    );
  },
);
