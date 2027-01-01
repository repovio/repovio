import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { GitHubActionsAdapter } from './github-actions.adapter.js';

const fixtureDirectory = resolve(fileURLToPath(new URL('.', import.meta.url)), 'fixtures');
/** Reads fixture. */
const readFixture = (name: string): unknown => JSON.parse(readFileSync(resolve(fixtureDirectory, name), 'utf8'));

describe(
  'GitHubActionsAdapter',
  /** Groups scenarios for GitHubActionsAdapter. */ () => {
    const context = { accessToken: 'token', baseUrl: null, providerAccountId: 'account' };

    it.each([
      ['1970-01-01T00:00:00Z', '2026-11-09T10:02:00Z', true],
      ['2026-11-09T10:00:00Z', '1970-01-01T00:00:00Z', false],
    ])(
      'does not derive duration from sentinel interval %s to %s',
      /** Keep valid independent completion while rejecting a duration calculated from a sentinel endpoint. */ async (
        started,
        stopped,
        validCompletion,
      ) => {
        const fetchFn = jest.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              id: 74,
              status: 'completed',
              conclusion: 'success',
              created_at: '2026-11-09T09:59:00Z',
              run_started_at: started,
              updated_at: stopped,
              completed_at: stopped,
              html_url: 'https://example.test/runs/74',
              name: 'CI',
              event: 'push',
            }),
          ),
        );
        const run = await new GitHubActionsAdapter(fetchFn).getWorkflowRun(
          context,
          { providerRepositoryId: '1', owner: 'org', name: 'repo' },
          '74',
        );
        expect(run).toMatchObject({
          completedAt: validCompletion ? new Date(stopped as string) : null,
          durationMs: null,
        });
      },
    );

    it.each([
      ['in_progress', 'RUNNING'],
      ['queued', 'QUEUED'],
      ['completed', 'SUCCESS'],
    ])(
      'keeps final timing consistent for %s',
      /** Verify active timing is absent while valid terminal history remains intact. */ async (
        status,
        expectedStatus,
      ) => {
        const fetchFn = jest.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              id: 74,
              status,
              conclusion: status === 'completed' ? 'success' : null,
              created_at: '2026-11-09T09:59:00Z',
              run_started_at: '2026-11-09T10:00:00Z',
              updated_at: '2026-11-09T10:02:00Z',
              completed_at: '2026-11-09T10:02:00Z',
              html_url: 'https://example.test/runs/74',
              name: 'CI',
              event: 'push',
            }),
          ),
        );
        const run = await new GitHubActionsAdapter(fetchFn).getWorkflowRun(
          context,
          { providerRepositoryId: '1', owner: 'org', name: 'repo' },
          '74',
        );
        expect(run).toMatchObject({
          status: expectedStatus,
          completedAt: expectedStatus === 'SUCCESS' ? new Date('2026-11-09T10:02:00Z') : null,
          durationMs: expectedStatus === 'SUCCESS' ? 120_000 : null,
        });
      },
    );

    it(
      'reads authoritative lifecycle states once per native workflow identity',
      /** Verifies lifecycle normalization and identity deduplication. */ async () => {
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(new Response(JSON.stringify({ state: 'deleted' })))
          .mockResolvedValueOnce(new Response(JSON.stringify({ state: 'disabled_manually' })))
          .mockResolvedValueOnce(new Response(JSON.stringify({ state: 'active' })))
          .mockResolvedValueOnce(new Response(JSON.stringify({ state: 'disabled_inactivity' })));
        const adapter = new GitHubActionsAdapter(fetchFn);

        await expect(
          adapter.listWorkflowLifecycles(context, { owner: 'octo', name: 'repovio', providerRepositoryId: '1' }, [
            { providerWorkflowId: '408114051' },
            { providerWorkflowId: '2' },
            { providerWorkflowId: '3' },
            { providerWorkflowId: '4' },
            { providerWorkflowId: '408114051' },
            { providerWorkflowId: 'legacy:name:Documentation' },
          ]),
        ).resolves.toEqual([
          { providerWorkflowId: '408114051', rawState: 'deleted', state: 'REMOVED' },
          { providerWorkflowId: '2', rawState: 'disabled_manually', state: 'DISABLED' },
          { providerWorkflowId: '3', rawState: 'active', state: 'ACTIVE' },
          { providerWorkflowId: '4', rawState: 'disabled_inactivity', state: 'DISABLED' },
        ]);
        expect(fetchFn).toHaveBeenCalledTimes(4);
        expect(fetchFn).toHaveBeenNthCalledWith(
          1,
          'https://api.github.com/repos/octo/repovio/actions/workflows/408114051',
          expect.objectContaining({ headers: expect.any(Object) }),
        );
        expect(
          fetchFn.mock.calls.every(
            /** Ensures lifecycle reads never issue provider mutations. */ ([, init]) =>
              !init.method || init.method === 'GET',
          ),
        ).toBe(true);
      },
    );

    it(
      'omits unknown, malformed, and missing lifecycle observations',
      /** Verifies ambiguous responses never imply removal. */ async () => {
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(new Response(JSON.stringify({ state: 'future_state' })))
          .mockResolvedValueOnce(new Response(JSON.stringify({ state: null })))
          .mockResolvedValueOnce(new Response(null, { status: 404 }));

        await expect(
          new GitHubActionsAdapter(fetchFn).listWorkflowLifecycles(
            context,
            { owner: 'octo', name: 'repovio', providerRepositoryId: '1' },
            [{ providerWorkflowId: '1' }, { providerWorkflowId: '2' }, { providerWorkflowId: '3' }],
          ),
        ).resolves.toEqual([]);
      },
    );

    it.each([401, 403, 429, 500])(
      'preserves lifecycle provider errors with status %i',
      /** Verifies lifecycle failures remain visible to synchronization retry handling. */ async (status) => {
        const fetchFn = jest
          .fn()
          .mockResolvedValue(new Response('sensitive response', { headers: { 'retry-after': '60' }, status }));

        await expect(
          new GitHubActionsAdapter(fetchFn).listWorkflowLifecycles(
            context,
            { owner: 'octo', name: 'repovio', providerRepositoryId: '1' },
            [{ providerWorkflowId: '1' }],
          ),
        ).rejects.toMatchObject({ message: `GitHub API request failed with status ${status}.`, status });
      },
    );

    it(
      'propagates lifecycle network failures',
      /** Verifies network failures cannot become lifecycle observations. */ async () => {
        const error = new TypeError('Network unavailable');
        const adapter = new GitHubActionsAdapter(jest.fn().mockRejectedValue(error));
        await expect(
          adapter.listWorkflowLifecycles(context, { owner: 'octo', name: 'repovio', providerRepositoryId: '1' }, [
            { providerWorkflowId: '1' },
          ]),
        ).rejects.toBe(error);
      },
    );

    it(
      'retains GitHub rate-limit timing without exposing the response body',
      /** Verifies retains GitHub rate-limit timing without exposing the response body. */ async () => {
        const adapter = new GitHubActionsAdapter(
          jest.fn().mockResolvedValue(new Response('sensitive', { headers: { 'retry-after': '60' }, status: 429 })),
        );

        await expect(adapter.listRepositories(context)).rejects.toMatchObject({
          message: 'GitHub API request failed with status 429.',
          retryAt: expect.any(Date),
          status: 429,
        });
      },
    );

    it(
      'maps repositories and normalizes workflow runs through read-only requests',
      /** Verifies maps repositories and normalizes workflow runs through read-only requests. */ async () => {
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(new Response(JSON.stringify(readFixture('repositories.json'))))
          .mockResolvedValueOnce(new Response(JSON.stringify(readFixture('workflow-runs.json'))));
        const adapter = new GitHubActionsAdapter(fetchFn);

        await expect(adapter.listRepositories(context)).resolves.toEqual([
          { providerRepositoryId: '1', owner: 'octo', name: 'repovio', url: 'https://github.com/octo/repovio' },
        ]);
        await expect(
          adapter.listWorkflowRuns(context, { providerRepositoryId: '1', owner: 'octo', name: 'repovio' }),
        ).resolves.toMatchObject([
          {
            displayTitle: 'CI',
            durationMs: 120_000,
            event: 'push',
            headBranch: 'main',
            headSha: '0123456789abcdef',
            providerRunId: '7',
            providerWorkflowId: '17',
            scopeKey: 'branch:main',
            status: 'SUCCESS',
            workflowKind: 'STANDARD',
            workflowName: 'CI',
            workflowPath: '.github/workflows/ci.yml',
          },
        ]);
        expect(fetchFn).toHaveBeenCalledWith(
          expect.stringContaining('/user/repos'),
          expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer token' }) }),
        );
      },
    );

    it(
      'paginates more than 100 incremental workflow runs',
      /** Verifies paginates more than 100 incremental workflow runs. */ async () => {
        /** Builds a workflow-run fixture for synchronization assertions. */
        const workflowRun = (id: number) => ({
          conclusion: 'success',
          created_at: '2026-09-13T10:00:00Z',
          html_url: `https://github.com/octo/repovio/actions/runs/${id}`,
          id,
          name: 'CI',
          pull_requests: [],
          run_started_at: '2026-09-13T10:00:01Z',
          status: 'completed',
          updated_at: '2026-09-13T10:01:00Z',
          workflow_id: 17,
        });
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({
                workflow_runs: Array.from(
                  { length: 100 },
                  /** Evaluates `workflowRun(index)` when Array.from invokes this callback. */ (_, index) =>
                    workflowRun(index),
                ),
              }),
            ),
          )
          .mockResolvedValueOnce(new Response(JSON.stringify({ workflow_runs: [workflowRun(100)] })));

        await expect(
          new GitHubActionsAdapter(fetchFn).listWorkflowRuns(
            context,
            { providerRepositoryId: '1', owner: 'octo', name: 'repovio' },
            new Date('2026-09-13T09:00:00Z'),
          ),
        ).resolves.toHaveLength(101);
        expect(fetchFn).toHaveBeenNthCalledWith(2, expect.stringContaining('page=2&per_page=100'), expect.anything());
      },
    );

    it(
      'resolves renamed repository metadata through the previous repository path',
      /** Verifies resolves renamed repository metadata through the previous repository path. */ async () => {
        const fetchFn = jest.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              id: 1,
              name: 'renamed',
              html_url: 'https://github.com/new-owner/renamed',
              owner: { login: 'new-owner' },
            }),
          ),
        );

        await expect(
          new GitHubActionsAdapter(fetchFn).getRepository(context, {
            providerRepositoryId: '1',
            owner: 'octo',
            name: 'repovio',
          }),
        ).resolves.toEqual({
          providerRepositoryId: '1',
          owner: 'new-owner',
          name: 'renamed',
          url: 'https://github.com/new-owner/renamed',
        });
        expect(fetchFn).toHaveBeenCalledWith(expect.stringContaining('/repos/octo/repovio'), expect.anything());
      },
    );

    it(
      'returns null when the tracked GitHub repository is unavailable',
      /** Verifies returns null when the tracked GitHub repository is unavailable. */ async () => {
        const adapter = new GitHubActionsAdapter(jest.fn().mockResolvedValue(new Response(null, { status: 404 })));
        await expect(
          adapter.getRepository(context, { providerRepositoryId: '1', owner: 'octo', name: 'missing' }),
        ).resolves.toBeNull();
      },
    );

    it(
      'accepts only correctly signed GitHub webhooks',
      /** Verifies accepts only correctly signed GitHub webhooks. */ async () => {
        const adapter = new GitHubActionsAdapter();
        const payload = Buffer.from(JSON.stringify(readFixture('webhook.json')));
        const signature = `sha256=${createHmac('sha256', 'secret').update(payload).digest('hex')}`;

        await expect(
          adapter.verifyWebhook({
            headers: { 'x-github-event': 'workflow_run', 'x-hub-signature-256': signature },
            payload,
            signingSecret: 'secret',
          }),
        ).resolves.toEqual({ event: 'workflow_run', providerRepositoryId: '1', syncScopes: ['WORKFLOWS'] });
      },
    );

    it(
      'maps waiting runs and their pull request without issuing a provider write',
      /** Verifies maps waiting runs and their pull request without issuing a provider write. */ async () => {
        const fetchFn = jest.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              workflow_runs: [
                {
                  conclusion: null,
                  created_at: '2026-09-09T08:00:00Z',
                  html_url: 'https://github.com/octo/repovio/actions/runs/8',
                  id: 8,
                  name: 'Deploy',
                  workflow_id: 18,
                  path: '.github/workflows/deploy.yml',
                  display_title: 'Deploy pull request',
                  event: 'pull_request',
                  head_branch: 'feature/deploy',
                  head_sha: 'abcdef',
                  pull_requests: [{ number: 42 }],
                  run_started_at: '2026-09-09T08:01:00Z',
                  status: 'waiting',
                  updated_at: '2026-09-09T08:02:00Z',
                },
              ],
            }),
          ),
        );
        const adapter = new GitHubActionsAdapter(fetchFn);

        await expect(
          adapter.listWorkflowRuns(context, { providerRepositoryId: '1', owner: 'octo', name: 'repovio' }),
        ).resolves.toMatchObject([
          {
            awaitingApproval: true,
            changeRequestNumber: '42',
            displayTitle: 'Deploy pull request',
            reviewUrl: 'https://github.com/octo/repovio/pull/42',
            scopeKey: 'change-request:42',
            status: 'QUEUED',
          },
        ]);
        expect(fetchFn).toHaveBeenCalledTimes(1);
      },
    );

    it(
      'resolves an approval-gated pull request from its head commit when GitHub omits it from a workflow run',
      /** Verifies resolves an approval-gated pull request from its head commit when GitHub omits it from a workflow run. */ async () => {
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify({
                workflow_runs: [
                  {
                    conclusion: 'action_required',
                    created_at: '2026-09-01T08:19:23Z',
                    display_title: 'Update Jest',
                    event: 'pull_request',
                    head_branch: 'dependabot/npm_and_yarn/jest-30.5.0',
                    head_sha: '3ad072db',
                    html_url: 'https://github.com/octo/repovio/actions/runs/9',
                    id: 9,
                    name: 'CI',
                    run_started_at: '2026-09-01T08:19:25Z',
                    status: 'completed',
                    updated_at: '2026-09-01T08:20:00Z',
                    workflow_id: 17,
                  },
                ],
              }),
            ),
          )
          .mockResolvedValueOnce(new Response(JSON.stringify([{ number: 14 }])));
        const adapter = new GitHubActionsAdapter(fetchFn);

        await expect(
          adapter.listWorkflowRuns(context, { providerRepositoryId: '1', owner: 'octo', name: 'repovio' }),
        ).resolves.toMatchObject([
          {
            awaitingApproval: true,
            changeRequestNumber: '14',
            reviewUrl: 'https://github.com/octo/repovio/pull/14',
            scopeKey: 'change-request:14',
            status: 'QUEUED',
          },
        ]);
        expect(fetchFn).toHaveBeenNthCalledWith(
          2,
          expect.stringContaining('/repos/octo/repovio/commits/3ad072db/pulls?per_page=1'),
          expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer token' }) }),
        );
      },
    );

    it(
      'classifies dynamic Dependabot updates under one stable internal workflow',
      /** Verifies classifies dynamic Dependabot updates under one stable internal workflow. */ async () => {
        const fetchFn = jest.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              workflow_runs: [
                {
                  conclusion: 'failure',
                  created_at: '2026-09-09T12:52:58Z',
                  display_title: 'npm_and_yarn in /. for brace-expansion - Update #1566127419',
                  event: 'dynamic',
                  head_branch: 'main',
                  head_sha: '3ba01f8e',
                  html_url: 'https://github.com/octo/repovio/actions/runs/34353631785',
                  id: 34353631785,
                  name: 'npm_and_yarn in /. for brace-expansion - Update #1566127419',
                  path: 'dynamic/dependabot/dependabot-updates',
                  pull_requests: [],
                  run_started_at: '2026-09-09T12:53:01Z',
                  status: 'completed',
                  updated_at: '2026-09-09T12:54:11Z',
                  workflow_id: 204858725,
                },
                {
                  conclusion: 'failure',
                  created_at: '2026-09-09T12:23:48Z',
                  display_title: 'npm_and_yarn in /. for brace-expansion - Update #1566075990',
                  event: 'dynamic',
                  head_branch: 'main',
                  head_sha: '53df4d60',
                  html_url: 'https://github.com/octo/repovio/actions/runs/34350764213',
                  id: 34350764213,
                  name: 'npm_and_yarn in /. for brace-expansion - Update #1566075990',
                  path: 'dynamic/dependabot/dependabot-updates',
                  pull_requests: [],
                  run_started_at: '2026-09-09T12:24:00Z',
                  status: 'completed',
                  updated_at: '2026-09-09T12:24:39Z',
                  workflow_id: 204858725,
                },
              ],
            }),
          ),
        );

        const runs = await new GitHubActionsAdapter(fetchFn).listWorkflowRuns(context, {
          name: 'repovio',
          owner: 'octo',
          providerRepositoryId: '1',
        });

        expect(runs).toHaveLength(2);
        expect(
          runs.map(/** Projects each entry using `run.providerWorkflowId`. */ (run) => run.providerWorkflowId),
        ).toEqual(['204858725', '204858725']);
        expect(runs.map(/** Projects each entry using `run.workflowName`. */ (run) => run.workflowName)).toEqual([
          'Dependabot Updates',
          'Dependabot Updates',
        ]);
        expect(runs.map(/** Projects each entry using `run.workflowKind`. */ (run) => run.workflowKind)).toEqual([
          'DEPENDABOT_INTERNAL',
          'DEPENDABOT_INTERNAL',
        ]);
        expect(runs.map(/** Projects each entry using `run.displayTitle`. */ (run) => run.displayTitle)).toEqual([
          'npm_and_yarn in /. for brace-expansion - Update #1566127419',
          'npm_and_yarn in /. for brace-expansion - Update #1566075990',
        ]);
      },
    );
  },
);

