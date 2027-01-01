import { RepositoryRefreshController } from './repository-refresh.controller.js';

describe(
  'RepositoryRefreshController',
  /** Groups scenarios for RepositoryRefreshController. */ () => {
    it(
      'returns refreshed repository metadata from the administrator service',
      /** Verifies returns refreshed repository metadata from the administrator service. */ async () => {
        const repository = {
          enabled: true,
          issueRetentionDays: null,
          pullRequestRetentionDays: null,
          id: 'repository-id',
          aiTimeLimitMinutes: 30,
          agentTasksEnabledAt: null,
          agentTimeLimitMinutes: 120,
          mergesEnabledAt: null,
          codingAgent: 'OPENCODE',
          codingProjectKey: null,
          updatesEnabled: false,
          labelsEnabledAt: null,
          lastSyncAt: null,
          name: 'renamed',
          owner: 'new-owner',
          providerAccountId: 'provider-id',
          providerRepositoryId: '42',
          url: 'https://example.test/new-owner/renamed',
          workflowRunRetentionDays: null,
        };
        const metadata = { refreshById: jest.fn().mockResolvedValue(repository) };
        const syncQueue = { enqueueRepositorySyncIfAvailable: jest.fn() };
        const controller = new RepositoryRefreshController(metadata as never, syncQueue as never);
        const user = { authProvider: 'LOCAL' as const, id: 'admin', role: 'SYSTEM_ADMIN' as const, username: 'admin' };

        await expect(controller.refresh({ user }, repository.id)).resolves.toMatchObject({
          id: repository.id,
          name: 'renamed',
          owner: 'new-owner',
        });
        expect(metadata.refreshById).toHaveBeenCalledWith(user, repository.id);
      },
    );

    it(
      'queues an immediate workflow synchronization for administrators',
      /** Verifies queues an immediate workflow synchronization for administrators. */ async () => {
        const metadata = { refreshById: jest.fn() };
        const syncQueue = { enqueueRepositorySyncIfAvailable: jest.fn().mockResolvedValue(true) };
        const controller = new RepositoryRefreshController(metadata as never, syncQueue as never);
        const user = { authProvider: 'LOCAL' as const, id: 'admin', role: 'SYSTEM_ADMIN' as const, username: 'admin' };

        await expect(controller.sync({ user }, 'repository-id')).resolves.toBeUndefined();
        expect(syncQueue.enqueueRepositorySyncIfAvailable).toHaveBeenCalledWith('repository-id');
      },
    );
  },
);
