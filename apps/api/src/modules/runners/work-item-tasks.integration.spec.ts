import { randomUUID } from 'node:crypto';

import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { ApiTokenPermission } from '@repovio/schemas';

import type { User, WorkItemState, WorkItemTaskKind } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { ApiFixture } from '../api-tokens/api-token.fixture.js';
import { ApiTokenService } from '../api-tokens/api-token.service.js';
import { UpdateRequestFixture } from '../update-requests/update-request.fixture.js';
import type { WorkItemTaskDto } from './work-item-task.dto.js';

const allKinds = ['LABEL'];

describe('work item tasks integration', /** Groups scenarios for work item tasks integration. */ () => {
  let api: ApiFixture;
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let fixture: UpdateRequestFixture;
  let baseUrl: string;
  let repositoryId: string;
  let admin: User;
  let runner: { id: string };
  let token: string;

  beforeAll(
    /** Prepares the shared state. */ async () => {
      api = await ApiFixture.start();
      app = api.app;
      await app.listen(0, '127.0.0.1');
      baseUrl = `${await app.getUrl()}/api/v1/runner/work-item-tasks`;
      prisma = api.db;
      fixture = new UpdateRequestFixture(prisma);
    },
  );
  beforeEach(
    /** Prepares the state of one test. */ async () => {
      await api.reset();
      repositoryId = (await fixture.createRepository('first', { labelsEnabledAt: new Date() })).id;
      admin = await fixture.createUser('admin', 'SYSTEM_ADMIN');
      await prisma.runnerRepository.deleteMany();
      runner = await prisma.runner.create({ data: { name: 'n8n', repositories: { create: { repositoryId } } } });
      token = await issueToken(['runner:labels']);
    },
  );
  afterAll(
    /** Releases the shared state. */ async () => {
      await api.stop();
    },
  );

  /** Create an API token for a runner. */
  async function issueToken(
    permissions: ApiTokenPermission[],
    runnerId = runner.id,
    repositoryIds: string[] = [],
  ): Promise<string> {
    const created = await app.get(ApiTokenService).create(admin, {
      allRepositories: repositoryIds.length === 0,
      name: 'Test',
      permissions,
      repositoryIds,
      runnerId,
    });
    return created.token;
  }

  /** Create an approved issue with one available task and return the item. */
  async function createTask(kind: WorkItemTaskKind, state: WorkItemState = 'APPROVED'): Promise<string> {
    const number = String((await prisma.issue.count()) + 1);
    const now = new Date();
    const issue = await prisma.issue.create({
      data: {
        number,
        providerCreatedAt: now,
        providerIssueId: number,
        providerUpdatedAt: now,
        repositoryId,
        state: 'OPEN',
        title: 'Title',
        url: `https://github.test/issues/${number}`,
      },
    });
    const item = await prisma.workItem.create({
      data: {
        decisions: { create: { fingerprint: 'a'.repeat(64), kind: 'APPROVE', userId: admin.id, username: 'admin' } },
        issueId: issue.id,
        kind: 'ISSUE',
        repositoryId,
        state,
        tasks: {
          create: {
            key: randomUUID(),
            kind,
            payload: kind === 'LABEL' ? { addLabel: 'repovio-approved' } : {},
          },
        },
      },
    });
    return item.id;
  }

  /** Send one runner request. */
  function send(path: string, body: object, bearer = token): Promise<Response> {
    return fetch(`${baseUrl}${path}`, {
      body: JSON.stringify(body),
      headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
      method: 'POST',
    });
  }

  /** Claim one task that must be available. */
  async function claim(kinds = allKinds): Promise<WorkItemTaskDto> {
    const response = await send('/claim', { kinds });
    expect(response.status).toBe(200);
    return (await response.json()) as WorkItemTaskDto;
  }

  /** Report a result for a claimed task and return the response status. */
  async function finish(task: WorkItemTaskDto, result: object, bearer = token): Promise<number> {
    return (await send(`/${task.id}/result`, { leaseId: task.leaseId, ...result }, bearer)).status;
  }

  /** Send a heartbeat for a claimed task and return the response status. */
  async function heartbeat(task: WorkItemTaskDto, bearer = token): Promise<number> {
    return (await send(`/${task.id}/heartbeat`, { leaseId: task.leaseId }, bearer)).status;
  }

  it('leases the oldest task of the requested kinds with data only', /** Verifies that it leases the oldest task of the requested kinds with data only. */ async () => {
    await createTask('PLAN');
    await createTask('LABEL');
    await createTask('LABEL');

    expect(await claim(['LABEL'])).toEqual({
      addLabel: 'repovio-approved',
      id: expect.any(String) as string,
      itemKind: 'ISSUE',
      kind: 'LABEL',
      leaseExpiresAt: expect.any(String) as string,
      leaseId: expect.any(String) as string,
      number: 2,
      removeLabel: null,
      repositoryId,
    });
  });

  it('never gives the same task to parallel claims', /** Verifies that it never gives the same task to parallel claims. */ async () => {
    for (let index = 0; index < 3; index += 1) await createTask('LABEL');

    const responses = await Promise.all(
      Array.from({ length: 8 }, /** Creates each entry. */ () => send('/claim', { kinds: ['LABEL'] })),
    );
    const ids = await Promise.all(
      responses
        .filter(/** Keeps matching entries. */ ({ status }) => status === 200)
        .map(/** Projects each entry. */ async (response) => ((await response.json()) as WorkItemTaskDto).id),
    );
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (let index = ids.length; index < 3; index += 1) await claim();
    expect((await send('/claim', { kinds: allKinds })).status).toBe(204);
    expect(await prisma.workItemTask.count({ where: { attempt: 1, status: 'LEASED' } })).toBe(3);
  });

  it('offers a task again after its lease expired', /** Verifies that it offers a task again after its lease expired. */ async () => {
    await createTask('LABEL');
    const first = await claim();
    expect(await heartbeat(first)).toBe(204);
    await prisma.workItemTask.updateMany({ data: { leaseExpiresAt: new Date(0) } });

    expect(await heartbeat(first)).toBe(409);
    expect(await finish(first, { outcome: 'SUCCEEDED' })).toBe(409);
    const second = await claim();
    expect(second.id).toBe(first.id);
    expect(second.leaseId).not.toBe(first.leaseId);
    expect(await finish(first, { outcome: 'SUCCEEDED' })).toBe(409);
    expect(await finish(second, { outcome: 'SUCCEEDED' })).toBe(204);
  });

  it('stores a repeated result once', /** Verifies that it stores a repeated result once. */ async () => {
    await createTask('LABEL');
    const task = await claim();
    const result = { errorCode: 'NOT_ALLOWED', outcome: 'FAILED' };

    expect(await finish(task, result)).toBe(204);
    const stored = await prisma.workItemTask.findUniqueOrThrow({ where: { id: task.id } });
    expect(stored).toMatchObject({ errorCode: 'NOT_ALLOWED', leaseExpiresAt: null, status: 'FAILED' });
    expect(await finish(task, result)).toBe(204);
    expect(await prisma.workItemTask.findUniqueOrThrow({ where: { id: task.id } })).toEqual(stored);
  });

  it('keeps the status of an item whose label could not be changed', /** Verifies that it keeps the status of an item whose label could not be changed. */ async () => {
    const id = await createTask('LABEL');
    expect(await finish(await claim(), { errorCode: 'NOT_ALLOWED', outcome: 'FAILED' })).toBe(204);
    expect(await prisma.workItem.findUnique({ where: { id } })).toMatchObject({ state: 'APPROVED' });
  });

  it.each([
    ['a free-form log', { errorCode: 'INTERNAL', log: 'secret', outcome: 'FAILED' }],
    ['an unknown error code', { errorCode: 'token abc', outcome: 'FAILED' }],
    ['a failure without a code', { outcome: 'FAILED' }],
    ['a success with a code', { errorCode: 'INTERNAL', outcome: 'SUCCEEDED' }],
  ])(
    'rejects %s',
    /** Verifies that it rejects %s. */ async (_, result) => {
      await createTask('LABEL');
      expect(await finish(await claim(), result)).toBe(400);
      expect(await prisma.workItemTask.count({ where: { status: 'LEASED' } })).toBe(1);
    },
  );

  it.each([{}, { kinds: [] }, { kinds: ['APPLY'] }, { kinds: ['LABEL'], repositoryId: randomUUID() }])(
    'rejects the claim %j',
    /** Verifies that it rejects the claim %j. */ async (body) => {
      expect((await send('/claim', body)).status).toBe(400);
    },
  );

  it('requires the permission for labels', /** Verifies that it requires the permission for labels. */ async () => {
    await createTask('LABEL');
    const task = await claim();
    const packages = await issueToken(['runner:packages']);

    expect((await send('/claim', { kinds: ['LABEL'] }, packages)).status).toBe(403);
    expect(await heartbeat(task, packages)).toBe(403);
    expect(await finish(task, { outcome: 'SUCCEEDED' }, packages)).toBe(403);
  });

  it('hides tasks of other runners and of repositories outside the token', /** Verifies that it hides tasks of other runners and of repositories outside the token. */ async () => {
    const second = await fixture.createRepository('second');
    const { runnerId: otherRunnerId } = await prisma.runnerRepository.update({
      data: {},
      where: { repositoryId: (await fixture.createRepository('third')).id },
    });
    await prisma.runnerRepository.update({ data: { runnerId: runner.id }, where: { repositoryId: second.id } });
    await createTask('LABEL');
    const task = await claim();
    await createTask('LABEL');

    for (const foreign of [
      await issueToken(['runner:labels'], otherRunnerId),
      await issueToken(['runner:labels'], runner.id, [second.id]),
    ]) {
      expect((await send('/claim', { kinds: ['LABEL'] }, foreign)).status).toBe(204);
      expect(await heartbeat(task, foreign)).toBe(404);
      expect(await finish(task, { outcome: 'SUCCEEDED' }, foreign)).toBe(404);
    }
    expect(await finish(task, { outcome: 'SUCCEEDED' })).toBe(204);
  });

  it('offers no task of a disabled repository', /** Verifies that it offers no task of a disabled repository. */ async () => {
    await createTask('LABEL');
    await prisma.repository.update({ data: { enabled: false }, where: { id: repositoryId } });
    expect((await send('/claim', { kinds: ['LABEL'] })).status).toBe(204);
  });
});
