import type { NestFastifyApplication } from '@nestjs/platform-fastify';

import type { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { ApiFixture } from '../api-tokens/api-token.fixture.js';
import { ApiTokenService } from '../api-tokens/api-token.service.js';
import { AuthService } from '../auth/auth.service.js';
import type { WorkItemTaskDto } from '../runners/work-item-task.dto.js';
import { UpdateRequestFixture } from '../update-requests/update-request.fixture.js';
import { WorkItemProgressService } from './work-item-progress.service.js';
import type { WorkItemDetailDto } from './work-item.dto.js';

const issueUrl = 'https://github.test/repovio/first/issues/12';

describe(
  'agent tasks integration',
  /** Groups scenarios for agent tasks integration. */ () => {
    let api: ApiFixture;
    let app: NestFastifyApplication;
    let prisma: PrismaService;
    let baseUrl: string;
    let repositoryId: string;
    let id: string;
    let managerToken: string;
    let runnerToken: string;

    beforeAll(
      /** Prepares the shared state. */ async () => {
        api = await ApiFixture.start();
        app = api.app;
        await app.listen(0, '127.0.0.1');
        baseUrl = `${await app.getUrl()}/api/v1`;
        prisma = api.db;
      },
    );
    beforeEach(
      /** Prepares the state of one test. */ async () => {
        await api.reset();
        const fixture = new UpdateRequestFixture(prisma);
        const repository = await fixture.createRepository('first', {
          agentTasksEnabledAt: new Date(),
          agentTimeLimitMinutes: 90,
          codingProjectKey: 'project',
        });
        repositoryId = repository.id;
        const manager = await fixture.createUser('manager', 'MANAGER', [repositoryId]);
        managerToken = (await app.get(AuthService).createSession(manager.id)).accessToken;
        await prisma.runnerRepository.deleteMany();
        const runner = await prisma.runner.create({
          data: { name: 'n8n', repositories: { create: { repositoryId } } },
        });
        const admin = await fixture.createUser('admin', 'SYSTEM_ADMIN');
        runnerToken = (
          await app.get(ApiTokenService).create(admin, {
            allRepositories: true,
            name: 'Test',
            permissions: ['runner:agent'],
            repositoryIds: [],
            runnerId: runner.id,
          })
        ).token;
        const now = new Date();
        const issue = await prisma.issue.create({
          data: {
            body: 'Export with {{branch}}.',
            number: '12',
            providerCreatedAt: now,
            providerIssueId: '12',
            providerUpdatedAt: now,
            repositoryId,
            state: 'OPEN',
            title: 'Export orders',
            url: issueUrl,
          },
        });
        id = (await prisma.workItem.create({ data: { issueId: issue.id, kind: 'ISSUE', repositoryId } })).id;
      },
    );
    afterAll(
      /** Releases the shared state. */ async () => {
        await api.stop();
      },
    );

    /** Send one request and return its status and body. */
    async function send<T>(token: string, path: string, body?: object): Promise<{ body: T; status: number }> {
      const response = await fetch(`${baseUrl}${path}`, {
        body: body && JSON.stringify(body),
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        method: body ? 'POST' : 'GET',
      });
      const text = await response.text();
      return { body: (text ? JSON.parse(text) : null) as T, status: response.status };
    }

    /** Read the entry like the manager. */
    const read = async () => (await send<WorkItemDetailDto>(managerToken, `/work-items/${id}`)).body;

    /** Decide about the displayed content. */
    async function decide(kind: string, comment?: string) {
      const { fingerprint } = await read();
      return send<WorkItemDetailDto>(managerToken, `/work-items/${id}/decisions`, { comment, fingerprint, kind });
    }

    /** Lease the available task, or return null. */
    async function claim(): Promise<WorkItemTaskDto | null> {
      return (await send<WorkItemTaskDto | null>(runnerToken, '/runner/work-item-tasks/claim', { kinds: ['PLAN'] }))
        .body;
    }

    /** Report a result and return the response status. */
    async function finish(task: WorkItemTaskDto, result: object = {}): Promise<number> {
      const complete = {
        headSha: 'b'.repeat(40),
        leaseId: task.leaseId,
        outcome: 'SUCCEEDED',
        plan: { body: '## Plan', commentUrl: `${issueUrl}#issuecomment-1` },
        session: { agent: 'OPENCODE', id: 'ses_1' },
        ...result,
      };
      return (await send(runnerToken, `/runner/work-item-tasks/${task.id}/result`, complete)).status;
    }

    /** Change the settings of the repository. */
    const updateRepository = (data: Prisma.RepositoryUpdateInput) =>
      prisma.repository.update({ data, where: { id: repositoryId } });

    it(
      'asks for a plan with the approved text and shows the result',
      /** Verifies that it asks for a plan with the approved text and shows the result. */ async () => {
        expect(await read()).toMatchObject({
          approvalBlocker: null,
          plans: [],
          plansAfterApproval: true,
          session: null,
        });
        const approved = await decide('APPROVE');
        expect(approved.body).toMatchObject({ agentTaskStatus: 'AVAILABLE', state: 'APPROVED' });

        const task = (await claim())!;
        const { id: decisionId } = await prisma.workItemDecision.findFirstOrThrow();
        const branchName = `repovio/issue-12-${decisionId.slice(0, 8)}`;
        expect(task).toMatchObject({
          branchName,
          codingAgent: 'OPENCODE',
          codingProjectKey: 'project',
          expectedHeadSha: null,
          number: 12,
          planBody: null,
          revision: 1,
          sessionId: null,
          timeLimitSeconds: 5_400,
          workItemId: id,
        });
        expect(task.prompt).toContain('issue #12 in repovio/first');
        expect(task.prompt).toContain(`You are on the branch ${branchName}`);
        expect(task.prompt).toMatch(/<(issue-text-[0-9a-f]+)>\nExport with \{\{branch\}\}\.\n<\/\1>/);

        expect(await finish(task)).toBe(204);
        expect(await finish(task)).toBe(204);
        expect(await read()).toMatchObject({
          agentTaskStatus: 'SUCCEEDED',
          branchName,
          decisions: ['APPROVE_PLAN', 'REQUEST_CHANGES', 'REJECT'],
          plans: [
            { body: '## Plan', commentUrl: `${issueUrl}#issuecomment-1`, commitSha: 'b'.repeat(40), revision: 1 },
          ],
          session: { agent: 'OPENCODE', id: 'ses_1' },
          state: 'PLANNED',
        });
        expect((await decide('APPROVE_PLAN')).body).toMatchObject({ state: 'IN_PROGRESS' });
        expect(await claim()).toBeNull();
      },
    );

    it(
      'continues the same chat for requested changes and starts a new one for another agent',
      /** Verifies that it continues the same chat for requested changes and starts a new one for another agent. */ async () => {
        await decide('APPROVE');
        const first = (await claim())!;
        await finish(first);
        expect((await decide('REQUEST_CHANGES')).status).toBe(400);
        expect((await decide('APPROVE_PLAN', 'Comment')).status).toBe(400);
        expect((await decide('REQUEST_CHANGES', ' Split {{branch}} ')).body).toMatchObject({
          history: [{}, {}, { comment: 'Split {{branch}}', decision: 'REQUEST_CHANGES' }],
          state: 'APPROVED',
        });
        const second = (await claim())!;
        expect(second).toMatchObject({
          branchName: first.branchName,
          expectedHeadSha: 'b'.repeat(40),
          planBody: '## Plan',
          revision: 2,
          sessionId: 'ses_1',
        });
        expect(second.prompt).toContain('Split {{branch}}');

        // A retry repeats the change request, not the first plan.
        expect(
          await finish(second, { errorCode: 'SESSION_FAILED', headSha: null, outcome: 'FAILED', plan: null }),
        ).toBe(204);
        await updateRepository({ codingAgent: 'CLAUDE' });
        expect((await decide('RETRY')).status).toBe(200);
        const third = (await claim())!;
        expect(third).toMatchObject({ codingAgent: 'CLAUDE', planBody: '## Plan', revision: 2, sessionId: null });
        expect(third.prompt).toContain('Split {{branch}}');
        expect(await finish(third)).toBe(400);
        expect(await finish(third, { session: { agent: 'CLAUDE', id: 'other' } })).toBe(204);
        const { plans, session } = await read();
        expect(plans.map(/** Projects each entry. */ ({ revision }) => revision)).toEqual([2, 1]);
        expect(session).toMatchObject({ agent: 'CLAUDE', id: 'other' });
      },
    );

    it(
      'refuses a decision about an older plan',
      /** Verifies that it refuses a decision about an older plan. */ async () => {
        await decide('APPROVE');
        await finish((await claim())!);
        const { fingerprint } = await read();
        await decide('REQUEST_CHANGES', 'Shorter');
        await finish((await claim())!, { headSha: 'c'.repeat(40) });
        const outdated = await send(managerToken, `/work-items/${id}/decisions`, { fingerprint, kind: 'APPROVE_PLAN' });
        expect(outdated.status).toBe(409);
        expect((await decide('APPROVE_PLAN')).status).toBe(200);
      },
    );

    it(
      'needs a coding project while agent tasks are enabled',
      /** Verifies that it needs a coding project while agent tasks are enabled. */ async () => {
        await updateRepository({ codingProjectKey: null });
        expect(await read()).toMatchObject({ approvalBlocker: 'NO_PROJECT', decisions: ['REJECT'] });
        expect((await decide('APPROVE')).status).toBe(409);
        await updateRepository({ agentTasksEnabledAt: null });
        expect(await read()).toMatchObject({ approvalBlocker: null, plansAfterApproval: false });
        expect((await decide('APPROVE')).status).toBe(200);
        expect(await prisma.workItemTask.count()).toBe(0);
      },
    );

    it(
      'starts nothing for an approval from before the activation',
      /** Verifies that it starts nothing for an approval from before the activation. */ async () => {
        await updateRepository({ agentTasksEnabledAt: null });
        await decide('APPROVE');
        await updateRepository({ agentTasksEnabledAt: new Date() });
        expect(await claim()).toBeNull();
      },
    );

    it(
      'cancels the task after a changed description and uses a new branch afterwards',
      /** Verifies that it cancels the task after a changed description and uses a new branch afterwards. */ async () => {
        await decide('APPROVE');
        const task = (await claim())!;
        await prisma.issue.updateMany({ data: { body: 'Changed' } });
        const issue = await prisma.issue.findFirstOrThrow();
        await prisma.$transaction(
          /** Runs the changes in one transaction. */ (transaction) =>
            app.get(WorkItemProgressService).synchronizeIssue(transaction, issue, false),
        );
        expect(await finish(task)).toBe(409);
        expect(await read()).toMatchObject({
          branchName: null,
          plans: [],
          state: 'NEW',
          stateReason: 'CONTENT_CHANGED',
        });
        await decide('APPROVE');
        const next = (await claim())!;
        expect(next.branchName).not.toBe(task.branchName);
        expect(next.prompt).toContain('Changed');
      },
    );

    it(
      'does not repeat a failed task and keeps its chat',
      /** Verifies that it does not repeat a failed task and keeps its chat. */ async () => {
        await decide('APPROVE');
        const task = (await claim())!;
        expect(await finish(task, { errorCode: 'TIME_LIMIT', headSha: null, outcome: 'FAILED', plan: null })).toBe(204);
        expect(await read()).toMatchObject({
          decisions: ['REJECT', 'RETRY'],
          session: { id: 'ses_1' },
          state: 'FAILED',
          stateReason: 'TIME_LIMIT',
        });
        expect(await claim()).toBeNull();
        await decide('RETRY');
        expect(await claim()).toMatchObject({ branchName: task.branchName, revision: 1, sessionId: 'ses_1' });
      },
    );

    it.each([
      [
        'another issue',
        { plan: { body: 'Plan', commentUrl: 'https://github.test/repovio/first/issues/1#issuecomment-1' } },
      ],
      ['a script', { plan: { body: 'Plan', commentUrl: 'javascript:alert(1)' } }],
      ['an appended path', { plan: { body: 'Plan', commentUrl: `${issueUrl}#issuecomment-1/../x` } }],
      ['no commit', { headSha: null }],
      ['no chat', { session: null }],
      ['an invalid chat', { session: { agent: 'OPENCODE', id: '../x' } }],
      ['a long plan', { plan: { body: 'x'.repeat(60_001), commentUrl: `${issueUrl}#issuecomment-1` } }],
      ['a log', { log: 'secret' }],
    ])(
      'refuses a result with %s',
      /** Verifies that it refuses a result with %s. */ async (_name, result) => {
        await decide('APPROVE');
        const task = (await claim())!;
        expect(await finish(task, result)).toBe(400);
        expect(await prisma.workItemPlan.count()).toBe(0);
        expect(await finish(task)).toBe(204);
      },
    );
  },
);
