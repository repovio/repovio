import { subject } from '@casl/ability';

import { CaslAbilityFactory } from './casl-ability.factory.js';
import { CaslAction } from './casl-action.js';
import { CaslSubject } from './casl-subject.js';

describe(
  'CaslAbilityFactory',
  /** Groups scenarios for CaslAbilityFactory. */ () => {
    const factory = new CaslAbilityFactory();
    const memberships = [
      { repositoryId: 'repository-a', role: 'VIEWER' as const },
      { repositoryId: 'repository-b', role: 'MANAGER' as const },
    ];

    it(
      'gives system administrators unrestricted access',
      /** Verifies gives system administrators unrestricted access. */ () => {
        const ability = factory.createForUser(
          { authProvider: 'LOCAL' as const, id: 'admin', role: 'SYSTEM_ADMIN', username: 'admin' },
          [],
        );

        expect(ability.can(CaslAction.Delete, CaslSubject.User)).toBe(true);
        expect(ability.can(CaslAction.Update, CaslSubject.ProviderAccount)).toBe(true);
      },
    );

    it(
      'limits viewers to reading repositories and runs they are assigned to',
      /** Verifies limits viewers to reading repositories and runs they are assigned to. */ () => {
        const ability = factory.createForUser(
          { authProvider: 'LOCAL' as const, id: 'viewer', role: 'VIEWER', username: 'viewer' },
          memberships,
        );

        expect(ability.can(CaslAction.Read, subject(CaslSubject.Repository, { id: 'repository-a' }))).toBe(true);
        expect(ability.can(CaslAction.Read, subject(CaslSubject.WorkflowRun, { repositoryId: 'repository-b' }))).toBe(
          true,
        );
        expect(ability.can(CaslAction.Read, CaslSubject.NotificationChannel)).toBe(true);
        expect(ability.can(CaslAction.Read, CaslSubject.NotificationDelivery)).toBe(false);
        expect(ability.can(CaslAction.Read, subject(CaslSubject.Repository, { id: 'repository-c' }))).toBe(false);
        expect(ability.can(CaslAction.Update, subject(CaslSubject.Repository, { id: 'repository-b' }))).toBe(false);
      },
    );

    it(
      'does not grant repository managers global notification administration',
      /** Verifies does not grant repository managers global notification administration. */ () => {
        const ability = factory.createForUser(
          { authProvider: 'LOCAL' as const, id: 'manager', role: 'MANAGER', username: 'manager' },
          memberships,
        );

        expect(ability.can(CaslAction.Update, subject(CaslSubject.Repository, { id: 'repository-b' }))).toBe(true);
        expect(ability.can(CaslAction.Update, CaslSubject.NotificationChannel)).toBe(false);
        expect(ability.can(CaslAction.Read, CaslSubject.NotificationDelivery)).toBe(false);
        expect(ability.can(CaslAction.Update, subject(CaslSubject.Repository, { id: 'repository-a' }))).toBe(false);
        expect(ability.can(CaslAction.Update, subject(CaslSubject.Repository, { id: 'repository-c' }))).toBe(false);
      },
    );

    it.each([
      ['repositories:read', [CaslSubject.Repository]],
      ['workflow-runs:read', [CaslSubject.WorkflowRun]],
      ['work-items:read', [CaslSubject.Issue, CaslSubject.PullRequest, CaslSubject.WorkItem]],
      ['security-alerts:read', [CaslSubject.SecurityAlert]],
      ['packages:read', [CaslSubject.PackageUpdate, CaslSubject.UpdateRequest]],
      ['runner:packages', []],
      ['runner:labels', []],
      ['runner:merge', []],
      ['runner:agent', []],
    ] as const)(
      'limits an API token with %s to its reads',
      /** Verifies that no permission opens another resource or a write. */ (permission, allowed) => {
        const ability = factory.createForApiToken([permission], ['repository-a'], ['repository-a']);
        for (const resource of Object.values(CaslSubject)) {
          expect(ability.can(CaslAction.Read, resource)).toBe((allowed as readonly CaslSubject[]).includes(resource));
          for (const action of [CaslAction.Create, CaslAction.Update, CaslAction.Delete, CaslAction.Manage])
            expect(ability.can(action, resource)).toBe(false);
        }
      },
    );

    it(
      'keeps the ability of an API token when memberships are loaded later',
      /** Verifies that neither memberships nor an administrator role widen a token. */ () => {
        const ability = factory.createForApiToken(['repositories:read', 'security-alerts:read'], ['repository-a'], []);
        const user = {
          apiToken: {
            ability,
            managedRepositoryIds: [],
            permissions: [],
            repositoryIds: ['repository-a'],
            runnerId: null,
          },
          authProvider: 'LOCAL' as const,
          id: 'owner',
          role: 'SYSTEM_ADMIN' as const,
          username: 'owner',
        };

        const resolved = factory.createForUser(user, memberships);
        expect(resolved).toBe(ability);
        expect(resolved.can(CaslAction.Read, subject(CaslSubject.Repository, { id: 'repository-a' }))).toBe(true);
        expect(resolved.can(CaslAction.Read, subject(CaslSubject.Repository, { id: 'repository-b' }))).toBe(false);
        expect(
          resolved.can(CaslAction.Read, subject(CaslSubject.SecurityAlert, { repositoryId: 'repository-a' })),
        ).toBe(false);
      },
    );
  },
);
