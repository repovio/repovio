import { jest } from '@jest/globals';
import { Logger } from '@nestjs/common';

import type { JobRunnerService } from '../../jobs/job-runner.service.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { BrowserPushService } from './browser-push.service.js';

const execFile = jest.fn();

jest.unstable_mockModule('node:child_process', /** Replaces the Apprise process. */ () => ({ execFile }));

const { AppriseNotificationAdapter } = await import('./apprise-notification.adapter.js');
const { NotificationDeliveryService } = await import('./notification-delivery.service.js');

describe(
  'failed Apprise deliveries',
  /** Groups scenarios for failed Apprise deliveries. */ () => {
    it.each([
      [
        'a rejected token',
        `Failed to send Telegram notification to 987654321: Unauthorized, error=401.`,
        'The notification service rejected the credentials (401).',
      ],
      ['an unknown failure', 'Something else happened.', 'Apprise notification delivery failed.'],
    ])(
      'stores and logs the same reason without a secret after %s',
      /** Verifies that it stores and logs the same reason without a secret after %s. */ async (
        _case,
        warning,
        reason,
      ) => {
        const url = 'tgram://123456789:SECRET-TOKEN/987654321';
        const output = `2026-12-30 22:00:00,000 - DEBUG - POST URL: ${url}\n2026-12-30 22:00:00,000 - WARNING - ${warning}\n`;
        /** Fail like Apprise with an output that contains the destination. */
        const fail = (...input: unknown[]) => {
          const callback = input.at(-1) as (error: Error) => void;
          callback(Object.assign(new Error(`Command failed: ${url}`), { code: 1, stderr: url, stdout: output }));
        };
        const run = execFile.mockImplementation(fail as never);
        const logs = (['log', 'warn', 'error', 'debug'] as const).map(
          /** Projects each entry. */ (level) =>
            jest
              .spyOn(Logger.prototype, level)
              .mockImplementation(/** Replaces the original behavior. */ () => undefined),
        );
        const prisma = {
          notificationDelivery: {
            findMany: jest.fn<() => Promise<unknown>>().mockResolvedValue([
              {
                attempts: [],
                createdAt: new Date('2026-12-30T22:00:00.000Z'),
                id: 'delivery-a',
                kind: 'TEST',
                notificationChannel: { enabled: true, encryptedUrl: 'encrypted', id: 'channel-a', type: 'TELEGRAM' },
              },
            ]),
            updateMany: jest.fn<(input: object) => Promise<unknown>>().mockResolvedValue(undefined),
          },
          notificationDeliveryAttempt: {
            createMany: jest.fn<(input: object) => Promise<unknown>>().mockResolvedValue(undefined),
          },
        };
        try {
          await new NotificationDeliveryService(
            prisma as unknown as PrismaService,
            {} as JobRunnerService,
            new AppriseNotificationAdapter({ decrypt: jest.fn(/** Returns the destination. */ () => url) } as never),
            {} as BrowserPushService,
          ).deliverPending(['delivery-a']);

          expect(run).toHaveBeenCalledTimes(1);
          expect(JSON.stringify(run.mock.calls[0]![1])).not.toContain('SECRET-TOKEN');
          const attempts = prisma.notificationDeliveryAttempt.createMany.mock.calls;
          const updates = prisma.notificationDelivery.updateMany.mock.calls;
          const messages = logs.flatMap(/** Projects and flattens each entry. */ (log) => log.mock.calls);
          expect(attempts).toEqual([[{ data: [expect.objectContaining({ error: reason })] }]]);
          expect(updates).toEqual([
            [expect.objectContaining({ data: expect.objectContaining({ finalError: reason }) })],
          ]);
          expect(messages).toEqual([[`Notification delivery delivery-a failed: ${reason}`]]);
          expect(JSON.stringify([attempts, updates, messages])).not.toMatch(/SECRET-TOKEN|tgram|987654321/);
        } finally {
          run.mockReset();
          logs.forEach(/** Handles each entry. */ (log) => log.mockRestore());
        }
      },
    );
  },
);
