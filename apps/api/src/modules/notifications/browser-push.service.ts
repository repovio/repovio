import { createHash } from 'node:crypto';

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as webPush from 'web-push';

import { ENV } from '../../config/env.js';
import type { BrowserPushSubscription } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CredentialEncryptionService } from '../../security/credential-encryption.service.js';
import type { RegisterBrowserPushSubscriptionDto } from './dto/browser-push.dto.js';
import { formatNotificationTitle, type NotificationContent } from './notification-channel-adapter.js';

/** Defines the browser push delivery result contract shared by its consumers. */ export interface BrowserPushDeliveryResult {
  delivered: boolean;
  error: string | null;
  recordAttempt: boolean;
  subscriptionId: string | null;
  targetId: string;
}

/** Manages current-user browser subscriptions and native Web Push delivery. */
@Injectable()
export class BrowserPushService {
  private readonly logger = new Logger(BrowserPushService.name);
  readonly available = Boolean(
    ENV.WEB_PUSH_VAPID_PUBLIC_KEY && ENV.WEB_PUSH_VAPID_PRIVATE_KEY && ENV.WEB_PUSH_VAPID_SUBJECT,
  );

  /**
   * Initialize BrowserPushService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param credentials - Service encrypting and decrypting persisted credentials.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly credentials: CredentialEncryptionService,
  ) {}

  /**
   * Return non-secret Web Push setup metadata for the current user.
   *
   * @param userId - Local user identifier targeted by the operation.
   * @returns Push availability, the non-secret public key, and the user subscription count.
   */
  async status(userId: string) {
    return {
      available: this.available,
      publicKey: this.available ? ENV.WEB_PUSH_VAPID_PUBLIC_KEY : null,
      subscriptionCount: await this.prisma.browserPushSubscription.count({ where: { userId } }),
    };
  }

  /**
   * Check whether a browser endpoint is enrolled under the authenticated User.
   *
   * @param userId Authenticated User whose enrollment may be inspected.
   * @param endpoint Browser push endpoint hashed for an ownership-scoped lookup.
   * @returns Enrollment state without revealing another User's identity or enrollment.
   */
  async enrolled(userId: string, endpoint: string): Promise<{ enrolled: boolean }> {
    const count = await this.prisma.browserPushSubscription.count({
      where: { endpointHash: this.hashEndpoint(endpoint), userId },
    });
    return { enrolled: count > 0 };
  }

  /**
   * Encrypt and upsert one PushSubscription under the authenticated user.
   *
   * @param userId - Local user identifier targeted by the operation.
   * @param input - Push endpoint and browser-generated authentication and encryption keys.
   * @returns A promise that resolves when the operation completes.
   * @throws BadRequestException - Browser push subscription keys are required.
   * @throws ForbiddenException - Browser push subscription belongs to another user.
   * @throws ServiceUnavailableException - Browser push is not configured.
   */
  async register(userId: string, input: RegisterBrowserPushSubscriptionDto): Promise<void> {
    this.assertAvailable();
    const auth = typeof input.keys.auth === 'string' ? input.keys.auth : '';
    const p256dh = typeof input.keys.p256dh === 'string' ? input.keys.p256dh : '';
    if (!auth || !p256dh) throw new BadRequestException('Browser push subscription keys are required.');
    const endpointHash = this.hashEndpoint(input.endpoint);
    const existing = await this.prisma.browserPushSubscription.findUnique({
      where: { endpointHash },
      select: { userId: true },
    });
    if (existing && existing.userId !== userId)
      throw new ForbiddenException('Browser push subscription belongs to another user.');
    const encryptedEndpoint = this.credentials.encrypt(input.endpoint);
    const encryptedAuth = this.credentials.encrypt(auth);
    const encryptedP256dh = this.credentials.encrypt(p256dh);
    await this.prisma.browserPushSubscription.upsert({
      where: { endpointHash },
      create: {
        endpointHash,
        encryptedEndpoint,
        encryptedAuth,
        encryptedP256dh,
        userId,
      },
      update: {
        encryptedEndpoint,
        encryptedAuth,
        encryptedP256dh,
      },
    });
  }

  /**
   * Remove one subscription only when it belongs to the authenticated user.
   *
   * @param userId - Local user identifier targeted by the operation.
   * @param endpoint - Push service endpoint identifying a browser subscription.
   * @returns A promise that resolves when the operation completes.
   */
  async remove(userId: string, endpoint: string): Promise<void> {
    await this.prisma.browserPushSubscription.deleteMany({
      where: { endpointHash: this.hashEndpoint(endpoint), userId },
    });
  }

