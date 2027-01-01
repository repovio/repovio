import { rateLimitHold } from './rate-limit-hold.js';

describe(
  'rateLimitHold',
  /** Groups scenarios for rateLimitHold. */ () => {
    const now = new Date('2027-01-01T12:00:00.000Z');
    const future = new Date('2027-01-01T12:30:00.000Z');

    it.each([
      ['PENDING', future],
      ['RUNNING', null],
      ['FAILED', null],
      ['WARNING', null],
    ] as const)(
      'reports an active hold for a %s request only while it waits',
      /** Verifies that only a waiting request is held. */ (status, expected) => {
        expect(rateLimitHold({ status }, { rateLimitResetAt: future }, now)).toEqual(expected);
      },
    );

    it.each([
      ['has expired', new Date('2027-01-01T11:59:59.999Z')],
      ['ends now', now],
      ['does not exist', null],
    ])(
      'reports nothing when the hold %s',
      /** Verifies the boundary that the queue also uses to claim requests. */ (_case, rateLimitResetAt) => {
        expect(rateLimitHold({ status: 'PENDING' }, { rateLimitResetAt }, now)).toBeNull();
      },
    );

    it(
      'reports nothing without a request or account',
      /** Verifies idle repositories and models loaded without their account. */ () => {
        expect(rateLimitHold(null, { rateLimitResetAt: future }, now)).toBeNull();
        expect(rateLimitHold({ status: 'PENDING' }, undefined, now)).toBeNull();
      },
    );
  },
);
