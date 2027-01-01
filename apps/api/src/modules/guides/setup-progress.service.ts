import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';
import { selectOrganizationWebhook } from '../organization-webhooks/organization-webhook-scope.js';
import type { SetupProgressDto } from './guides.dto.js';

/** Derives the progress of the first setup from existing records. */
@Injectable()
export class SetupProgressService {
  /**
   * Initialize SetupProgressService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Calculate which steps are finished, and which repository needs its webhook next.
   *
   * @returns The progress without any secret.
   */
  async get(): Promise<SetupProgressDto> {
    const [account, records] = await Promise.all([
      this.prisma.providerAccount.findFirst({ select: { id: true }, where: { enabled: true } }),
      this.prisma.repository.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          encryptedWebhookSecret: true,
          id: true,
          owner: true,
          providerAccount: {
            select: {
              githubInstallationState: true,
              organizationWebhooks: { select: { scope: true } },
              providerType: true,
            },
          },
          webhookDeliveries: { select: { id: true }, take: 1 },
        },
        where: { enabled: true },
      }),
    ]);
    const repositories = records.map(
      /** Reduces a repository to the state of its webhook. */ (record) => {
        const { githubInstallationState, organizationWebhooks, providerType } = record.providerAccount;
        // The GitHub App sends the events of its repositories without a webhook of their own.
        const usesApp = githubInstallationState === 'ACTIVE';
        return {
          configured:
            usesApp ||
            record.encryptedWebhookSecret !== null ||
            selectOrganizationWebhook(providerType, record.owner, organizationWebhooks) !== undefined,
          id: record.id,
          received: usesApp || record.webhookDeliveries.length > 0,
        };
      },
    );
    const target =
      repositories.find(/** Prefers a first delivery that is due. */ (item) => item.configured && !item.received) ??
      repositories.find(/** Continues with a missing webhook. */ (item) => !item.configured);
    return {
      providerAccount: account !== null,
      repository: repositories.length > 0,
      targetRepositoryId: target?.id ?? null,
      webhookConfigured: repositories.some(/** Finds a webhook. */ (item) => item.configured),
      webhookReceived: repositories.some(/** Finds a delivery. */ (item) => item.received),
    };
  }
}