  /**
   * Deliver to all current subscriptions, excluding devices already delivered for this delivery.
   *
   * @param userId - Local user identifier targeted by the operation.
   * @param payload - Notification content shared across delivery transports.
   * @param deliveredSubscriptionIds - Device subscriptions already delivered successfully and excluded from retries.
   * @param recipientPreviouslyAccepted Whether trusted persisted attempts already prove this recipient had an accepted device.
   * @returns Delivery outcomes for the remaining registered browser subscriptions.
   * @throws ServiceUnavailableException - No browser push subscriptions are registered.
   */
  async sendToUser(
    userId: string,
    payload: NotificationContent,
    deliveredSubscriptionIds: Set<string>,
    recipientPreviouslyAccepted = false,
  ): Promise<BrowserPushDeliveryResult[]> {
    this.assertAvailable();
    const subscriptions = await this.prisma.browserPushSubscription.findMany({ where: { userId } });
    if (subscriptions.length === 0) {
      if (recipientPreviouslyAccepted) return [];
      throw new ServiceUnavailableException('No browser push subscriptions are registered.');
    }
    const pending = subscriptions.filter(
      /** Exclude successes only after restricting subscriptions to the recipient. */ (subscription) =>
        !deliveredSubscriptionIds.has(subscription.id),
    );
    return Promise.all(
      pending.map(
        /** Projects each entry using `this.send(subscription, payload)`. */ (subscription) =>
          this.send(subscription, payload),
      ),
    );
  }

  /**
   * Send one browser notification and retire subscriptions rejected as expired by the push provider.
   *
   * Only the status or error code of a failure is logged and returned, because other details can contain the endpoint.
   *
   * @param subscription - Persisted browser subscription with encrypted endpoint and keys.
   * @param payload - Notification content shared across delivery transports.
   * @returns The per-subscription delivery outcome and whether an attempt should be recorded.
   */
  private async send(
    subscription: BrowserPushSubscription,
    payload: NotificationContent,
  ): Promise<BrowserPushDeliveryResult> {
    try {
      await webPush.sendNotification(
        {
          endpoint: this.credentials.decrypt(subscription.encryptedEndpoint),
          keys: {
            auth: this.credentials.decrypt(subscription.encryptedAuth),
            p256dh: this.credentials.decrypt(subscription.encryptedP256dh),
          },
        },
        JSON.stringify(
          'events' in payload
            ? {
                body: [
                  ...new Set(
                    payload.events.map(/** Names the repository of an event. */ ({ repository }) => repository),
                  ),
                ]
                  .slice(0, 5)
                  .join('\n'),
                title: formatNotificationTitle(payload),
                url: payload.overviewUrl,
              }
            : { body: `${payload.repository}\n${payload.subject}`, title: payload.eventType, url: payload.subjectUrl },
        ),
        {
          TTL: 60 * 60,
          vapidDetails: {
            privateKey: ENV.WEB_PUSH_VAPID_PRIVATE_KEY,
            publicKey: ENV.WEB_PUSH_VAPID_PUBLIC_KEY,
            subject: ENV.WEB_PUSH_VAPID_SUBJECT,
          },
        },
      );
      return {
        delivered: true,
        error: null,
        recordAttempt: true,
        subscriptionId: subscription.id,
        targetId: subscription.id,
      };
    } catch (error) {
      const status = error instanceof webPush.WebPushError ? error.statusCode : null;
      const reason = status === null ? this.describeError(error) : `status ${status}`;
      this.logger.warn(`Browser push for subscription ${subscription.id} failed with ${reason}.`);
      if (status === 404 || status === 410) {
        await this.prisma.browserPushSubscription.deleteMany({ where: { id: subscription.id } });
        return {
          delivered: false,
          error: 'Browser push subscription expired.',
          recordAttempt: true,
          subscriptionId: null,
          targetId: subscription.id,
        };
      }
      return {
        delivered: false,
        error: status === null ? 'Browser push delivery failed.' : `Browser push delivery failed (${status}).`,
        recordAttempt: true,
        subscriptionId: subscription.id,
        targetId: subscription.id,
      };
    }
  }

  /**
   * Name a failure without an answer of the push service by its code, such as ECONNREFUSED.
   *
   * @param error - Failure raised before the push service answered.
   * @returns The error code, or a general description without details of the failure.
   */
  private describeError(error: unknown): string {
    const code = error instanceof Error && 'code' in error ? error.code : null;
    return typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? `code ${code}` : 'an unexpected error';
  }

  /**
   * Require a complete VAPID configuration before using browser push.
   *
   * @returns No return value.
   * @throws ServiceUnavailableException - Browser push is not configured.
   */
  private assertAvailable(): void {
    if (!this.available) throw new ServiceUnavailableException('Browser push is not configured.');
  }

  /**
   * Hash a push endpoint for lookup without exposing the endpoint URL.
   *
   * @param endpoint - Push service endpoint identifying a browser subscription.
   * @returns The lowercase hexadecimal SHA-256 endpoint digest.
   */
  private hashEndpoint(endpoint: string): string {
    return createHash('sha256').update(endpoint).digest('hex');
  }
}
