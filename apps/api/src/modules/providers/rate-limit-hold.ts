import type { ProviderAccount, RepositorySyncRequest } from '../../generated/prisma/client.js';

/**
 * Determine until when a provider rate limit holds a queued repository synchronization.
 *
 * The hold belongs to the provider account, so it also affects repositories whose own request never failed.
 *
 * @param request - Queue request of the repository, if one exists.
 * @param account - Provider account whose rate-limit reset time applies to the repository.
 * @param now - Reference time for deterministic time-dependent calculations.
 * @returns The end of the hold, or null when the request is not pending or no hold is active.
 */
export function rateLimitHold(
  request: Pick<RepositorySyncRequest, 'status'> | null | undefined,
  account: Pick<ProviderAccount, 'rateLimitResetAt'> | null | undefined,
  now = new Date(),
): Date | null {
  const resetAt = account?.rateLimitResetAt;
  return request?.status === 'PENDING' && resetAt && resetAt > now ? resetAt : null;
}
