import type { RepositoryDetail, RepositorySyncJob } from '~/types/api/resources';
import { syncErrorKind, type SyncErrorKind } from './sync-error';

/** Job data that explains the state of a synchronization. */
export type SyncStatusSource = Pick<RepositorySyncJob, 'lastError' | 'runAfter' | 'status'>;

/** State of a workflow-run import that needs an explanation. */
export type ImportState = 'queued' | 'running' | 'failed';

/** Return whether a job waits or runs. */
export function isSyncActive(status: RepositorySyncJob['status']): boolean {
  return status === 'PENDING' || status === 'RUNNING';
}

/** Return the error that still applies; an active job no longer waits for a rate limit that only its last error names. */
export function currentSyncError(sync: SyncStatusSource): SyncErrorKind | null {
  if (!sync.lastError) return null;
  const kind = syncErrorKind(sync.lastError);
  return kind === 'rateLimit' && isSyncActive(sync.status) ? null : kind;
}

/** Return the earliest time of the next attempt after an error, or null when no job waits for one. */
export function earliestRetry(sync: SyncStatusSource): string | null {
  return sync.status === 'PENDING' && currentSyncError(sync) ? sync.runAfter : null;
}

/** Return the import state of a synchronization that includes workflow runs. */
export function importState(sync: Pick<RepositorySyncJob, 'scopes' | 'status'>): ImportState | null {
  if (!sync.scopes.includes('WORKFLOWS')) return null;
  if (sync.status === 'PENDING') return 'queued';
  if (sync.status === 'RUNNING') return 'running';
  return sync.status === 'FAILED' ? 'failed' : null;
}

/** Select the text of an empty workflow-run table; only a successful import proves that there are no runs. */
export function importEmptyMessage(repository: Pick<RepositoryDetail, 'lastSyncAt' | 'syncState'> | undefined): string {
  const state = repository && importState(repository.syncState);
  if (state === 'queued' || state === 'running') return 'workflowRuns.import.emptyActive';
  return repository && !repository.lastSyncAt ? 'workflowRuns.import.emptyNever' : 'workflowRuns.empty';
}
