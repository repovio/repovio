import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ApiCreateApiTokenSchema } from './api/api-tokens.js';

const id = '30b7b20a-159a-42c7-a283-0246848d5ab3';
const input = { allRepositories: true, name: ' Script ', permissions: ['work-items:read'], repositoryIds: [] };

describe(
  'API token input',
  /** Groups scenarios for API token input. */ () => {
    it(
      'trims the name and accepts complete grants',
      /** Verifies valid scopes and runner bindings. */ () => {
        assert.equal(ApiCreateApiTokenSchema.parse(input).name, 'Script');
        for (const valid of [
          { allRepositories: false, repositoryIds: [id] },
          { expiresAt: '2030-01-01T00:00:00+02:00' },
          { expiresAt: null, runnerId: null },
          { permissions: ['runner:merge', 'work-items:read'], runnerId: id },
        ]) {
          assert.equal(ApiCreateApiTokenSchema.safeParse({ ...input, ...valid }).success, true, JSON.stringify(valid));
        }
      },
    );

    it(
      'rejects ambiguous scopes, unknown values, and incomplete runner grants',
      /** Verifies that no input is widened silently. */ () => {
        for (const invalid of [
          { name: '  ' },
          { name: 'x'.repeat(101) },
          { permissions: [] },
          { permissions: ['users:read'] },
          { permissions: ['work-items:read', 'work-items:read'] },
          { allRepositories: false },
          { allRepositories: 'true' },
          { repositoryIds: [id] },
          { allRepositories: false, repositoryIds: [id, id] },
          { expiresAt: '2030-01-01' },
          { permissions: ['runner:merge'] },
          { runnerId: id },
          { userId: id },
        ]) {
          assert.equal(
            ApiCreateApiTokenSchema.safeParse({ ...input, ...invalid }).success,
            false,
            JSON.stringify(invalid),
          );
        }
      },
    );
  },
);