describe(
  'GitHubActionsAdapter change requests',
  /** Groups scenarios for GitHubActionsAdapter change requests. */ () => {
    const context = { accessToken: 'token', baseUrl: null, providerAccountId: 'account' };
    const repository = { name: 'repovio', owner: 'octo', providerRepositoryId: '1' };

    it.each([
      ['open', null, 'OPEN'],
      ['closed', null, 'CLOSED'],
      ['closed', '2026-09-12T10:00:00.000Z', 'MERGED'],
    ] as const)(
      'normalizes a %s pull request with merged-at %s as %s',
      /** Verifies normalizes a %s pull request with merged-at %s as %s. */ async (state, mergedAt, expected) => {
        const adapter = new GitHubActionsAdapter(
          jest
            .fn()
            .mockResolvedValue(new Response(JSON.stringify({ base: { ref: 'main' }, merged_at: mergedAt, state }))),
        );

        await expect(adapter.getChangeRequestState(context, repository, '42')).resolves.toEqual({
          mergedAt: mergedAt ? new Date(mergedAt) : null,
          state: expected,
          targetBranch: 'main',
        });
      },
    );

    it(
      'normalizes issue and pull-request fixtures without mixing GitHub issue kinds',
      /** Verifies normalizes issue and pull-request fixtures without mixing GitHub issue kinds. */ async () => {
        const adapter = new GitHubActionsAdapter(
          jest
            .fn()
            .mockResolvedValueOnce(new Response(JSON.stringify(readFixture('issues.json'))))
            .mockResolvedValueOnce(new Response(JSON.stringify(readFixture('pull-requests.json')))),
        );
        const query = { includeAllOpen: false, updatedAfter: new Date('2026-08-01T00:00:00Z') };
        await expect(adapter.listIssues(context, repository, query)).resolves.toMatchObject([
          { labels: [{ name: 'bug' }], number: '7', providerIssueId: '70', state: 'OPEN' },
        ]);
        await expect(adapter.listPullRequests(context, repository, query)).resolves.toMatchObject([
          { draft: true, number: '8', sourceBranch: 'feature/work', targetBranch: 'main' },
        ]);
      },
    );

    it(
      'returns null when the pull request is unavailable',
      /** Verifies returns null when the pull request is unavailable. */ async () => {
        const adapter = new GitHubActionsAdapter(jest.fn().mockResolvedValue(new Response(null, { status: 404 })));
        await expect(adapter.getChangeRequestState(context, repository, '42')).resolves.toBeNull();
      },
    );
  },
);

