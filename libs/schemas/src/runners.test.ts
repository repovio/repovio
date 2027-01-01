import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ApiAssignRunnerSchema, ApiCreateRunnerSchema, ApiUpdateRunnerSchema } from './api/runners.js';

const id = '30b7b20a-159a-42c7-a283-0246848d5ab3';

describe(
  'Runner input',
  /** Groups scenarios for runner input. */ () => {
    it(
      'trims names and permits partial changes',
      /** Verifies complete and partial input. */ () => {
        assert.deepEqual(ApiCreateRunnerSchema.parse({ name: ' Builder ', repositoryIds: [id] }), {
          name: 'Builder',
          repositoryIds: [id],
        });
        assert.deepEqual(ApiCreateRunnerSchema.parse({ name: 'Builder' }), { name: 'Builder', repositoryIds: [] });
        assert.deepEqual(ApiUpdateRunnerSchema.parse({ name: 'Builder' }), { name: 'Builder' });
        assert.deepEqual(ApiUpdateRunnerSchema.parse({ repositoryIds: [] }), { repositoryIds: [] });
      },
    );

    it(
      'rejects incomplete, duplicate, and unknown values',
      /** Verifies strict input. */ () => {
        for (const invalid of [
          {},
          { name: ' ', repositoryIds: [] },
          { name: 'x'.repeat(101), repositoryIds: [] },
          { name: 'Builder', repositoryIds: [id, id] },
          { name: 'Builder', repositoryIds: ['first'] },
          { name: 'Builder', repositoryIds: [], tokenHash: 'x' },
        ])
          assert.equal(ApiCreateRunnerSchema.safeParse(invalid).success, false, JSON.stringify(invalid));
      },
    );

    it(
      'requires an explicit runner or null for an assignment',
      /** Verifies that an empty body never clears an assignment. */ () => {
        for (const runnerId of [id, null]) assert.deepEqual(ApiAssignRunnerSchema.parse({ runnerId }), { runnerId });
        for (const invalid of [{}, { runnerId: '' }, { runnerId: 'first' }, { repositoryId: id, runnerId: id }])
          assert.equal(ApiAssignRunnerSchema.safeParse(invalid).success, false, JSON.stringify(invalid));
      },
    );
  },
);
