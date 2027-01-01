import { CaslAction } from './casl-action.js';
import { CaslSubject } from './casl-subject.js';

describe(
  'CASL authorization contract',
  /** Groups scenarios for CASL authorization contract. */ () => {
    it(
      'contains every planned protected Repovio resource',
      /** Verifies contains every planned protected Repovio resource. */ () => {
        expect(Object.values(CaslSubject)).toEqual([
          'all',
          'User',
          'UserGroup',
          'ProviderAccount',
          'Repository',
          'Runner',
          'WorkflowRun',
          'Issue',
          'PullRequest',
          'SecurityAlert',
          'PackageUpdate',
          'UpdateRequest',
          'WorkItem',
          'NotificationChannel',
          'NotificationDelivery',
          'Settings',
        ]);
        expect(CaslAction.Manage).toBe('manage');
      },
    );
  },
);
