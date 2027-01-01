import { strict as assert } from 'node:assert';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { appliedByPredecessor } from './predecessor-migrations.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const apiImage = process.env.REPOVIO_TEST_API_IMAGE ?? 'repovio-api:local';
const database = 'repovio_upgrade_test';
const password = 'disposable-upgrade-fixture';

/** Execute Docker against task-created fixtures; fail on unsuccessful commands. */
function docker(args, input, env = {}) {
  const result = spawnSync('docker', args, {
    input,
    env: { ...process.env, ...env },
    maxBuffer: 32 * 1024 * 1024,
    timeout: 180_000,
  });
  assert.equal(result.error, undefined);
  assert.equal(result.status, 0, result.stderr?.toString());
  return result.stdout;
}

/** Run SQL only inside a fixture container created by this test. */
function sql(container, query, db = database) {
  return docker(['exec', container, 'psql', '-XAt', '-v', 'ON_ERROR_STOP=1', '-U', 'repovio', '-d', db, '-c', query])
    .toString()
    .trim();
}

/** Wait for the container's final PostgreSQL server, including completion of initialization scripts. */
async function ready(container) {
  for (let attempt = 0; attempt < 90; attempt++) {
    const result = spawnSync('docker', [
      'exec',
      container,
      'pg_isready',
      '-h',
      '127.0.0.1',
      '-U',
      'repovio',
      '-d',
      database,
    ]);
    if (result.status === 0) return;
    await setTimeout(500);
  }
  assert.fail(`PostgreSQL fixture did not become ready: ${container}`);
}

/** Apply the application's actual Prisma migration history, or the given one, through its production image. */
function migrate(network, container, migrations) {
  docker([
    'run',
    '--rm',
    '--network',
    network,
    '--env',
    `DATABASE_URL=postgresql://repovio:${password}@${container}:5432/${database}`,
    '--env',
    `SHADOW_DATABASE_URL=postgresql://repovio:${password}@${container}:5432/${database}_shadow`,
    ...(migrations ? ['--mount', `type=bind,src=${migrations},dst=/app/prisma/migrations,readonly`] : []),
    '--entrypoint',
    'node',
    apiImage,
    'node_modules/prisma/build/index.js',
    'migrate',
    'deploy',
    '--config',
    'prisma.config.ts',
  ]);
}

/** Snapshot every public table, including migration history, with deterministic row ordering. */
function snapshot(container) {
  const tables = sql(container, "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename").split(
    '\n',
  );
  return Object.fromEntries(
    tables.map(
      /** Projects each entry using `[ table, JSON.parse( sql( container, `SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text), '[]') FROM "${table.replaceAll('"', '""')}" AS t`, ), ), ]`. */ (
        table,
      ) => [
        table,
        JSON.parse(
          sql(
            container,
            `SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text), '[]') FROM "${table.replaceAll('"', '""')}" AS t`,
          ),
        ),
      ],
    ),
  );
}

