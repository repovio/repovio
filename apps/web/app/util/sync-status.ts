import type { RepositoryDetail, RepositorySyncJob } from '~/types/api/resources';
import { syncErrorKind, type SyncErrorKind } from './sync-error';

/** Job data that explains the state of a synchronization. */
export type SyncStatusSource = Pick<RepositorySyncJob, 'lastError' | 'rateLimitedUntil' | 'runAfter' | 'status'>;

/** State of a workflow-run import that needs an explanation. */
export type ImportState = 'paused' | 'queued' | 'running' | 'failed';

/** Return whether a job waits or runs. */
export function isSyncActive(status: RepositorySyncJob['status']): boolean {
  return status === 'PENDING' || status === 'RUNNING';
}

/**
 * Return the reason that still applies to a job.
 *
 * A rate-limit hold counts even without an error, because another repository of the provider account may have caused it.
 * Without a hold, the rate-limit error of an active job is outdated.
 */
export function currentSyncError(sync: SyncStatusSource): SyncErrorKind | null {
  if (sync.rateLimitedUntil) return 'rateLimit';
  if (!sync.lastError) return null;
  const kind = syncErrorKind(sync.lastError);
  return kind === 'rateLimit' && isSyncActive(sync.status) ? null : kind;
}

/** Return the time before which a job cannot start; a rate-limit hold can end after its scheduled time. */
export function scheduledTime(sync: Pick<SyncStatusSource, 'rateLimitedUntil' | 'runAfter'>): string | null {
  if (!sync.rateLimitedUntil || !sync.runAfter) return sync.rateLimitedUntil || sync.runAfter;
  return Date.parse(sync.rateLimitedUntil) > Date.parse(sync.runAfter) ? sync.rateLimitedUntil : sync.runAfter;
}

/** Return the earliest time of the next attempt, or null when no job waits after a limit or error. */
export function earliestRetry(sync: SyncStatusSource): string | null {
  return sync.status === 'PENDING' && currentSyncError(sync) ? scheduledTime(sync) : null;
}

/** Return the import state of a synchronization that includes workflow runs. */
export function importState(
  sync: Pick<RepositorySyncJob, 'rateLimitedUntil' | 'scopes' | 'status'>,
): ImportState | null {
  if (!sync.scopes.includes('WORKFLOWS')) return null;
  if (sync.status === 'PENDING') return sync.rateLimitedUntil ? 'paused' : 'queued';
  if (sync.status === 'RUNNING') return 'running';
  return sync.status === 'FAILED' ? 'failed' : null;
}

/** Select the text of an empty workflow-run table; only a successful import proves that there are no runs. */
export function importEmptyMessage(repository: Pick<RepositoryDetail, 'lastSyncAt' | 'syncState'> | undefined): string {
  const state = repository && importState(repository.syncState);
  if (state && state !== 'failed') return 'workflowRuns.import.emptyActive';
  return repository && !repository.lastSyncAt ? 'workflowRuns.import.emptyNever' : 'workflowRuns.empty';
}
