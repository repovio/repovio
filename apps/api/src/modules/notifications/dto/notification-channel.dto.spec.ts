import { NotificationChannelDto, UpdateNotificationChannelDto } from './notification-channel.dto.js';

/** Return the names of invalid properties for one update payload. */
function invalidFields(input: object): string[] {
  const result = UpdateNotificationChannelDto.schema.safeParse(input);
  return result.success ? [] : result.error.issues.map(/** Projects each entry. */ ({ path }) => String(path[0]));
}

describe(
  'notification channel delivery settings',
  /** Groups scenarios for notification channel delivery settings. */ () => {
    it.each(['IMMEDIATE', 'HOURLY', 'DAILY'])(
      'accepts the %s delivery mode',
      /** Verifies that it accepts the %s delivery mode. */ (deliveryMode) => {
        expect(invalidFields({ deliveryMode })).toEqual([]);
      },
    );

    it(
      'accepts omitted settings and a disabled urgent threshold',
      /** Verifies that it accepts omitted settings and a disabled urgent threshold. */ () => {
        expect(invalidFields({})).toEqual([]);
        expect(invalidFields({ urgentSeverity: null })).toEqual([]);
        expect(invalidFields({ urgentSeverity: 'MEDIUM' })).toEqual([]);
      },
    );

    it(
      'rejects unknown modes, a null mode, and severities that are not selectable',
      /** Verifies that it rejects unknown modes, a null mode, and severities that are not selectable. */ () => {
        expect(invalidFields({ deliveryMode: 'WEEKLY' })).toEqual(['deliveryMode']);
        expect(invalidFields({ deliveryMode: null })).toEqual(['deliveryMode']);
        expect(invalidFields({ urgentSeverity: 'UNKNOWN' })).toEqual(['urgentSeverity']);
      },
    );

    it(
      'exposes the delivery settings without the encrypted destination',
      /** Verifies that it exposes the delivery settings without the encrypted destination. */ () => {
        const dto = NotificationChannelDto.fromModel(
          {
            createdAt: new Date(),
            deliveryMode: 'HOURLY',
            enabled: true,
            encryptedUrl: 'encrypted-url',
            eventSubscriptions: [],
            id: 'channel',
            name: 'Operations',
            recipients: [],
            requiresReconfiguration: false,
            type: 'TELEGRAM',
            updatedAt: new Date(),
            urgentSeverity: 'CRITICAL',
            urlScheme: 'tgram',
          },
          false,
        );
        expect(dto).toMatchObject({ deliveryMode: 'HOURLY', urgentSeverity: 'CRITICAL' });
        expect(JSON.stringify(dto)).not.toContain('encrypted-url');
      },
    );
  },
);
