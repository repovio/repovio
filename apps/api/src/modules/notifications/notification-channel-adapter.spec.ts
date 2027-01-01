import {
  formatNotificationMessage,
  formatNotificationTitle,
  type NotificationPayload,
} from './notification-channel-adapter.js';

/** Create an opened issue of one repository. */
const event = (repository: string, number: number, subject = `#${number} Issue`): NotificationPayload => ({
  eventType: 'ISSUE_OPENED',
  occurredAt: new Date('2026-12-27T10:00:00.000Z'),
  provider: 'GITHUB',
  repository,
  subject,
  subjectUrl: `https://example.test/${repository}/issues/${number}`,
});
const overviewUrl = 'https://repovio.example.test';
const links = { inboxUrl: `${overviewUrl}/inbox`, openDecisions: 0, overviewUrl };

describe(
  'notification digest formatting',
  /** Groups scenarios for notification digest formatting. */ () => {
    it(
      'groups events by repository and links every event',
      /** Verifies that it groups events by repository and links every event. */ () => {
        const payload = { events: [event('owner/a', 1), event('owner/b', 2), event('owner/a', 3)], ...links };

        expect(formatNotificationTitle(payload)).toBe('Repovio digest: 3 events');
        expect(formatNotificationMessage(payload)).toBe(
          [
            'New: Issues 3',
            '',
            'owner/a (GITHUB)',
            '- ISSUE_OPENED: #1 Issue',
            '  https://example.test/owner/a/issues/1',
            '- ISSUE_OPENED: #3 Issue',
            '  https://example.test/owner/a/issues/3',
            '',
            'owner/b (GITHUB)',
            '- ISSUE_OPENED: #2 Issue',
            '  https://example.test/owner/b/issues/2',
          ].join('\n'),
        );
      },
    );

    it(
      'shortens long digests and links to the remaining events',
      /** Verifies that it shortens long digests and links to the remaining events. */ () => {
        const events = Array.from(
          { length: 60 },
          /** Creates each entry. */ (_, index) => event('owner/a', index + 1, 'x'.repeat(500)),
        );
        const message = formatNotificationMessage({ events, ...links, openDecisions: 7 });
        const included = message
          .split('\n')
          .filter(/** Keeps matching entries. */ (line) => line.startsWith('- ')).length;

        expect(message.length).toBeLessThan(2_000);
        expect(included).toBeGreaterThan(0);
        expect(message).toMatch(/^New: Issues 60\nWaiting for a decision: 7\n/);
        expect(message).toContain(`${60 - included} more in Repovio: ${overviewUrl}`);
      },
    );

    it(
      'uses the singular title and still links to Repovio when no event fits',
      /** Verifies that it uses the singular title and still links to Repovio when no event fits. */ () => {
        const payload = { events: [event(`owner/${'a'.repeat(2_000)}`, 1)], ...links };

        expect(formatNotificationTitle(payload)).toBe('Repovio digest: 1 event');
        expect(formatNotificationMessage(payload)).toBe(`New: Issues 1\n\n1 more in Repovio: ${overviewUrl}`);
      },
    );

    it(
      'starts with new and completed entries per type and the open decisions',
      /** Verifies that it starts with new and completed entries per type and the open decisions. */ () => {
        const events = (
          [
            'ISSUE_OPENED',
            'ISSUE_REOPENED',
            'ISSUE_CLOSED',
            'PULL_REQUEST_OPENED',
            'PULL_REQUEST_MERGED',
            'PULL_REQUEST_CLOSED',
            'CODE_ALERT_OPENED',
            'SECRET_ALERT_OPENED',
            'DEPENDENCY_ALERT_RESOLVED',
            'WORKFLOW_RUN_FAILED',
          ] as const
        ).map(/** Projects each entry. */ (eventType) => ({ ...event('owner/a', 1), eventType }));

        expect(formatNotificationMessage({ events, ...links, openDecisions: 2 }).split('\n\n')[0]).toBe(
          [
            'New: Issues 2, Pull requests 1, Alerts 2',
            'Completed: Issues 1, Pull requests 2, Alerts 1',
            'Waiting for a decision: 2',
            `  ${overviewUrl}/inbox`,
          ].join('\n'),
        );
      },
    );

    it(
      'leaves the summary out when a digest contains nothing to count',
      /** Verifies that it leaves the summary out when a digest contains nothing to count. */ () => {
        const events = [{ ...event('owner/a', 1), eventType: 'WORKFLOW_RUN_FAILED' as const }];
        expect(formatNotificationMessage({ events, ...links })).toMatch(/^owner\/a \(GITHUB\)\n- WORKFLOW_RUN_FAILED/);
      },
    );
  },
);
