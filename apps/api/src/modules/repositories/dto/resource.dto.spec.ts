import { Fields } from '@querry-kit/nest/core';
import type { ProviderAccount, Repository } from '../../../generated/prisma/client.js';
import { resourceFields } from '../../../util/resource-contract.js';
import { ProviderAccountDto, RepositoryDto, WorkflowRunDto, type WorkflowRunResourceModel } from './resource.dto.js';

describe(
  'resource DTO mappings',
  /** Groups scenarios for resource DTO mappings. */ () => {
    it(
      'never serializes encrypted provider access tokens',
      /** Verifies never serializes encrypted provider access tokens. */ () => {
        const dto = ProviderAccountDto.fromModel({
          id: 'account',
          providerType: 'GITHUB',
          displayName: 'GitHub',
          baseUrl: null,
          encryptedAccessToken: 'secret',
          enabled: true,
          lastSyncAt: null,
          lastSyncError: 'private detail',
          rateLimitResetAt: null,
          syncLeaseExpiresAt: null,
          syncLeaseToken: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        } as ProviderAccount);

        expect(dto).toEqual({
          authenticationMethod: 'TOKEN',
          oauthStatus: 'NONE',
          githubInstallationState: null,
          id: 'account',
          providerType: 'GITHUB',
          displayName: 'GitHub',
          baseUrl: null,
          enabled: true,
          lastSyncAt: null,
        });
        expect(dto).not.toHaveProperty('encryptedAccessToken');
      },
    );

    it(
      'allows Query Kit to project every provider-table field',
      /** Verifies allows Query Kit to project every provider-table field. */ () => {
        const schema = resourceFields(ProviderAccountDto);

        expect(schema).toEqual({
          authenticationMethod: true,
          oauthStatus: true,
          githubInstallationState: true,
          baseUrl: true,
          displayName: true,
          enabled: true,
          id: true,
          lastSyncAt: true,
          providerType: true,
        });
        expect(
          Fields.parseAndValidate(
            'id,displayName,providerType,baseUrl,enabled,lastSyncAt,authenticationMethod,githubInstallationState,oauthStatus',
            schema,
          ),
        ).toEqual(schema);
      },
    );

    it(
      'allows Query Kit to project every repository-table field',
      /** Verifies allows Query Kit to project every repository-table field. */ () => {
        const schema = resourceFields(RepositoryDto);

        expect(
          Fields.parseAndValidate(
            'id,name,owner,enabled,url,members,workflowRunCount,issueRetentionDays,pullRequestRetentionDays,workflowRunRetentionDays,lastSyncAt',
            schema,
          ),
        ).toEqual({
          enabled: true,
          id: true,
          issueRetentionDays: true,
          lastSyncAt: true,
          members: true,
          name: true,
          owner: true,
          pullRequestRetentionDays: true,
          url: true,
          workflowRunCount: true,
          workflowRunRetentionDays: true,
        });
      },
    );

    it(
      'maps the repository fields shown in the administration table',
      /** Verifies maps the repository fields shown in the administration table. */ () => {
        const dto = RepositoryDto.fromModel({
          id: 'repository',
          providerRepositoryId: '42',
          owner: 'repovio',
          name: 'repovio',
          url: 'https://example.test/repovio',
          enabled: true,
          updatesEnabled: false,
          labelsEnabledAt: null,
          agentTasksEnabledAt: null,
          agentTimeLimitMinutes: 120,
          mergesEnabledAt: null,
          codingAgent: 'OPENCODE',
          codingProjectKey: null,
          aiTimeLimitMinutes: 30,
          encryptedWebhookSecret: 'must-not-appear',
          lastSyncAt: null,
          issueRetentionDays: 14,
          pullRequestRetentionDays: 21,
          retainedRunDurationMs: 0n,
          workflowRunRetentionDays: 30,
          memberships: [
            {
              userId: 'user-1',
              user: {
                avatar: { updatedAt: '2026-09-12T10:00:00.000Z' },
                firstName: 'Vera',
                lastName: 'Viewer',
                username: 'viewer',
              },
            },
          ],
          providerAccountId: 'account',
          createdAt: new Date(),
          updatedAt: new Date(),
          _count: { workflowRuns: 12 },
        } as Repository);

        expect(dto).toEqual({
          id: 'repository',
          providerRepositoryId: '42',
          owner: 'repovio',
          name: 'repovio',
          url: 'https://example.test/repovio',
          enabled: true,
          updatesEnabled: false,
          labelsEnabledAt: null,
          agentTasksEnabledAt: null,
          agentTimeLimitMinutes: 120,
          mergesEnabledAt: null,
          codingAgent: 'OPENCODE',
          codingProjectKey: null,
          aiTimeLimitMinutes: 30,
          lastSyncAt: null,
          issueRetentionDays: 14,
          members: [
            {
              avatarSource: 'LOCAL',
              avatarUpdatedAt: '2026-09-12T10:00:00.000Z',
              firstName: 'Vera',
              lastName: 'Viewer',
              userId: 'user-1',
              username: 'viewer',
            },
          ],
          workflowRunRetentionDays: 30,
          providerAccountId: 'account',
          pullRequestRetentionDays: 21,
          workflowRunCount: 12,
        });
      },
    );

    it(
      'allows Query Kit to project every workflow-run table field',
      /** Verifies allows Query Kit to project every workflow-run table field. */ () => {
        const schema = resourceFields(WorkflowRunDto);

        expect(
          Fields.parseAndValidate(
            'id,url,workflowName,displayTitle,status,completedAt,durationMs,repositoryName,repositoryOwner,providerType,workflowLifecycleState,workflowLifecycleCheckedAt',
            schema,
          ),
        ).toEqual({
          completedAt: true,
          durationMs: true,
          displayTitle: true,
          id: true,
          providerType: true,
          repositoryName: true,
          repositoryOwner: true,
          status: true,
          url: true,
          workflowName: true,
          workflowLifecycleState: true,
          workflowLifecycleCheckedAt: true,
        });
      },
    );

    it.each(['QUEUED', 'RUNNING'] as const)(
      'hides stale final timing for stored %s runs',
      /** Verifies excludes raw provider statuses from public workflow runs. */ (status) => {
        const dto = WorkflowRunDto.fromModel({
          id: 'run',
          providerRunId: '1',
          workflowName: 'Build',
          workflow: { lifecycleState: 'REMOVED', lifecycleCheckedAt: new Date('2026-11-09T12:00:00Z') },
          displayTitle: 'Build on main',
          url: 'https://example.test/run',
          providerCreatedAt: new Date(),
          startedAt: null,
          completedAt: new Date(0),
          durationMs: 2_592_164_000n,
          status,
          rawStatus: 'in_progress',
          repositoryId: 'repo',
          repository: {
            name: 'repovio',
            owner: 'twaelde',
            providerAccount: { providerType: 'GITHUB' },
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        } as WorkflowRunResourceModel);

        expect(dto).not.toHaveProperty('rawStatus');
        expect(dto.status).toBe(status);
        expect(dto.completedAt).toBeNull();
        expect(dto).toMatchObject({
          displayTitle: 'Build on main',
          workflowLifecycleState: 'REMOVED',
          workflowLifecycleCheckedAt: '2026-11-09T12:00:00.000Z',
          durationMs: null,
          providerType: 'GITHUB',
          repositoryName: 'repovio',
          repositoryOwner: 'twaelde',
        });
      },
    );

    it(
      'excludes raw provider statuses from public workflow runs',
      /** Verifies excludes raw provider statuses from public workflow runs. */ () => {
        const dto = WorkflowRunDto.fromModel({
          id: 'run',
          providerRunId: '1',
          workflowName: 'Build',
          workflow: { lifecycleState: 'REMOVED', lifecycleCheckedAt: new Date('2026-11-09T12:00:00Z') },
          displayTitle: 'Build on main',
          url: 'https://example.test/run',
          providerCreatedAt: new Date(),
          startedAt: null,
          completedAt: null,
          durationMs: 2_592_164_000n,
          status: 'RUNNING',
          rawStatus: 'in_progress',
          repositoryId: 'repo',
          repository: {
            name: 'repovio',
            owner: 'twaelde',
            providerAccount: { providerType: 'GITHUB' },
          },
          createdAt: new Date(),
          updatedAt: new Date(),
        } as WorkflowRunResourceModel);

        expect(dto).not.toHaveProperty('rawStatus');
        expect(dto.status).toBe('RUNNING');
        expect(dto).toMatchObject({
          displayTitle: 'Build on main',
          workflowLifecycleState: 'REMOVED',
          workflowLifecycleCheckedAt: '2026-11-09T12:00:00.000Z',
          durationMs: null,
          providerType: 'GITHUB',
          repositoryName: 'repovio',
          repositoryOwner: 'twaelde',
        });
      },
    );
  },
);