describe(
  'GitHubActionsAdapter security alerts',
  /** Groups scenarios for GitHubActionsAdapter security alerts. */ () => {
    const context = { accessToken: 'token', baseUrl: null, providerAccountId: 'account' };
    const repository = { name: 'repovio', owner: 'octo', providerRepositoryId: '1' };

    const dependencyAlert = {
      created_at: '2026-09-01T00:00:00Z',
      dependency: { manifest_path: 'package.json', package: { ecosystem: 'npm', name: 'vite' } },
      html_url: 'https://github.test/dependabot/1',
      number: 1,
      state: 'open',
      updated_at: '2026-09-02T00:00:00Z',
    };

    it.each(
      [[], [dependencyAlert]].map(
        /** Wraps each collection as a single Jest argument. */ (alerts) => [alerts] as const,
      ),
    )(
      'reads a terminal Dependabot page without numbered pagination (%j)',
      /** Reproduces GitHub's rejection of numbered requests on the Dependabot endpoint. */ async (alerts) => {
        const fetchFn = jest.fn(
          /** Returns a lone Dependabot page and empty results from the other endpoints. */ async (input: string) => {
            const url = new URL(input);
            if (!url.pathname.endsWith('/dependabot/alerts')) return Response.json([]);
            if (url.searchParams.has('page')) return Response.json({}, { status: 400 });
            return Response.json(alerts);
          },
        );

        const [result] = await new GitHubActionsAdapter(fetchFn).listSecurityAlerts(context, repository);

        expect(result).toMatchObject({ availability: 'AVAILABLE', kind: 'DEPENDENCY' });
        expect(result?.alerts).toHaveLength(alerts.length);
        expect(fetchFn.mock.calls[0]?.[0]).toBe(
          'https://api.github.com/repos/octo/repovio/dependabot/alerts?per_page=100',
        );
        expect(fetchFn).toHaveBeenCalledTimes(3);
      },
    );

    it(
      'follows the Dependabot next link even when the first page is short',
      /** Verifies cursor links from a configured API origin. */ async () => {
        const baseUrl = 'https://github.test/api/v3';
        const firstUrl = `${baseUrl}/repos/octo/repovio/dependabot/alerts?per_page=100`;
        const nextUrl = `${baseUrl}/repositories/1/dependabot/alerts?per_page=100&after=opaque%2B%3D`;
        const fetchFn = jest.fn(
          /** Returns cursor-linked alerts while rejecting the numbered Dependabot request. */ async (
            input: string,
          ) => {
            const url = new URL(input);
            if (!url.pathname.endsWith('/dependabot/alerts')) return Response.json([]);
            if (url.searchParams.has('page')) return Response.json({}, { status: 400 });
            if (input === firstUrl) {
              return Response.json([dependencyAlert], {
                headers: { link: `<${firstUrl}>; rel="prev", <${nextUrl}>; rel="next"` },
              });
            }
            if (input === nextUrl) return Response.json([{ ...dependencyAlert, number: 2 }]);
            return new Response(null, { status: 404 });
          },
        );

        const [result] = await new GitHubActionsAdapter(fetchFn).listSecurityAlerts(
          { ...context, baseUrl },
          repository,
        );

        expect(result?.alerts).toMatchObject([{ providerAlertId: '1' }, { providerAlertId: '2' }]);
        expect(fetchFn).toHaveBeenCalledWith(
          nextUrl,
          expect.objectContaining({
            headers: expect.objectContaining({ Authorization: 'Bearer token' }),
            redirect: 'manual',
          }),
        );
        expect(fetchFn).toHaveBeenCalledTimes(4);
      },
    );

    it.each([
      'https://other.test/dependabot/alerts',
      'https://user:embedded@api.github.com/dependabot/alerts',
      'http://[',
      '?per_page=100#same-page',
    ])(
      'rejects an unsafe Dependabot next link (%s)',
      /** Verifies rejected URLs receive no fetch. */ async (nextUrl) => {
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(Response.json([], { headers: { link: `<${nextUrl}>; rel="next"` } }))
          .mockResolvedValueOnce(Response.json([]))
          .mockResolvedValueOnce(Response.json([]));

        await expect(new GitHubActionsAdapter(fetchFn).listSecurityAlerts(context, repository)).rejects.toThrow(
          /^Invalid GitHub Dependabot pagination link\.$/,
        );
        expect(fetchFn).toHaveBeenCalledTimes(3);
      },
    );

    it.each([302, 429])(
      'preserves HTTP %s from a Dependabot continuation',
      /** Verifies redirect and rate-limit responses use the existing provider error classification. */ async (
        status,
      ) => {
        const nextUrl = 'https://api.github.com/repositories/1/dependabot/alerts?after=cursor';
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(Response.json([], { headers: { link: `<${nextUrl}>; rel="next"` } }))
          .mockResolvedValueOnce(Response.json([]))
          .mockResolvedValueOnce(Response.json([]))
          .mockResolvedValueOnce(
            new Response(null, { status, headers: { location: 'https://other.test/', 'retry-after': '120' } }),
          );

        await expect(new GitHubActionsAdapter(fetchFn).listSecurityAlerts(context, repository)).rejects.toMatchObject({
          rateLimited: status === 429,
          retryAt: expect.any(Date),
          status,
        });
        expect(fetchFn).toHaveBeenCalledWith(nextUrl, expect.objectContaining({ redirect: 'manual' }));
        expect(fetchFn).toHaveBeenCalledTimes(4);
      },
    );

    it(
      'normalizes all three alert APIs without retaining secret material',
      /** Verifies normalizes all three alert APIs without retaining secret material. */ async () => {
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify([
                {
                  created_at: '2026-09-01T00:00:00Z',
                  dependency: { manifest_path: 'package.json', package: { ecosystem: 'npm', name: 'vite' } },
                  html_url: 'https://github.test/dependabot/1',
                  number: 1,
                  security_advisory: {
                    identifiers: [{ type: 'CVE', value: 'CVE-1' }],
                    severity: 'high',
                    summary: 'Vite',
                  },
                  security_vulnerability: { vulnerable_version_range: '<1.0.0' },
                  state: 'open',
                  updated_at: '2026-09-02T00:00:00Z',
                },
              ]),
            ),
          )
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify([
                {
                  created_at: '2026-09-01T00:00:00Z',
                  html_url: 'https://github.test/code/2',
                  most_recent_instance: { location: { path: 'src/index.ts', start_line: 4 } },
                  number: 2,
                  rule: { id: 'js/rule', name: 'Rule', security_severity_level: 'medium' },
                  state: 'open',
                  tool: { name: 'CodeQL' },
                  updated_at: '2026-09-02T00:00:00Z',
                },
              ]),
            ),
          )
          .mockResolvedValueOnce(
            new Response(
              JSON.stringify([
                {
                  created_at: '2026-09-01T00:00:00Z',
                  html_url: 'https://github.test/secret/3',
                  locations_url: 'https://api.github.test/secret/locations',
                  number: 3,
                  secret: 'must-not-survive',
                  secret_type: 'github_personal_access_token',
                  state: 'open',
                  updated_at: '2026-09-02T00:00:00Z',
                },
              ]),
            ),
          );

        const result = await new GitHubActionsAdapter(fetchFn).listSecurityAlerts(context, repository);

        expect(result).toMatchObject([
          { alerts: [{ kind: 'DEPENDENCY', packageName: 'vite', severity: 'HIGH' }], availability: 'AVAILABLE' },
          { alerts: [{ kind: 'CODE', location: { path: 'src/index.ts', startLine: 4 } }], availability: 'AVAILABLE' },
          {
            alerts: [{ kind: 'SECRET', location: null, secretType: 'github_personal_access_token' }],
            availability: 'AVAILABLE',
          },
        ]);
        expect(JSON.stringify(result)).not.toContain('must-not-survive');
        expect(JSON.stringify(result)).not.toContain('locations_url');
        expect(
          fetchFn.mock.calls.every(
            /** Checks whether every entry satisfies `!String(url).includes('state=all')`. */ ([url]) =>
              !String(url).includes('state=all'),
          ),
        ).toBe(true);
      },
    );

    it(
      'keeps unavailable alert kinds independent',
      /** Verifies keeps unavailable alert kinds independent. */ async () => {
        const fetchFn = jest
          .fn()
          .mockResolvedValueOnce(new Response(null, { status: 403 }))
          .mockResolvedValueOnce(new Response('[]'))
          .mockResolvedValueOnce(new Response(null, { status: 404 }));

        await expect(new GitHubActionsAdapter(fetchFn).listSecurityAlerts(context, repository)).resolves.toMatchObject([
          { availability: 'UNAVAILABLE', kind: 'DEPENDENCY' },
          { alerts: [], availability: 'AVAILABLE', kind: 'CODE' },
          { availability: 'UNAVAILABLE', kind: 'SECRET' },
        ]);
      },
    );

    it.each([400, 422])(
      'keeps the other alert kinds when one is rejected with status %i',
      /** Verifies that a permanent rejection concerns only its alert kind. */ async (status) => {
        const fetchFn = jest
          .fn()
          .mockImplementation(/** Answers each further request with a new body. */ async () => new Response('[]'))
          .mockResolvedValueOnce(new Response(null, { status }));

        await expect(new GitHubActionsAdapter(fetchFn).listSecurityAlerts(context, repository)).resolves.toMatchObject([
          {
            alerts: [],
            availability: 'UNAVAILABLE',
            kind: 'DEPENDENCY',
            reason: 'The provider rejected the request for this alert type.',
          },
          { availability: 'AVAILABLE', kind: 'CODE' },
          { availability: 'AVAILABLE', kind: 'SECRET' },
        ]);
      },
    );

    it.each([401, 408, 425, 429, 500])(
      'keeps failing for account-wide and temporary errors with status %i',
      /** Verifies that these errors keep their retry behavior. */ async (status) => {
        const fetchFn = jest
          .fn()
          .mockImplementation(/** Rejects every request. */ async () => new Response(null, { status }));

        await expect(new GitHubActionsAdapter(fetchFn).listSecurityAlerts(context, repository)).rejects.toMatchObject({
          status,
        });
      },
    );
  },
);
