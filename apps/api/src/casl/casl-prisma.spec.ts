import { CaslAbilityFactory } from './casl-ability.factory.js';
import { readableWhere } from './casl-prisma.js';
import { CaslSubject } from './casl-subject.js';

describe(
  'CASL Prisma integration',
  /** Groups scenarios for CASL Prisma integration. */ () => {
    it(
      'converts a repository ability into a database where restriction',
      /** Verifies converts a repository ability into a database where restriction. */ () => {
        const ability = new CaslAbilityFactory().createForUser(
          { authProvider: 'LOCAL' as const, id: 'viewer', role: 'VIEWER', username: 'viewer' },
          [{ repositoryId: 'repository-a', role: 'VIEWER' }],
        );

        expect(readableWhere(ability, CaslSubject.Repository)).toEqual({
          OR: [{ id: { in: ['repository-a'] } }],
        });
      },
    );

    it(
      'selects no records when no rule grants access',
      /** Verifies the restriction for a subject without rules. */ () => {
        const ability = new CaslAbilityFactory().createForUser(
          { authProvider: 'LOCAL' as const, id: 'viewer', role: 'VIEWER', username: 'viewer' },
          [{ repositoryId: 'repository-a', role: 'VIEWER' }],
        );

        expect(readableWhere(ability, CaslSubject.NotificationDelivery)).toEqual({ id: { in: [] } });
      },
    );
  },
);
