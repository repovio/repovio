import { NotificationDeliveryDto, type DeliveryHistoryModel } from './notification-delivery.dto.js';

describe(
  'delivery requester identity',
  /** Verifies explicit safe projection of related User identities. */ () => {
    it(
      'maps names and excludes unselected private fields',
      /** Proves DTO mapping retains safe names without serializing raw User records. */ () => {
        const model = {
          id: 'delivery',
          kind: 'TEST',
          eventType: null,
          notificationChannelId: 'channel',
          notificationChannel: { id: 'channel', name: 'Synthetic', type: 'GOTIFY' },
          requestedBy: { id: 'viewer', username: 'viewer', firstName: 'Vera', lastName: null, passwordHash: 'secret' },
          status: 'PENDING',
          finalError: null,
          dueAt: null,
          nextAttemptAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          attempts: [],
        } as unknown as DeliveryHistoryModel;
        const response = NotificationDeliveryDto.fromModel(model);
        expect(response.requestedBy).toEqual({ id: 'viewer', username: 'viewer', firstName: 'Vera', lastName: null });
        expect(response.requestedByUsername).toBe('viewer');
        expect(JSON.stringify(response)).not.toContain('secret');
        expect(NotificationDeliveryDto.fromModel({ ...model, requestedBy: null }).requestedBy).toBeNull();
      },
    );

    it(
      'exposes the digest time and links entries of the inbox to Repovio',
      /** Verifies that it exposes the digest time and links entries of the inbox to Repovio. */ () => {
        const dueAt = new Date('2026-12-27T11:00:00.000Z');
        const model = {
          id: 'delivery',
          kind: 'EVENT',
          eventType: 'WORK_ITEM_ACTION_REQUIRED',
          notificationChannelId: 'channel',
          notificationChannel: { id: 'channel', name: 'Operations', type: 'NTFY' },
          issue: { id: 'issue', number: '42', title: 'Export', url: 'https://example.test/issues/42' },
          workItemId: 'item',
          status: 'PENDING',
          finalError: null,
          dueAt,
          nextAttemptAt: null,
          createdAt: dueAt,
          updatedAt: dueAt,
          attempts: [],
        } as unknown as DeliveryHistoryModel;
        expect(NotificationDeliveryDto.fromModel(model)).toMatchObject({
          dueAt: dueAt.toISOString(),
          subjectKind: 'ISSUE',
          subjectTitle: '#42 Export',
          subjectUrl: expect.stringMatching(/\/inbox\/item$/),
        });
      },
    );
  },
);
