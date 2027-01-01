import { describe, expect, it } from 'vitest';

import { applicationSettingsSchema, type StatusLabels } from '../types/api/resources';

import { findStatusLabelProblem } from './status-labels';

const names: StatusLabels = {
  APPROVED: 'repovio-approved',
  DONE: 'repovio-done',
  FAILED: 'repovio-failed',
  IN_PROGRESS: 'repovio-in-progress',
  IN_REVIEW: 'repovio-in-review',
  NEW: '',
  PLANNED: 'repovio-planned',
  REJECTED: 'repovio-rejected',
};

describe(
  'findStatusLabelProblem',
  /** Groups scenarios for findStatusLabelProblem. */ () => {
    it.each([
      [{}, undefined],
      [{ APPROVED: '', NEW: '' }, undefined],
      [{ APPROVED: 'a'.repeat(50) }, undefined],
      [{ APPROVED: 'a'.repeat(51) }, 'length'],
      [{ APPROVED: 'one,two' }, 'comma'],
      [{ APPROVED: ' REPOVIO-DONE ' }, 'duplicate'],
    ] satisfies Array<[Partial<StatusLabels>, string | undefined]>)(
      'checks %j',
      /** Verifies that it checks %j. */ (changes, problem) => {
        const statusLabels = { ...names, ...changes };
        expect(findStatusLabelProblem(statusLabels, 'APPROVED')).toBe(problem);
        expect(applicationSettingsSchema.shape.statusLabels.safeParse(statusLabels).success).toBe(
          problem === undefined,
        );
      },
    );
  },
);
