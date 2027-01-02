import { describe, expect, it } from 'vitest';
import type { RepositoryDetail } from '~/types/api/resources';
import {
  currentSyncError,
  earliestRetry,
  importEmptyMessage,
  importState,
  scheduledTime,
  type SyncStatusSource,
} from './sync-status';

const rateLimit = 'Provider rate limit reached.';
const network = 'Provider network request failed.';
const runAfter = '2027-01-01T12:00:00.000Z';
const holdEnd = '2027-01-01T12:30:00.000Z';

/** Build the job data of one state. */
function sync(
  status: SyncStatusSource['status'],
  lastError: string | null = null,
  rateLimitedUntil: string | null = null,
): SyncStatusSource {
  return { lastError, rateLimitedUntil, runAfter, status };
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
      'explains a hold with and without an error of the job',
      /** Checks that the hold wins over another error and sets the retry time. */ () => {
        for (const lastError of [null, rateLimit, network]) {
          expect(currentSyncError(sync('PENDING', lastError, holdEnd))).toBe('rateLimit');
          expect(earliestRetry(sync('PENDING', lastError, holdEnd))).toBe(holdEnd);
        }
      },
    );

    it(
      'uses the later of the scheduled time and the end of the hold',
      /** Checks both orders, different offsets, and missing times. */ () => {
        expect(scheduledTime({ rateLimitedUntil: holdEnd, runAfter })).toBe(holdEnd);
        expect(scheduledTime({ rateLimitedUntil: runAfter, runAfter: holdEnd })).toBe(holdEnd);
        expect(scheduledTime({ rateLimitedUntil: '2027-01-01T13:15:00.000+01:00', runAfter: holdEnd })).toBe(holdEnd);
        expect(scheduledTime({ rateLimitedUntil: null, runAfter })).toBe(runAfter);
        expect(scheduledTime({ rateLimitedUntil: null, runAfter: null })).toBeNull();
      },
    );

    it(
      'reports only synchronizations that import workflow runs',
      /** Checks every job state and a webhook for another scope. */ () => {
        expect(importState({ rateLimitedUntil: holdEnd, scopes: ['WORKFLOWS'], status: 'PENDING' })).toBe('paused');
        expect(importState({ rateLimitedUntil: null, scopes: ['WORKFLOWS'], status: 'PENDING' })).toBe('queued');
        expect(importState({ rateLimitedUntil: null, scopes: ['WORKFLOWS'], status: 'RUNNING' })).toBe('running');
        expect(importState({ rateLimitedUntil: null, scopes: ['WORKFLOWS'], status: 'FAILED' })).toBe('failed');
        expect(importState({ rateLimitedUntil: null, scopes: ['WORKFLOWS'], status: 'WARNING' })).toBeNull();
        expect(importState({ rateLimitedUntil: null, scopes: ['WORKFLOWS'], status: 'IDLE' })).toBeNull();
        expect(importState({ rateLimitedUntil: null, scopes: ['ISSUES'], status: 'RUNNING' })).toBeNull();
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
