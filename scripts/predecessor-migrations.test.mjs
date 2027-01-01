import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { appliedByPredecessor, predecessorChecksums } from './predecessor-migrations.mjs';

const directory = fileURLToPath(import.meta.resolve('../apps/api/prisma/migrations/'));

for (const [name, checksum] of Object.entries(predecessorChecksums)) {
  test(
    `migration ${name} is unchanged`,
    /** Compare the file with the released version of the predecessor. */ () => {
      const content = readFileSync(`${directory}${name}/migration.sql`);
      assert.equal(createHash('sha256').update(content).digest('hex'), checksum);
    },
  );
}

test(
  'selects the 57 migrations of the predecessor',
  /** Check that later migrations do not count. */ () => {
    const names = readdirSync(directory, { withFileTypes: true })
      .filter(/** Keep directories. */ (entry) => entry.isDirectory())
      .map(/** Read the name. */ (entry) => entry.name);
    assert.equal(appliedByPredecessor([...names, '20991231000000_later']).length, 57);
  },
);
