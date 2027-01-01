import { describe, expect, it } from 'vitest';
import type { RepositoryDetail } from '~/types/api/resources';
import { currentSyncError, earliestRetry, importEmptyMessage, importState, type SyncStatusSource } from './sync-status';

const rateLimit = 'Provider rate limit reached.';
const network = 'Provider network request failed.';
const runAfter = '2027-01-01T12:00:00.000Z';

/** Build the job data of one state. */
function sync(status: SyncStatusSource['status'], lastError: string | null = null): SyncStatusSource {
  return { lastError, runAfter, status };
}

describe(
  'synchronization status',
  /** Verify which explanation applies to a job. */ () => {
    it(
      'hides an outdated rate-limit error only while the job is active',
      /** Checks that other errors remain visible. */ () => {
        expect(currentSyncError(sync('PENDING', rateLimit))).toBeNull();
        expect(currentSyncError(sync('RUNNING', rateLimit))).toBeNull();
        expect(currentSyncError(sync('FAILED', rateLimit))).toBe('rateLimit');
        expect(currentSyncError(sync('PENDING', network))).toBe('network');
        expect(currentSyncError(sync('IDLE'))).toBeNull();
      },
    );

    it(
      'names a retry time only for a job that waits after an error',
      /** Checks every other state. */ () => {
        expect(earliestRetry(sync('PENDING', network))).toBe(runAfter);
        expect(earliestRetry(sync('PENDING', rateLimit))).toBeNull();
        expect(earliestRetry(sync('PENDING'))).toBeNull();
        expect(earliestRetry(sync('RUNNING', network))).toBeNull();
        expect(earliestRetry(sync('FAILED', network))).toBeNull();
      },
    );

    it(
      'reports only synchronizations that import workflow runs',
      /** Checks every job state and a webhook for another scope. */ () => {
        expect(importState({ scopes: ['WORKFLOWS'], status: 'PENDING' })).toBe('queued');
        expect(importState({ scopes: ['WORKFLOWS'], status: 'RUNNING' })).toBe('running');
        expect(importState({ scopes: ['WORKFLOWS'], status: 'FAILED' })).toBe('failed');
        expect(importState({ scopes: ['WORKFLOWS'], status: 'WARNING' })).toBeNull();
        expect(importState({ scopes: ['WORKFLOWS'], status: 'IDLE' })).toBeNull();
        expect(importState({ scopes: ['ISSUES'], status: 'RUNNING' })).toBeNull();
      },
    );

    it.each([
      ['PENDING', null, 'workflowRuns.import.emptyActive'],
      ['RUNNING', runAfter, 'workflowRuns.import.emptyActive'],
      ['FAILED', null, 'workflowRuns.import.emptyNever'],
      ['IDLE', null, 'workflowRuns.import.emptyNever'],
      ['FAILED', runAfter, 'workflowRuns.empty'],
      ['IDLE', runAfter, 'workflowRuns.empty'],
    ] as const)(
      'explains an empty table for %s with the last import at %s',
      /** Checks that the normal empty text needs a successful import. */ (status, lastSyncAt, expected) => {
        const repository = { lastSyncAt, syncState: { scopes: ['WORKFLOWS'], status } } as unknown as RepositoryDetail;
        expect(importEmptyMessage(repository)).toBe(expected);
      },
    );
  },
);