/** Verify a fresh PostgreSQL 19 cluster and restoration from a supported older installation. */
async function verifyUpgrade(sourceMajor) {
  docker(['image', 'inspect', apiImage]);
  const compose = JSON.parse(
    docker(
      ['compose', '-f', resolve(root, 'compose.yml'), 'config', '--no-env-resolution', '--format', 'json'],
      undefined,
      { POSTGRES_DB: database, POSTGRES_USER: 'repovio', POSTGRES_PASSWORD: password },
    ),
  );
  const targetImage = compose.services.postgres.image;
  assert.equal(targetImage, 'postgres:19-alpine');
  assert.ok(
    compose.services.postgres.volumes.some(
      /** Checks whether any entry satisfies `volume.type === 'volume' && volume.target === '/var/lib/postgresql'`. */
      (volume) => volume.type === 'volume' && volume.target === '/var/lib/postgresql',
    ),
  );
  assert.deepEqual(compose.services.postgres.entrypoint, ['/bin/sh', '/usr/local/bin/repovio-postgres-entrypoint.sh']);
  assert.deepEqual(compose.services.postgres.command, ['postgres']);
  const prefix = `repovio-upgrade-${randomUUID()}`;
  const network = `${prefix}-network`;
  const source = `${prefix}-${sourceMajor}`;
  const target = `${prefix}-19`;
  const volumes = [];
  const containers = [];
  let networkCreated = false;
  try {
    docker(['network', 'create', '--label', 'repovio.fixture=postgres-upgrade', network]);
    networkCreated = true;
    for (const [container, major, destination] of [
      [source, sourceMajor, sourceMajor === 17 ? '/var/lib/postgresql/data' : '/var/lib/postgresql'],
      [target, 19, '/var/lib/postgresql'],
    ]) {
      const volume = `${container}-data`;
      docker(['volume', 'create', '--label', 'repovio.fixture=postgres-upgrade', volume]);
      volumes.push(volume);
      docker([
        'run',
        '--detach',
        '--name',
        container,
        '--network',
        network,
        '--label',
        'repovio.fixture=postgres-upgrade',
        '--env',
        'POSTGRES_USER=repovio',
        '--env',
        `POSTGRES_PASSWORD=${password}`,
        '--env',
        `POSTGRES_DB=${database}`,
        '--mount',
        `type=volume,src=${volume},dst=${destination}`,
        '--mount',
        `type=bind,src=${resolve(root, 'docker/postgres-init')},dst=/docker-entrypoint-initdb.d,readonly`,
        ...(major === 19
          ? [
              '--mount',
              `type=bind,src=${resolve(root, 'docker/postgres-entrypoint.sh')},dst=/usr/local/bin/repovio-postgres-entrypoint.sh,readonly`,
              '--entrypoint',
              '/bin/sh',
            ]
          : []),
        `postgres:${major}-alpine`,
        ...(major === 19 ? ['/usr/local/bin/repovio-postgres-entrypoint.sh', 'postgres'] : []),
      ]);
      containers.push(container);
      await ready(container);
      assert.equal(sql(container, `SELECT count(*) FROM pg_database WHERE datname = '${database}_shadow'`), '1');
      assert.equal(Math.floor(Number(sql(container, 'SHOW server_version_num')) / 10_000), major);
      migrate(network, container);
      assert.ok(Number(sql(container, 'SELECT count(*) FROM "_prisma_migrations"')) > 0);
    }
    assert.equal(sql(target, 'SHOW data_directory'), '/var/lib/postgresql/19/docker');
    const key = randomBytes(32);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update('synthetic-provider-token', 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const envelope = [iv, tag, encrypted]
      .map(/** Projects each entry using `value.toString('base64url')`. */ (value) => value.toString('base64url'))
      .join('.');
    sql(
      source,
      `
      INSERT INTO users (id, "updatedAt", username, "passwordHash", role) VALUES
        ('00000000-0000-0000-0000-000000000001', now(), 'upgrade-fixture', 'synthetic-fixture-hash', 'SYSTEM_ADMIN');
      INSERT INTO provider_accounts (id, "updatedAt", "providerType", "displayName", "encryptedAccessToken", enabled) VALUES
        ('00000000-0000-0000-0000-000000000002', now(), 'GITHUB', 'Upgrade fixture', '${envelope}', false);
      INSERT INTO repositories (id, "updatedAt", "providerRepositoryId", owner, name, url, "providerAccountId", "retainedRunDurationMs") VALUES
        ('00000000-0000-0000-0000-000000000003', now(), 'fixture', 'example', 'fixture', 'https://example.invalid',
         '00000000-0000-0000-0000-000000000002', 4000000000);
      INSERT INTO repository_memberships (id, "updatedAt", "userId", "repositoryId") VALUES
        ('00000000-0000-0000-0000-000000000004', now(), '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003');
      INSERT INTO notification_channels (id, "updatedAt", name, type, "encryptedUrl", "urlScheme") VALUES
        ('00000000-0000-0000-0000-000000000005', now(), 'Upgrade fixture', 'CUSTOM_APPRISE', '${envelope}', 'json');
      INSERT INTO notification_event_subscriptions (id, "updatedAt", "eventType", "workflowPatterns", "notificationChannelId") VALUES
        ('00000000-0000-0000-0000-000000000006', now(), 'WORKFLOW_RUN_FAILED', ARRAY['deploy-*', 'test-*'], '00000000-0000-0000-0000-000000000005');
    `,
    );
    const before = snapshot(source);
    const rejected = spawnSync(
      'docker',
      [
        'run',
        '--rm',
        '--mount',
        `type=volume,src=${source}-data,dst=/var/lib/postgresql,readonly`,
        '--mount',
        `type=bind,src=${resolve(root, 'docker/postgres-entrypoint.sh')},dst=/usr/local/bin/repovio-postgres-entrypoint.sh,readonly`,
        '--entrypoint',
        '/bin/sh',
        targetImage,
        '/usr/local/bin/repovio-postgres-entrypoint.sh',
        'postgres',
      ],
      { encoding: 'utf8', timeout: 30_000 },
    );
    assert.equal(rejected.status, 1);
    assert.match(rejected.stderr, /Incompatible PostgreSQL data directory/);
    assert.deepEqual(snapshot(source), before);
    const dump = docker([
      'run',
      '--rm',
      '--network',
      network,
      '--env',
      `PGPASSWORD=${password}`,
      targetImage,
      'pg_dump',
      '--host',
      source,
      '--username',
      'repovio',
      '--format=custom',
      '--no-owner',
      '--no-privileges',
      database,
    ]);
    sql(target, `DROP DATABASE ${database}`, 'postgres');
    sql(target, `CREATE DATABASE ${database}`, 'postgres');
    docker(
      [
        'exec',
        '--interactive',
        target,
        'pg_restore',
        '--exit-on-error',
        '--no-owner',
        '--no-privileges',
        '-U',
        'repovio',
        '-d',
        database,
      ],
      dump,
    );
    assert.deepEqual(snapshot(target), before);
    const restored = sql(target, 'SELECT "encryptedAccessToken" FROM provider_accounts');
    assert.equal(restored, envelope);
    const [restoredIv, restoredTag, restoredCiphertext] = restored
      .split('.')
      .map(
        /** Projects each entry using `Buffer.from(value, 'base64url')`. */ (value) => Buffer.from(value, 'base64url'),
      );
    const decipher = createDecipheriv('aes-256-gcm', key, restoredIv);
    decipher.setAuthTag(restoredTag);
    assert.equal(
      Buffer.concat([decipher.update(restoredCiphertext), decipher.final()]).toString(),
      'synthetic-provider-token',
    );
    migrate(network, target);
    assert.deepEqual(snapshot(target), before);
    docker(['restart', target]);
    await ready(target);
    assert.deepEqual(snapshot(target), before);
    sql(target, 'UPDATE users SET "firstName" = \'Post-upgrade write\'');
    assert.deepEqual(snapshot(source), before);
    assert.notDeepEqual(snapshot(target), before);
  } finally {
    for (const container of containers.reverse()) docker(['rm', '--force', container]);
    for (const volume of volumes.reverse()) docker(['volume', 'rm', volume]);
    if (networkCreated) docker(['network', 'rm', network]);
  }
}

for (const sourceMajor of [17, 18]) {
  test(
    `PostgreSQL ${sourceMajor} dump/restore into PostgreSQL 19 preserves application data and credentials`,
    { timeout: 300_000 },
    /** Run the upgrade scenario for this source version. */
    () => verifyUpgrade(sourceMajor),
  );
}

test(
  'a database of the predecessor keeps its data when the missing migrations run',
  { timeout: 300_000 },
  /** Apply the predecessor's migrations, store data, and continue with the complete history. */
  async () => {
    const prefix = `repovio-upgrade-${randomUUID()}`;
    const directory = join(root, 'apps/api/prisma/migrations');
    const migrations = mkdtempSync(join(tmpdir(), 'repovio-predecessor-'));
    let networkCreated = false;
    let containerCreated = false;
    try {
      for (const name of appliedByPredecessor(readdirSync(directory))) {
        cpSync(join(directory, name), join(migrations, name), { recursive: true });
      }
      docker(['network', 'create', '--label', 'repovio.fixture=postgres-upgrade', prefix]);
      networkCreated = true;
      docker([
        'run',
        '--detach',
        '--name',
        prefix,
        '--network',
        prefix,
        '--label',
        'repovio.fixture=postgres-upgrade',
        '--env',
        'POSTGRES_USER=repovio',
        '--env',
        `POSTGRES_PASSWORD=${password}`,
        '--env',
        `POSTGRES_DB=${database}`,
        'postgres:19-alpine',
      ]);
      containerCreated = true;
      await ready(prefix);
      migrate(prefix, prefix, migrations);
      const user = '00000000-0000-0000-0000-000000000001';
      const account = '00000000-0000-0000-0000-000000000002';
      const repository = '00000000-0000-0000-0000-000000000003';
      const channel = '00000000-0000-0000-0000-000000000004';
      const delivery = '00000000-0000-0000-0000-000000000005';
      const subscription = '00000000-0000-0000-0000-000000000006';
      sql(
        prefix,
        `
        INSERT INTO users (id, "updatedAt", username, "passwordHash", role) VALUES
          ('${user}', now(), 'upgrade-fixture', 'synthetic-fixture-hash', 'SYSTEM_ADMIN');
        INSERT INTO provider_accounts (id, "updatedAt", "providerType", "displayName", "encryptedAccessToken") VALUES
          ('${account}', now(), 'GITHUB', 'Upgrade fixture', 'synthetic-envelope');
        INSERT INTO repositories (id, "updatedAt", "providerRepositoryId", owner, name, url, "providerAccountId") VALUES
          ('${repository}', now(), 'fixture', 'example', 'fixture', 'https://example.invalid', '${account}');
        INSERT INTO notification_channels (id, "updatedAt", name, type) VALUES
          ('${channel}', now(), 'Upgrade fixture', 'BROWSER_PUSH');
        INSERT INTO browser_push_subscriptions
          (id, "updatedAt", "userId", "endpointHash", "encryptedEndpoint", "encryptedAuth", "encryptedP256dh") VALUES
          ('${subscription}', now(), '${user}', repeat('f', 64), 'synthetic', 'synthetic', 'synthetic');
        INSERT INTO notification_deliveries (id, "updatedAt", "notificationChannelId", "deduplicationKey", kind) VALUES
          ('${delivery}', now(), '${channel}', 'upgrade-fixture', 'TEST');
        INSERT INTO notification_delivery_attempts
          (id, attempt, "notificationChannelId", "notificationDeliveryId", "browserPushSubscriptionId") VALUES
          (gen_random_uuid(), 1, '${channel}', '${delivery}', '${subscription}');
      `,
      );
      const before = snapshot(prefix);
      migrate(prefix, prefix);
      const after = snapshot(prefix);
      const names = readdirSync(directory).filter(/** Keep migrations. */ (name) => /^\d{14}_/.test(name));
      assert.equal(after._prisma_migrations.length, names.length);
      delete before._prisma_migrations;
      for (const [table, rows] of Object.entries(before)) {
        assert.equal(after[table].length, rows.length, table);
        for (const row of rows) {
          const kept = after[table].find(/** Match by identifier. */ (candidate) => candidate.id === row.id);
          assert.deepEqual({ ...kept, ...row }, kept, table);
        }
      }
    } finally {
      if (containerCreated) docker(['rm', '--force', '--volumes', prefix]);
      if (networkCreated) docker(['network', 'rm', prefix]);
      rmSync(migrations, { force: true, recursive: true });
    }
  },
);
