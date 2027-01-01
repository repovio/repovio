import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ApiCreateRunnerSchema, ApiUpdateRunnerSchema } from './api/runners.js';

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
        assert.deepEqual(ApiUpdateRunnerSchema.parse({ repositoryIds: [] }), { repositoryIds: [] });
      },
    );

    it(
      'rejects incomplete, duplicate, and unknown values',
      /** Verifies strict input. */ () => {
        for (const invalid of [
          { name: 'Builder' },
          { name: ' ', repositoryIds: [] },
          { name: 'x'.repeat(101), repositoryIds: [] },
          { name: 'Builder', repositoryIds: [id, id] },
          { name: 'Builder', repositoryIds: ['first'] },
          { name: 'Builder', repositoryIds: [], tokenHash: 'x' },
        ])
          assert.equal(ApiCreateRunnerSchema.safeParse(invalid).success, false, JSON.stringify(invalid));
      },
    );
  },
);
