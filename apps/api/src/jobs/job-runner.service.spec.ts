import { jest } from '@jest/globals';

import type { SchemaState, SchemaStateService } from '../modules/health/schema-state.service.js';

jest.unstable_mockModule(
  new URL('../config/env.ts', import.meta.url).pathname,
  /** Enables scheduled work. */ () => ({ ENV: { SCHEDULER_ENABLED: true, isTest: false } }),
);
const { isJobExecutionEnabled, JobRunnerService } = await import('./job-runner.service.js');

describe(
  'isJobExecutionEnabled',
  /** Groups scenarios for isJobExecutionEnabled. */ () => {
    it(
      'disables jobs during tests even when scheduling is enabled',
      /** Verifies that it disables jobs during tests even when scheduling is enabled. */ () => {
        expect(isJobExecutionEnabled({ SCHEDULER_ENABLED: true, isTest: true })).toBe(false);
      },
    );

    it(
      'requires explicit scheduler enablement outside tests',
      /** Verifies that it requires explicit scheduler enablement outside tests. */ () => {
        expect(isJobExecutionEnabled({ SCHEDULER_ENABLED: false, isTest: false })).toBe(false);
        expect(isJobExecutionEnabled({ SCHEDULER_ENABLED: true, isTest: false })).toBe(true);
      },
    );
  },
);

describe(
  'JobRunnerService',
  /** Groups scenarios for JobRunnerService. */ () => {
    it.each<[SchemaState, number]>([
      ['ok', 1],
      ['unknown', 1],
      ['outdated', 0],
    ])(
      'with the schema state %s runs the job %i times',
      /** Verifies that it with the schema state %s runs the job %i times. */ async (state, runs) => {
        const jobs = new JobRunnerService({
          getState: /** Provides the state. */ async () => state,
        } as SchemaStateService);
        const callback = jest.fn(/** Replaces the original behavior. */ async () => undefined);

        await expect(jobs.run('test', callback)).resolves.toBe(runs === 1);

        expect(callback).toHaveBeenCalledTimes(runs);
      },
    );
  },
);
