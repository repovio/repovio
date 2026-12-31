import type { Repository } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';

/** Repositories and accounts that the grouping tests refer to. */
interface GroupingFixtureIds {
  accounts: { forgejo: string; github: string };
  repositories: { alpha: string; beta: string; numeric: string };
}

/** Creates records with every kind of group value. */
export class GroupingFixture {
  /** Identifiers of the created records. */
  ids!: GroupingFixtureIds;

  /**
   * Initialize GroupingFixture with its required dependencies.
   *
   * @param prisma - Database client of the test database.
   */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create all records.
   *
   * @returns No return value.
   */
  async create(): Promise<void> {
    await this.createRepositories();
    await this.createJobs();
    await this.createWorkItems();
    await this.createUpdatesAndAlerts();
    await this.createNotifications();
  }

  /**
   * Create two provider accounts and three repositories.
   *
   * One owner looks like a number, so tests can prove that values keep their type.
   *
   * @returns No return value.
   */
  private async createRepositories(): Promise<void> {
    const [github, forgejo] = await Promise.all([
      this.prisma.providerAccount.create({
        data: { displayName: 'Zeta GitHub', encryptedAccessToken: 'encrypted-token', providerType: 'GITHUB' },
      }),
      this.prisma.providerAccount.create({
        data: { displayName: 'Home Forgejo', encryptedAccessToken: 'encrypted-token', providerType: 'FORGEJO' },
      }),
    ]);
    const [alpha, beta, numeric] = await Promise.all([
      this.createRepository('acme', 'alpha', github.id),
      this.createRepository('acme', 'beta', github.id, false),
      this.createRepository('2026', 'numeric', forgejo.id),
    ]);
    this.ids = {
      accounts: { forgejo: forgejo.id, github: github.id },
      repositories: { alpha: alpha.id, beta: beta.id, numeric: numeric.id },
    };
  }

  /**
   * Create synchronization jobs for some repositories.
   *
   * @returns No return value.
   */
  private async createJobs(): Promise<void> {
    const { alpha, beta } = this.ids.repositories;
    const requestedAt = new Date();
    await this.prisma.repositorySyncRequest.createMany({
      data: [
        { repositoryId: beta, requestedAt, runAfter: requestedAt, status: 'FAILED' },
        {
          repositoryId: alpha,
          requestedAt,
          runAfter: requestedAt,
          status: 'RUNNING',
        },
      ],
    });
  }

  /**
   * Create issues, pull requests, and workflow runs with and without optional values.
   *
   * Milestones and branches look like numbers or booleans, so tests can prove that values keep their type.
   *
   * @returns No return value.
   */
  private async createWorkItems(): Promise<void> {
    const { accounts, repositories } = this.ids;
    const actor = await this.prisma.providerActor.create({
      data: { providerAccountId: accounts.github, providerActorId: '1', username: 'octocat' },
    });
    const now = new Date();
    for (const [index, repositoryId] of Object.values(repositories).entries()) {
      const shared = {
        providerCreatedAt: now,
        providerUpdatedAt: now,
        repositoryId,
        url: `https://provider.test/items/${index}`,
      };
      for (const [number, milestone] of [
        ['1', '2026'],
        ['2', 'true'],
        ['3', null],
      ] as const)
        await this.prisma.issue.create({
          data: {
            ...shared,
            authorId: index === 0 && milestone ? actor.id : null,
            milestone,
            number,
            providerIssueId: number,
            state: number === '1' ? 'OPEN' : 'CLOSED',
            title: `Issue ${number}`,
          },
        });
      for (const [number, targetBranch] of [
        ['1', 'main'],
        ['2', '2026'],
      ] as const)
        await this.prisma.pullRequest.create({
          data: {
            ...shared,
            authorId: number === '1' ? actor.id : null,
            draft: number === '2',
            number,
            providerPullRequestId: number,
            sourceBranch: `feature-${number}`,
            state: number === '1' ? 'OPEN' : 'MERGED',
            targetBranch,
            title: `Pull request ${number}`,
            workflowStatus: number === '1' ? 'FAILED' : 'SUCCESS',
          },
        });
      const workflow = await this.prisma.workflow.create({
        data: { lastSeenAt: now, name: 'CI', providerWorkflowId: 'ci', repositoryId },
      });
      for (const [run, headBranch, status] of [
        ['1', 'true', 'FAILED'],
        ['2', 'true', 'SUCCESS'],
        ['3', '2026', 'FAILED'],
        ['4', null, 'FAILED'],
        ['5', 'main', 'QUEUED'],
      ] as const)
        await this.prisma.workflowRun.create({
          data: {
            awaitingApproval: run === '5',
            changeRequestState: run === '4' ? 'OPEN' : 'UNKNOWN',
            completedAt: run === '5' ? null : now,
            displayTitle: `Run ${run}`,
            event: headBranch ? 'push' : null,
            headBranch,
            providerCreatedAt: new Date(now.getTime() + Number(run)),
            providerRunId: run,
            repositoryId,
            scopeKey: `branch:${headBranch}`,
            status,
            url: `https://provider.test/runs/${run}`,
            workflowId: workflow.id,
            workflowName: 'CI',
          },
        });
    }
  }

