import { randomUUID } from 'node:crypto';

import type { NestFastifyApplication } from '@nestjs/platform-fastify';

import type { Prisma, UpdateJobKind, User } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { ApiFixture } from '../api-tokens/api-token.fixture.js';
import { ApiTokenService } from '../api-tokens/api-token.service.js';
import { UpdateRequestFixture } from '../update-requests/update-request.fixture.js';
import type { RunnerJobDto } from './runner-job.dto.js';
import { RunnersService } from './runners.service.js';

const oldHead = 'b'.repeat(40);
const newHead = 'c'.repeat(40);

describe(
  'runner jobs integration',
  /** Groups scenarios for runner jobs integration. */ () => {
    let api: ApiFixture;
    let app: NestFastifyApplication;
    let prisma: PrismaService;
    let fixture: UpdateRequestFixture;
    let baseUrl: string;
    let repositoryId: string;
    let user: User;
    let userId: string;
    let token: string;

    beforeAll(
      /** Prepares the shared state. */ async () => {
        api = await ApiFixture.start();
        app = api.app;
        await app.listen(0, '127.0.0.1');
        baseUrl = `${await app.getUrl()}/api/v1/runner/jobs`;
        prisma = api.db;
        fixture = new UpdateRequestFixture(prisma);
      },
    );
    beforeEach(
      /** Prepares the state of one test. */ async () => {
        await api.reset();
        repositoryId = (await fixture.createRepository('first')).id;
        user = await fixture.createUser('admin', 'SYSTEM_ADMIN');
        userId = user.id;
        await prisma.runnerRepository.deleteMany();
        token = await createRunner('n8n', [repositoryId]);
        await prisma.runnerRepository.updateMany({ data: { repairRules: ['regenerate-lockfile', 'format'] } });
      },
    );
    afterAll(
      /** Releases the shared state. */ async () => {
        await api.stop();
      },
    );

    /** Create a runner and a token that permits all of its repositories. */
    async function createRunner(name: string, repositoryIds: string[]): Promise<string> {
      const runner = await prisma.runner.create({
        data: {
          name,
          repositories: { create: repositoryIds.map(/** Projects each entry. */ (id) => ({ repositoryId: id })) },
        },
      });
      const created = await app.get(ApiTokenService).create(user, {
        allRepositories: true,
        name,
        permissions: ['runner:packages'],
        repositoryIds: [],
        runnerId: runner.id,
      });
      return created.token;
    }

    /** Create a request with one available job. */
    async function createRequest(
      packageName: string,
      request: Partial<Prisma.UpdateRequestUncheckedCreateInput> = {},
      job: { headSha?: string; kind: UpdateJobKind; repairRule?: string } = { kind: 'APPLY' },
    ): Promise<string> {
      const update = await fixture.createPackageUpdate(repositoryId, packageName);
      const created = await prisma.updateRequest.create({
        data: {
          decisions: { create: { kind: 'APPLY', userId, username: 'admin' } },
          items: {
            create: {
              activePackageUpdateId: update.id,
              fromVersion: '1.0.0',
              manager: 'npm',
              manifest: 'package.json',
              packageName,
              packageUpdateId: update.id,
              toVersion: '1.0.1',
              updateType: 'PATCH',
            },
          },
          jobs: { create: job },
          repositoryId,
          updateType: 'PATCH',
          ...request,
        },
      });
      return created.id;
    }

    /** Send one runner request. */
    function send(path: string, body?: object, bearer = token): Promise<Response> {
      return fetch(`${baseUrl}${path}`, {
        body: JSON.stringify(body ?? {}),
        headers: { authorization: `Bearer ${bearer}`, 'content-type': 'application/json' },
        method: 'POST',
      });
    }

    /** Claim one job that must be available. */
    async function claim(): Promise<RunnerJobDto> {
      const response = await send('/claim');
      expect(response.status).toBe(200);
      return (await response.json()) as RunnerJobDto;
    }

    /** Report a result for a claimed job and return the response status. */
    async function finish(job: RunnerJobDto, result: object): Promise<number> {
      return (await send(`/${job.id}/result`, { leaseId: job.leaseId, ...result })).status;
    }

    it(
      'leases the oldest job with data only',
      /** Verifies that it leases the oldest job with data only. */ async () => {
        const id = await createRequest('alpha');
        await createRequest('beta');

        expect(await claim()).toEqual({
          branchName: `repovio/${id}`,
          codingProjectKey: null,
          expectedHeadSha: null,
          id: expect.any(String) as string,
          items: [
            {
              fromVersion: '1.0.0',
              manager: 'npm',
              manifest: 'package.json',
              packageName: 'alpha',
              toVersion: '1.0.1',
            },
          ],
          kind: 'APPLY',
          leaseExpiresAt: expect.any(String) as string,
          leaseId: expect.any(String) as string,
          pullRequestNumber: null,
          repairRule: null,
          repositoryId,
          timeLimitSeconds: null,
        });
      },
    );

    it(
      'never gives the same job to parallel claims',
      /** Verifies that it never gives the same job to parallel claims. */ async () => {
        await createRequest('alpha');
        await createRequest('beta');

        const responses = await Promise.all(Array.from({ length: 6 }, /** Creates each entry. */ () => send('/claim')));

        const jobs = await Promise.all(
          responses
            .filter(/** Keeps matching entries. */ ({ status }) => status === 200)
            .map(/** Projects each entry. */ async (response) => (await response.json()) as RunnerJobDto),
        );
        expect(jobs.length).toBeGreaterThan(0);
        expect(new Set(jobs.map(/** Projects each entry. */ ({ id }) => id)).size).toBe(jobs.length);
        if (jobs.length < 2) await claim();
        expect((await send('/claim')).status).toBe(204);
        expect(await prisma.updateJob.count({ where: { attempt: 1, status: 'LEASED' } })).toBe(2);
      },
    );

    it(
      'offers a job again after its lease expired and rejects the old lease',
      /** Verifies that it offers a job again after its lease expired and rejects the old lease. */ async () => {
        await createRequest('alpha');
        const first = await claim();
        expect((await send(`/${first.id}/heartbeat`, { leaseId: randomUUID() })).status).toBe(409);
        expect((await send(`/${first.id}/heartbeat`, { leaseId: first.leaseId })).status).toBe(204);
        await prisma.updateJob.updateMany({ data: { leaseExpiresAt: new Date(Date.now() - 1) } });

        expect((await send(`/${first.id}/heartbeat`, { leaseId: first.leaseId })).status).toBe(409);
        expect(await finish(first, { headSha: newHead, outcome: 'SUCCEEDED', pullRequestNumber: 7 })).toBe(409);
        const second = await claim();

        expect(second).toMatchObject({ branchName: first.branchName, id: first.id });
        expect(second.leaseId).not.toBe(first.leaseId);
        expect(await finish(first, { headSha: newHead, outcome: 'SUCCEEDED', pullRequestNumber: 7 })).toBe(409);
        expect(await finish(second, { headSha: newHead, outcome: 'SUCCEEDED', pullRequestNumber: 7 })).toBe(204);
      },
    );

    it(
      'stores a repeated result once',
      /** Verifies that it stores a repeated result once. */ async () => {
        const id = await createRequest('alpha');
        const job = await claim();
        const result = { errorCode: null, headSha: newHead, outcome: 'SUCCEEDED', pullRequestNumber: 7 };

        expect(await finish(job, result)).toBe(204);
        const stored = await prisma.updateRequest.findUniqueOrThrow({ where: { id } });
        expect(stored).toMatchObject({ headSha: newHead, pullRequestNumber: '7', state: 'CHECKING' });
        expect(await finish(job, result)).toBe(204);
        expect(await prisma.updateRequest.findUniqueOrThrow({ where: { id } })).toEqual(stored);
      },
    );

    it.each([
      ['a free-form log', { errorCode: 'INTERNAL', log: 'secret', outcome: 'FAILED' }],
      ['an unknown error code', { errorCode: 'token abc', outcome: 'FAILED' }],
      ['a failure without a code', { outcome: 'FAILED' }],
      ['a success without a pull request', { headSha: newHead, outcome: 'SUCCEEDED' }],
      ['a success without a commit', { outcome: 'SUCCEEDED', pullRequestNumber: 7 }],
    ])(
      'rejects %s',
      /** Verifies that it rejects %s. */ async (_, result) => {
        await createRequest('alpha');
        expect(await finish(await claim(), result)).toBe(400);
        expect(await prisma.updateJob.count({ where: { status: 'LEASED' } })).toBe(1);
      },
    );

    it.each([
      [{ outcome: 'NO_CHANGE' }, { cancelReason: 'VERSION_MISMATCH', state: 'CANCELLED' }],
      [
        { errorCode: 'VERSION_MISMATCH', outcome: 'FAILED' },
        { cancelReason: 'VERSION_MISMATCH', state: 'CANCELLED' },
      ],
      [
        { errorCode: 'NOT_ALLOWED', outcome: 'FAILED' },
        { cancelReason: null, state: 'NEEDS_HELP' },
      ],
    ])(
      'handles the APPLY result %j',
      /** Verifies that it handles the APPLY result %j. */ async (result, expected) => {
        const id = await createRequest('alpha');
        expect(await finish(await claim(), result)).toBe(204);
        expect(await prisma.updateRequest.findUniqueOrThrow({ where: { id } })).toMatchObject(expected);
      },
    );

    it(
      'runs each repair rule once',
      /** Verifies that it runs each repair rule once. */ async () => {
        const request = { headSha: oldHead, pullRequestNumber: '7', state: 'REPAIRING' as const };
        const id = await createRequest('alpha', request, {
          headSha: oldHead,
          kind: 'REPAIR',
          repairRule: 'regenerate-lockfile',
        });
        const first = await claim();
        expect(first).toMatchObject({
          expectedHeadSha: oldHead,
          pullRequestNumber: 7,
          repairRule: 'regenerate-lockfile',
        });
        expect(await finish(first, { outcome: 'NO_CHANGE' })).toBe(204);

        const second = await claim();
        expect(second).toMatchObject({ kind: 'REPAIR', repairRule: 'format' });
        expect(await finish(second, { errorCode: 'RULE_FAILED', outcome: 'FAILED' })).toBe(204);

        expect((await send('/claim')).status).toBe(204);
        expect((await prisma.updateRequest.findUniqueOrThrow({ where: { id } })).state).toBe('NEEDS_HELP');
      },
    );

    it(
      'checks the commit of a successful repair',
      /** Verifies that it checks the commit of a successful repair. */ async () => {
        const id = await createRequest(
          'alpha',
          { headSha: oldHead, pullRequestNumber: '7', state: 'REPAIRING' },
          { headSha: oldHead, kind: 'REPAIR', repairRule: 'format' },
        );
        expect(await finish(await claim(), { headSha: newHead, outcome: 'SUCCEEDED' })).toBe(204);
        expect(await prisma.updateRequest.findUniqueOrThrow({ where: { id } })).toMatchObject({
          headSha: newHead,
          state: 'CHECKING',
        });
      },
    );

    it.each([
      [{ outcome: 'SUCCEEDED' }, 'MERGING'],
      [{ errorCode: 'CHECKS_NOT_PASSED', outcome: 'FAILED' }, 'AWAITING_MERGE'],
      [{ errorCode: 'HEAD_CHANGED', outcome: 'FAILED' }, 'CHECKING'],
    ])(
      'moves a MERGE result %j to %s',
      /** Verifies that it moves a MERGE result %j to %s. */ async (result, state) => {
        const id = await createRequest(
          'alpha',
          { headSha: oldHead, pullRequestNumber: '7', state: 'MERGING' },
          { headSha: oldHead, kind: 'MERGE' },
        );
        expect(await finish(await claim(), result)).toBe(204);
        expect((await prisma.updateRequest.findUniqueOrThrow({ where: { id } })).state).toBe(state);
      },
    );

    /** Create a request whose AI repair is available. */
    async function createAiRepair(): Promise<string> {
      await prisma.repository.updateMany({ data: { aiTimeLimitMinutes: 20, codingProjectKey: 'first' } });
      return createRequest(
        'alpha',
        { aiAttempted: true, headSha: oldHead, pullRequestNumber: '7', state: 'AI_REPAIRING' },
        { headSha: oldHead, kind: 'AI_REPAIR' },
      );
    }

    it(
      'leases an AI repair once and only on request',
      /** Verifies that it leases an AI repair once and only on request. */ async () => {
        await createAiRepair();
        expect((await send('/claim')).status).toBe(204);
        expect((await send('/claim', { kinds: ['UNKNOWN'] })).status).toBe(400);

        const response = await send('/claim', { kinds: ['AI_REPAIR'] });
        expect(await response.json()).toMatchObject({
          codingProjectKey: 'first',
          expectedHeadSha: oldHead,
          kind: 'AI_REPAIR',
          pullRequestNumber: 7,
          timeLimitSeconds: 1200,
        });

        await prisma.updateJob.updateMany({ data: { leaseExpiresAt: new Date(0) } });
        expect((await send('/claim', { kinds: ['AI_REPAIR'] })).status).toBe(204);
      },
    );

    it(
      'names no project for an AI repair after the agent was changed',
      /** Verifies that it names no project for an AI repair after the agent was changed. */ async () => {
        await createAiRepair();
        await prisma.repository.updateMany({ data: { codingAgent: 'CODEX' } });
        expect(await (await send('/claim', { kinds: ['AI_REPAIR'] })).json()).toMatchObject({ codingProjectKey: null });
      },
    );

    it.each([
      [{ headSha: newHead, outcome: 'SUCCEEDED' }, 'CHECKING'],
      [{ errorCode: 'HEAD_CHANGED', outcome: 'FAILED' }, 'CHECKING'],
      [{ errorCode: 'TIME_LIMIT', outcome: 'FAILED' }, 'NEEDS_HELP'],
      [{ outcome: 'NO_CHANGE' }, 'NEEDS_HELP'],
    ])(
      'moves an AI_REPAIR result %j to %s',
      /** Verifies that it moves an AI_REPAIR result %j to %s. */ async (result, state) => {
        const id = await createAiRepair();
        const job = (await (await send('/claim', { kinds: ['AI_REPAIR'] })).json()) as RunnerJobDto;

        expect(await finish(job, result)).toBe(204);
        expect(await prisma.updateRequest.findUniqueOrThrow({ include: { jobs: true }, where: { id } })).toMatchObject({
          aiAttempted: true,
          jobs: [{ kind: 'AI_REPAIR' }],
          state,
        });
      },
    );

    it(
      'serves only assigned repositories that permit updates and have a valid approval',
      /** Verifies that it serves only assigned repositories that permit updates and have a valid approval. */ async () => {
        const id = await createRequest('alpha');
        const other = await createRunner('other', []);
        expect((await send('/claim', undefined, other)).status).toBe(204);
        await prisma.repository.updateMany({ data: { updatesEnabled: false } });
        expect((await send('/claim')).status).toBe(204);
        await prisma.repository.updateMany({ data: { updatesEnabled: true } });

        const job = await prisma.updateJob.findFirstOrThrow({ where: { updateRequestId: id } });
        const foreign = await send(
          `/${job.id}/result`,
          { errorCode: 'INTERNAL', leaseId: randomUUID(), outcome: 'FAILED' },
          other,
        );
        expect(foreign.status).toBe(404);

        const approver = await fixture.createUser('manager', 'MANAGER', [repositoryId]);
        await prisma.updateDecision.updateMany({ data: { userId: approver.id } });
        await prisma.user.update({ data: { role: 'VIEWER' }, where: { id: approver.id } });
        expect((await send('/claim')).status).toBe(204);
        expect(await prisma.updateRequest.findUniqueOrThrow({ where: { id } })).toMatchObject({
          cancelReason: 'ACCESS_LOST',
          state: 'CANCELLED',
        });
      },
    );

    it(
      'refuses the lease of a runner that lost the repository',
      /** Verifies that the work continues with the new runner after the lease has expired. */ async () => {
        await createRequest('alpha');
        const job = await claim();
        const other = await createRunner('other', []);
        const { id } = await prisma.runner.findFirstOrThrow({ where: { name: 'other' } });
        await api.app.get(RunnersService).assign(repositoryId, id);

        expect((await send(`/${job.id}/heartbeat`, { leaseId: job.leaseId })).status).toBe(409);
        expect(await finish(job, { headSha: newHead, outcome: 'SUCCEEDED', pullRequestNumber: 7 })).toBe(404);
        expect((await send('/claim')).status).toBe(204);
        expect((await send('/claim', undefined, other)).status).toBe(204);
        await prisma.updateJob.update({ data: { leaseExpiresAt: new Date(0) }, where: { id: job.id } });
        expect((await send('/claim')).status).toBe(204);
        expect(await (await send('/claim', undefined, other)).json()).toMatchObject({ id: job.id });
      },
    );

    it(
      'accepts an API token for package updates, limited to its repositories',
      /** Verifies that it accepts an API token for package updates, limited to its repositories. */ async () => {
        await createRequest('alpha');
        const second = (await fixture.createRepository('second')).id;
        const runner = await prisma.runner.findFirstOrThrow({ where: { name: 'n8n' } });
        await prisma.runnerRepository.updateMany({ data: { runnerId: runner.id }, where: { repositoryId: second } });
        const [covered, foreign, labels] = await Promise.all(
          (
            [
              ['runner:packages', repositoryId],
              ['runner:packages', second],
              ['runner:labels', repositoryId],
            ] as const
          ).map(
            /** Projects each entry. */ ([permission, id]) =>
              app.get(ApiTokenService).create(user, {
                allRepositories: false,
                name: 'n8n',
                permissions: [permission],
                repositoryIds: [id],
                runnerId: runner.id,
              }),
          ),
        );

        expect((await send('/claim', undefined, labels!.token)).status).toBe(403);
        expect((await send('/claim', undefined, foreign!.token)).status).toBe(204);
        const response = await send('/claim', undefined, covered!.token);
        expect(response.status).toBe(200);
        const job = (await response.json()) as RunnerJobDto;
        const lease = { leaseId: job.leaseId };
        expect((await send(`/${job.id}/heartbeat`, lease, foreign!.token)).status).toBe(409);
        expect((await send(`/${job.id}/heartbeat`, lease, covered!.token)).status).toBe(204);
        const result = { ...lease, errorCode: 'INTERNAL', outcome: 'FAILED' };
        expect((await send(`/${job.id}/result`, result, foreign!.token)).status).toBe(404);
        expect((await send(`/${job.id}/result`, result, covered!.token)).status).toBe(204);
      },
    );
  },
);
