import { CaslAbilityFactory } from '../../casl/casl-ability.factory.js';
import { JobRunnerService } from '../../jobs/job-runner.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TestDatabaseService } from '../../prisma/test-database.service.js';
import type { CredentialEncryptionService } from '../../security/credential-encryption.service.js';
import { WorkflowFilterService } from '../repositories/workflow-filter.service.js';
import { AppriseDeliveryError } from './apprise-delivery-error.js';
import type { AppriseNotificationAdapter } from './apprise-notification.adapter.js';
import type { BrowserPushService } from './browser-push.service.js';
import { NotificationChannelUrlService } from './notification-channel-url.service.js';
import { NotificationDeliveryService } from './notification-delivery.service.js';
import { NotificationsService } from './notifications.service.js';
import { RecentNotificationsService } from './recent-notifications.service.js';

describe(
  'notification digest integration',
  /** Groups scenarios for notification digest integration. */ () => {
    const prisma = new PrismaService();
    const database = new TestDatabaseService(prisma);
    const send = jest.fn();
    const sendToUser = jest.fn();
    const browserPush = { sendToUser } as unknown as BrowserPushService;
    const deliveries = new NotificationDeliveryService(
      prisma,
      {} as JobRunnerService,
      { send } as unknown as AppriseNotificationAdapter,
      browserPush,
    );
    const notifications = new NotificationsService(
      prisma,
      {} as CredentialEncryptionService,
      new WorkflowFilterService(),
      deliveries,
      new NotificationChannelUrlService(),
      browserPush,
    );
    const repositoryIds: string[] = [];

    beforeAll(/** Prepares the shared state. */ async () => prisma.onModuleInit());
    beforeEach(
      /** Prepares the state of one test. */ async () => {
        await database.cleanup();
        send.mockReset().mockResolvedValue(undefined);
        sendToUser.mockReset();
        const account = await prisma.providerAccount.create({
          data: { displayName: 'GitHub', encryptedAccessToken: 'encrypted-token', providerType: 'GITHUB' },
        });
        repositoryIds.length = 0;
        for (const name of ['first', 'second']) {
          const repository = await prisma.repository.create({
            data: {
              name,
              owner: 'repovio',
              providerAccountId: account.id,
              providerRepositoryId: name,
              url: `https://github.test/repovio/${name}`,
            },
          });
          repositoryIds.push(repository.id);
        }
      },
    );
    afterAll(
      /** Releases the shared state. */ async () => {
        await database.cleanup();
        await prisma.$disconnect();
      },
    );

    /** Create an hourly channel subscribed to new issues and dependency alerts. */
    function createChannel(type: 'NTFY' | 'BROWSER_PUSH' = 'NTFY', userId?: string) {
      return prisma.notificationChannel.create({
        data: {
          deliveryMode: 'HOURLY',
          encryptedUrl: 'encrypted-url',
          eventSubscriptions: {
            create: [
              { eventType: 'ISSUE_OPENED', workflowPatterns: [] },
              { eventType: 'DEPENDENCY_ALERT_OPENED', workflowPatterns: [] },
            ],
          },
          name: type,
          type,
          ...(userId ? { recipients: { create: { userId } } } : {}),
        },
      });
    }

    /** Persist one issue and queue its notification. */
    async function openIssue(number: number): Promise<void> {
      const issue = await prisma.issue.create({
        data: {
          number: String(number),
          providerCreatedAt: new Date(),
          providerIssueId: String(number),
          providerUpdatedAt: new Date(),
          repositoryId: repositoryIds[number % 2]!,
          state: 'OPEN',
          title: `Issue ${number}`,
          url: `https://github.test/issues/${number}`,
        },
      });
      await notifications.emitIssueEvent('ISSUE_OPENED', issue);
    }

    /** Move every queued digest into the past. */
    async function makeDue(): Promise<void> {
      await prisma.notificationDelivery.updateMany({
        data: { dueAt: new Date(Date.now() - 1_000), nextAttemptAt: null },
        where: { digestId: { not: null } },
      });
    }

    it(
      'sends five events once in one message after the digest is due',
      /** Verifies that it sends five events once in one message after the digest is due. */ async () => {
        await createChannel();
        for (const number of [1, 2, 3, 4, 5]) await openIssue(number);
        await deliveries.deliverPending();
        expect(send).not.toHaveBeenCalled();

        await makeDue();
        await deliveries.deliverPending();
        await deliveries.deliverPending();

        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][1].events).toHaveLength(5);
        expect(await prisma.notificationDelivery.count({ where: { status: 'DELIVERED' } })).toBe(5);
        expect(await prisma.notificationDeliveryAttempt.count()).toBe(5);
      },
    );

    it(
      'counts the open decisions in the repositories of the channel',
      /** Verifies that it counts the open decisions in the repositories of the channel. */ async () => {
        const channel = await createChannel();
        for (const number of [1, 2, 3, 4]) await openIssue(number);
        for (const issue of await prisma.issue.findMany())
          await prisma.workItem.create({
            data: {
              issueId: issue.id,
              kind: 'ISSUE',
              repositoryId: issue.repositoryId,
              state: issue.number === '4' ? 'APPROVED' : 'NEW',
            },
          });
        await makeDue();
        await deliveries.deliverPending();
        expect(send.mock.calls[0][1].openDecisions).toBe(3);

        // With a filter in every subscription, other repositories do not count.
        for (const { id } of await prisma.notificationEventSubscription.findMany())
          await prisma.notificationEventSubscription.update({
            data: { repositories: { create: { repositoryId: repositoryIds[0]! } } },
            where: { id },
          });
        await openIssue(6);
        await makeDue();
        await deliveries.deliverPending();
        expect(send.mock.calls[1]).toEqual([
          expect.objectContaining({ id: channel.id }),
          expect.objectContaining({ openDecisions: 1 }),
        ]);
      },
    );

    it(
      'retries a failed digest as a whole and stops after its successful delivery',
      /** Verifies that it retries a failed digest as a whole and stops after its successful delivery. */ async () => {
        await createChannel();
        await openIssue(1);
        await openIssue(2);
        await makeDue();
        send.mockRejectedValueOnce(new AppriseDeliveryError());

        await deliveries.deliverPending();
        await deliveries.deliverPending();
        expect(send).toHaveBeenCalledTimes(1);
        expect(
          await prisma.notificationDelivery.count({ where: { status: 'PENDING', nextAttemptAt: { not: null } } }),
        ).toBe(2);

        await makeDue();
        await deliveries.deliverPending();
        await deliveries.deliverPending();
        expect(send).toHaveBeenCalledTimes(2);
        expect(send.mock.calls[1][1].events).toHaveLength(2);
        expect(await prisma.notificationDelivery.count({ where: { status: 'DELIVERED' } })).toBe(2);
      },
    );

    it(
      'delivers urgent alerts immediately and leaves them out of the digest',
      /** Verifies that it delivers urgent alerts immediately and leaves them out of the digest. */ async () => {
        await createChannel();
        await openIssue(1);
        const alert = await prisma.securityAlert.create({
          data: {
            identifiers: [],
            kind: 'DEPENDENCY',
            providerAlertId: '1',
            providerCreatedAt: new Date(),
            providerUpdatedAt: new Date(),
            providerUrl: 'https://github.test/alerts/1',
            repositoryId: repositoryIds[0]!,
            severity: 'CRITICAL',
            state: 'OPEN',
            title: 'Vulnerable package',
          },
        });

        await notifications.emitSecurityAlertEvent('DEPENDENCY_ALERT_OPENED', alert);
        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][1]).toMatchObject({ subject: 'Vulnerable package' });

        await makeDue();
        await deliveries.deliverPending();
        expect(send).toHaveBeenCalledTimes(2);
        expect(send.mock.calls[1][1].events).toEqual([expect.objectContaining({ subject: '#1 Issue 1' })]);
      },
    );

    it(
      'sends one browser message per device and retries only failed devices',
      /** Verifies that it sends one browser message per device and retries only failed devices. */ async () => {
        const user = await prisma.user.create({
          data: { passwordHash: 'hash', role: 'SYSTEM_ADMIN', username: 'admin' },
        });
        const [first, second] = await Promise.all(
          ['first', 'second'].map(
            /** Projects each entry. */ (name) =>
              prisma.browserPushSubscription.create({
                data: {
                  encryptedAuth: name,
                  encryptedEndpoint: name,
                  encryptedP256dh: name,
                  endpointHash: name.padEnd(64, '0'),
                  userId: user.id,
                },
              }),
          ),
        );
        await createChannel('BROWSER_PUSH', user.id);
        await openIssue(1);
        await openIssue(2);
        await makeDue();
        /** Describe the outcome for one device. */
        const result = (subscriptionId: string, delivered: boolean) => ({
          delivered,
          error: delivered ? null : 'Browser push delivery failed.',
          recordAttempt: true,
          subscriptionId,
        });
        sendToUser.mockResolvedValueOnce([result(first!.id, true), result(second!.id, false)]);
        await deliveries.deliverPending();

        await makeDue();
        sendToUser.mockResolvedValueOnce([result(second!.id, true)]);
        await deliveries.deliverPending();

        expect(sendToUser).toHaveBeenCalledTimes(2);
        expect(sendToUser.mock.calls[1][2]).toEqual(new Set([first!.id]));
        expect(await prisma.notificationDelivery.count({ where: { status: 'DELIVERED' } })).toBe(2);
      },
    );

    it(
      'attributes every event of a digest to its recipient and lists it in the personal notifications',
      /** Verifies that it attributes every event of a digest to its recipient and lists it in the personal notifications. */ async () => {
        const [user, other] = await Promise.all(
          ['member', 'other'].map(
            /** Projects each entry. */ (username) =>
              prisma.user.create({ data: { passwordHash: 'hash', role: 'VIEWER', username } }),
          ),
        );
        await prisma.repositoryMembership.create({
          data: { repositoryId: repositoryIds[0]!, role: 'VIEWER', userId: user!.id },
        });
        const personal = new RecentNotificationsService(prisma, new CaslAbilityFactory());
        const reader = { authProvider: 'LOCAL', id: user!.id, role: 'VIEWER', username: 'member' } as const;
        await createChannel('BROWSER_PUSH', user!.id);
        await openIssue(1);
        await openIssue(2);
        await openIssue(4);
        expect((await personal.recent(reader)).items).toEqual([]);

        await makeDue();
        sendToUser.mockResolvedValueOnce([
          { delivered: true, error: null, recordAttempt: true, subscriptionId: null, targetId: 'device' },
        ]);
        await deliveries.deliverPending();

        expect(await prisma.notificationDeliveryAttempt.count({ where: { recipientUserId: user!.id } })).toBe(3);
        const { items } = await personal.recent(reader);
        expect(items.map(/** Projects each entry. */ ({ subjectTitle }) => subjectTitle).sort()).toEqual([
          'Issue 2',
          'Issue 4',
        ]);
        expect(items.every(/** Checks one entry. */ ({ status }) => status === 'DELIVERED')).toBe(true);
        expect((await personal.recent({ ...reader, id: other!.id, username: 'other' })).items).toEqual([]);
      },
    );
  },
);