  /**
   * Create package updates and security alerts of every kind.
   *
   * @returns No return value.
   */
  private async createUpdatesAndAlerts(): Promise<void> {
    const now = new Date();
    for (const repositoryId of Object.values(this.ids.repositories)) {
      for (const [packageName, updateType, fixesSecurityAlert] of [
        ['2026', 'MAJOR', true],
        ['alpha', 'PATCH', false],
        ['zeta', 'PATCH', true],
      ] as const)
        await this.prisma.packageUpdate.create({
          data: {
            currentVersion: '1.0.0',
            engineBranch: `renovate/${packageName}`,
            fixesSecurityAlert,
            manager: 'npm',
            manifest: 'package.json',
            newVersion: '2.0.0',
            packageName,
            repositoryId,
            updateType,
          },
        });
      for (const [kind, severity, values] of [
        ['DEPENDENCY', 'HIGH', { ecosystem: 'npm', packageName: '2026' }],
        ['CODE', 'LOW', { ruleId: 'true', tool: 'CodeQL' }],
        ['SECRET', 'CRITICAL', { secretType: 'token' }],
      ] as const)
        await this.prisma.securityAlert.create({
          data: {
            ...values,
            kind,
            providerAlertId: '1',
            providerCreatedAt: now,
            providerUpdatedAt: now,
            providerUrl: 'https://provider.test/alerts/1',
            repositoryId,
            severity,
            state: kind === 'SECRET' ? 'RESOLVED' : 'OPEN',
            title: `${kind} alert`,
          },
        });
    }
  }

  /**
   * Create notification channels with a credential and deliveries of an event and a test.
   *
   * @returns No return value.
   */
  private async createNotifications(): Promise<void> {
    const [mail, chat] = await Promise.all([
      this.prisma.notificationChannel.create({
        data: { encryptedUrl: 'encrypted-address', name: 'Mail', type: 'EMAIL' },
      }),
      this.prisma.notificationChannel.create({
        data: { deliveryMode: 'DAILY', enabled: false, encryptedUrl: 'encrypted-address', name: 'Chat' },
      }),
    ]);
    await this.prisma.notificationDelivery.createMany({
      data: [
        {
          deduplicationKey: 'event',
          eventType: 'WORKFLOW_RUN_FAILED',
          notificationChannelId: mail.id,
          repositoryId: this.ids.repositories.alpha,
          status: 'DELIVERED',
        },
        { deduplicationKey: 'test-1', kind: 'TEST', notificationChannelId: chat.id },
        { deduplicationKey: 'test-2', kind: 'TEST', notificationChannelId: mail.id },
      ],
    });
  }

  /**
   * Create one repository.
   *
   * @param owner - Owner on the provider.
   * @param name - Name on the provider.
   * @param providerAccountId - Account that tracks the repository.
   * @param enabled - Whether the repository is synchronized.
   * @returns The persisted repository.
   */
  private createRepository(
    owner: string,
    name: string,
    providerAccountId: string,
    enabled = true,
  ): Promise<Repository> {
    return this.prisma.repository.create({
      data: {
        enabled,
        name,
        owner,
        providerAccountId,
        providerRepositoryId: `${owner}-${name}`,
        url: `https://provider.test/${owner}/${name}`,
      },
    });
  }
}
