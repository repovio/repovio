import { execFileSync, spawn } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const integration = resolve(process.cwd(), '../../integrations/n8n');
const labelTask = { addLabel: 'repovio-approved', itemKind: 'ISSUE', kind: 'LABEL', number: 12, removeLabel: null };
const mergeTask = {
  expectedHeadSha: 'a'.repeat(40),
  expectedTargetBranch: 'main',
  itemKind: 'PULL_REQUEST',
  kind: 'MERGE',
  number: 12,
};
const succeeded = { errorCode: null, outcome: 'SUCCEEDED' };

describe(
  'runner script for work items',
  /** Groups scenarios for runner script for work items. */ () => {
    let checks: { conclusion: string | null; status: string }[] | null;
    let commitStatus: { state: string; total_count: number };
    let directory: string;
    let itemLabels: string[];
    let itemStatus: number;
    let mergeRequests: object[];
    let mergeStatus: number;
    let pull: { base: object; head: object; mergeable: boolean | null; merged: boolean; state: string };
    let pullRequest: boolean;
    let repositoryLabels: string[];
    let server: Server;
    let writes: string[];

    beforeEach(
      /** Prepares the state of one test. */ async () => {
        checks = [{ conclusion: 'success', status: 'completed' }];
        commitStatus = { state: 'pending', total_count: 0 };
        itemLabels = ['bug'];
        itemStatus = 200;
        mergeRequests = [];
        mergeStatus = 200;
        pull = { base: { ref: 'main' }, head: { sha: 'a'.repeat(40) }, mergeable: true, merged: false, state: 'open' };
        pullRequest = false;
        repositoryLabels = ['bug'];
        writes = [];
        server = createServer(
          /** Provides the callback of createServer. */ (request, response) => {
            let body = '';
            request.on('data', /** Provides the callback of on. */ (chunk: Buffer) => (body += chunk.toString()));
            request.on(
              'end',
              /** Provides the callback of on. */ () => {
                const path = decodeURIComponent(request.url!).replace('/repos/owner/repository/', '');
                if (request.method !== 'GET') writes.push(`${request.method} ${path}`);
                const [status, answer] = respondLikeGitHub(request.method!, path, body);
                response.writeHead(status, { location: '/repos/owner/other/issues/1' });
                response.end(JSON.stringify(answer));
              },
            );
          },
        );
        await new Promise<void>(/** Provides the callback. */ (done) => server.listen(0, '127.0.0.1', done));
        directory = mkdtempSync(join(tmpdir(), 'repovio-work-item-'));
      },
    );

    afterEach(
      /** Restores the state after one test. */ async () => {
        await new Promise(/** Provides the callback. */ (done) => server.close(done));
        rmSync(directory, { force: true, recursive: true });
      },
    );

    /** Answer like the GitHub REST API, which compares label names without their case. */
    function respondLikeGitHub(method: string, path: string, body: string): [number, unknown] {
      /** Compares names without their case. */
      const equals = (name: string) => /** Provides the callback. */ (other: string) =>
        name.toLowerCase() === other.toLowerCase();
      const input = (body ? JSON.parse(body) : {}) as { labels: string[]; name: string };
      if (method === 'GET' && path === 'issues/12')
        return [
          itemStatus,
          {
            labels: itemLabels.map(/** Projects each entry. */ (name) => ({ name })),
            ...(pullRequest && { pull_request: {} }),
          },
        ];
      if (path === 'pulls/12') return [200, pull];
      if (path === 'pulls/12/merge') {
        mergeRequests.push(input);
        if (mergeStatus === 200) pull.merged = true;
        return [mergeStatus, {}];
      }
      if (path.includes('/check-runs?')) return checks ? [200, { check_runs: checks }] : [403, {}];
      if (path.startsWith('actions/runs?'))
        return [200, { workflow_runs: [{ conclusion: 'success', status: 'completed' }] }];
      if (path.endsWith('/status')) return [200, commitStatus];
      if (method === 'GET') return [repositoryLabels.some(equals(path.replace('labels/', ''))) ? 200 : 404, {}];
      if (path === 'labels') {
        repositoryLabels.push(input.name);
        return [201, {}];
      }
      if (method === 'DELETE') {
        const name = path.replace('issues/12/labels/', '');
        const found = itemLabels.some(equals(name));
        itemLabels = itemLabels.filter(/** Keeps matching entries. */ (label) => !equals(name)(label));
        return [found ? 200 : 404, []];
      }
      itemLabels.push(...input.labels);
      return [200, []];
    }

    /** Run the script for one task and return its result. */
    async function perform(task: object, settings: object = { kinds: ['LABEL'] }, name = 'owner/repository') {
      const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const allowlist = join(directory, 'work-items.json');
      writeFileSync(allowlist, JSON.stringify({ 'owner/repository': { endpoint, ...settings } }));
      const encoded = Buffer.from(JSON.stringify({ ...labelTask, ...task })).toString('base64');
      const child = spawn(process.execPath, [join(integration, 'work-item.mjs'), name, encoded], {
        env: { REPOVIO_WORK_ITEMS: allowlist, WORK_ITEM_TOKEN: 'secret-token' },
      });
      let output = '';
      let errors = '';
      child.stdout.on('data', /** Provides the callback of on. */ (chunk: Buffer) => (output += chunk.toString()));
      child.stderr.on('data', /** Provides the callback of on. */ (chunk: Buffer) => (errors += chunk.toString()));
      const code = await new Promise(/** Provides the callback. */ (done) => child.on('close', done));
      expect(output + errors).not.toContain('secret-token');
      return code === 0 ? (JSON.parse(output) as object) : null;
    }

    it(
      'creates a missing label, removes the previous one, and keeps the others',
      /** Verifies that it creates a missing label, removes the previous one, and keeps the others. */ async () => {
        itemLabels = ['bug', 'repovio-new'];
        expect(await perform({ removeLabel: 'repovio-new' })).toEqual(succeeded);
        expect(itemLabels).toEqual(['bug', 'repovio-approved']);
        expect(writes).toEqual(['POST labels', 'DELETE issues/12/labels/repovio-new', 'POST issues/12/labels']);
      },
    );

    it(
      'changes nothing when a task is repeated',
      /** Verifies that it changes nothing when a task is repeated. */ async () => {
        const task = { removeLabel: 'repovio-new' };
        itemLabels = ['repovio-new'];
        await perform(task);
        writes = [];
        expect(await perform(task)).toEqual(succeeded);
        expect(writes).toEqual([]);
        expect(itemLabels).toEqual(['repovio-approved']);
      },
    );

    it(
      'uses an existing label and removes a label without a successor',
      /** Verifies that it uses an existing label and removes a label without a successor. */ async () => {
        repositoryLabels.push('Repovio-Approved');
        expect(await perform({})).toEqual(succeeded);
        expect(await perform({ addLabel: null, removeLabel: 'repovio-approved' })).toEqual(succeeded);
        expect(itemLabels).toEqual(['bug']);
        expect(writes).toEqual(['POST issues/12/labels', 'DELETE issues/12/labels/repovio-approved']);
      },
    );

    it(
      'labels a pull request',
      /** Verifies that it labels a pull request. */ async () => {
        pullRequest = true;
        expect(await perform({ itemKind: 'PULL_REQUEST' })).toEqual(succeeded);
        expect(itemLabels).toContain('repovio-approved');
      },
    );

    it(
      'accepts a configured prefix',
      /** Verifies that it accepts a configured prefix. */ async () => {
        const settings = { kinds: ['LABEL'], labelPrefixes: ['status: '] };
        expect(await perform({ addLabel: 'status: 100% done' }, settings)).toEqual(succeeded);
        expect(itemLabels).toContain('status: 100% done');
      },
    );

    it.each<[string, object, { name?: string; settings?: object }]>([
      ['a label without the prefix', { addLabel: 'deploy' }, {}],
      ['the removal of a label without the prefix', { removeLabel: 'bug' }, {}],
      ['another kind', { kind: 'MERGE' }, {}],
      ['another kind of item', { itemKind: 'PULL_REQUEST' }, {}],
      ['a path instead of a number', { number: '../../other' }, {}],
      ['a kind that the host does not allow', {}, { settings: { kinds: [] } }],
      ['an unknown repository', {}, { name: 'owner/other' }],
      ['a name of an object property as repository', {}, { name: 'constructor' }],
    ])(
      'refuses %s',
      /** Verifies that it refuses %s. */ async (_, task, { name, settings }) => {
        expect(await perform(task, settings, name)).toEqual({ errorCode: 'NOT_ALLOWED', outcome: 'FAILED' });
        expect(writes).toEqual([]);
      },
    );

    it(
      'does not follow an issue into another repository',
      /** Verifies that it does not follow an issue into another repository. */ async () => {
        itemStatus = 301;
        expect(await perform({})).toEqual({ errorCode: 'INTERNAL', outcome: 'FAILED' });
        expect(writes).toEqual([]);
      },
    );

    it(
      'reports no result while the provider is not available',
      /** Verifies that it reports no result while the provider is not available. */ async () => {
        itemStatus = 503;
        expect(await perform({})).toBeNull();
      },
    );

    describe(
      'merge',
      /** Groups scenarios for merge. */ () => {
        /** Run the script for a merge. */
        const merge = (task: object = {}, settings: object = {}) =>
          perform({ ...mergeTask, ...task }, { kinds: ['MERGE'], ...settings });

        beforeEach(/** Prepares the state of one test. */ () => (pullRequest = true));

        it(
          'merges exactly the approved commit and changes nothing when repeated',
          /** Verifies that it merges exactly the approved commit and changes nothing when repeated. */ async () => {
            expect(await merge()).toEqual(succeeded);
            expect(await merge()).toEqual(succeeded);
            expect(mergeRequests).toEqual([{ merge_method: 'squash', sha: 'a'.repeat(40) }]);
            expect(writes).toEqual(['PUT pulls/12/merge']);
          },
        );

        it(
          'uses the configured method and accepts skipped checks and a passed commit status',
          /** Verifies that it uses the configured method and accepts skipped checks and a passed commit status. */ async () => {
            checks = [{ conclusion: 'skipped', status: 'completed' }];
            commitStatus = { state: 'success', total_count: 1 };
            expect(await merge({}, { mergeMethod: 'rebase' })).toEqual(succeeded);
            expect(mergeRequests).toEqual([{ merge_method: 'rebase', sha: 'a'.repeat(40) }]);
          },
        );

        it(
          'reads the workflow runs when the token cannot read checks',
          /** Verifies that it reads the workflow runs when the token cannot read checks. */ async () => {
            checks = null;
            expect(await merge()).toEqual(succeeded);
          },
        );

        it.each<[string, string, () => unknown]>([
          [
            'a changed commit',
            'HEAD_CHANGED',
            /** Provides the callback. */ () => (pull.head = { sha: 'b'.repeat(40) }),
          ],
          [
            'a changed target branch',
            'TARGET_CHANGED',
            /** Provides the callback. */ () => (pull.base = { ref: 'release' }),
          ],
          ['a conflict', 'CONFLICT', /** Provides the callback. */ () => (pull.mergeable = false)],
          ['a closed pull request', 'INTERNAL', /** Provides the callback. */ () => (pull.state = 'closed')],
          ['a commit without checks', 'CHECKS_NOT_PASSED', /** Provides the callback. */ () => (checks = [])],
          [
            'only skipped checks',
            'CHECKS_NOT_PASSED',
            /** Provides the callback. */ () => (checks = [{ conclusion: 'skipped', status: 'completed' }]),
          ],
          [
            'a running check',
            'CHECKS_NOT_PASSED',
            /** Provides the callback. */ () => checks!.push({ conclusion: null, status: 'in_progress' }),
          ],
          [
            'a failed check',
            'CHECKS_NOT_PASSED',
            /** Provides the callback. */ () => checks!.push({ conclusion: 'failure', status: 'completed' }),
          ],
          [
            'a failed status',
            'CHECKS_NOT_PASSED',
            /** Provides the callback. */ () => (commitStatus = { state: 'failure', total_count: 1 }),
          ],
          ['an issue', 'NOT_ALLOWED', /** Provides the callback. */ () => (pullRequest = false)],
        ])(
          'does not merge %s',
          /** Verifies that it does not merge %s. */ async (_, errorCode, change) => {
            change();
            expect(await merge()).toEqual({ errorCode, outcome: 'FAILED' });
            expect(writes).toEqual([]);
          },
        );

        it.each([
          [405, 'CHECKS_NOT_PASSED'],
          [409, 'HEAD_CHANGED'],
          [403, 'INTERNAL'],
        ])(
          'reports a merge that the provider refuses with %s',
          /** Verifies that it reports a merge that the provider refuses with %s. */ async (status, errorCode) => {
            mergeStatus = status;
            expect(await merge()).toEqual({ errorCode, outcome: 'FAILED' });
          },
        );

        it(
          'refuses a task without a valid commit or target branch',
          /** Verifies that it refuses a task without a valid commit or target branch. */ async () => {
            const refused = { errorCode: 'NOT_ALLOWED', outcome: 'FAILED' };
            expect(await merge({ expectedHeadSha: '../main' })).toEqual(refused);
            expect(await merge({ expectedTargetBranch: null })).toEqual(refused);
            expect(writes).toEqual([]);
          },
        );
      },
    );

    it(
      'starts the container with the token in the environment and refuses unsafe arguments',
      /** Verifies that it starts the container with the token in the environment and refuses unsafe arguments. */ () => {
        writeFileSync(join(directory, 'docker'), '#!/bin/sh\necho "$WORK_ITEM_TOKEN" >&2\nprintf "%s\\n" "$@"\n');
        chmodSync(join(directory, 'docker'), 0o755);
        writeFileSync(join(directory, 'work-item-token'), 'secret-token\n');
        /** Starts the script with a replaced container program. */
        const start = (...args: string[]) =>
          execFileSync('bash', [join(integration, 'work-item.sh'), ...args], {
            encoding: 'utf8',
            env: { REPOVIO_RUNNER_HOME: directory, PATH: `${directory}:${process.env.PATH}` },
            stdio: 'pipe',
          });

        const output = start('owner/repository', 'e30=');
        expect(output).toContain('/runner/work-item.mjs\nowner/repository\ne30=\n');
        expect(output).not.toContain('secret-token');
        expect(/** Provides the callback of expect. */ () => start('owner/repository; id', 'e30=')).toThrow('Usage');
        expect(/** Provides the callback of expect. */ () => start('owner/repository', '$(id)')).toThrow('Usage');
      },
    );
  },
);

describe.each([
  ['labels.json', 'LABEL'],
  ['merge.json', 'MERGE'],
])(
  'n8n workflow %s',
  /** Groups scenarios for n8n workflow %s. */ (file, kind) => {
    const workflow = JSON.parse(readFileSync(join(integration, file), 'utf8')) as {
      nodes: { credentials?: unknown; name: string; parameters: { jsCode?: string; jsonBody?: string } }[];
    };
    const task = { id: '0b8e0a52-54f3-4c57-9c8b-3f6f5f7a9d10', leaseId: 'lease', repositoryId: 'repository-id' };

    /** Run the script of one Code node with the supplied input and outputs of earlier nodes. */
    function runCode(name: string, input: object, outputs: Record<string, object>): object[] {
      const code = workflow.nodes.find(/** Finds the matching entry. */ (node) => node.name === name)!.parameters
        .jsCode!;
      /** Wraps a value like the item of an n8n node. */
      const wrap = (json: object) => ({
        /** Returns every item. */ all: () => [{ json }],
        /** Returns the first item. */ first: () => ({ json }),
      });
      // The script comes from this repository and runs in n8n without imports.
      const execute = new Function('$input', '$', code) as (
        input: unknown,
        node: (name: string) => unknown,
      ) => object[];
      return execute(wrap(input), /** Provides the callback of execute. */ (node) => wrap(outputs[node]!));
    }

    /** Prepare a claimed task for a workflow that allows one repository. */
    function prepare(response: object, repository: object = {}): object[] {
      return runCode('Prepare task', response, {
        'List assigned repositories': {
          id: 'repository-id',
          name: 'repository',
          owner: 'owner',
          providerType: 'GITHUB',
          ...repository,
        },
        Settings: { repositories: ['owner/repository'] },
      });
    }

    it(
      'passes only tasks of allowed GitHub repositories to the host',
      /** Verifies that it passes only tasks of allowed GitHub repositories to the host. */ () => {
        const encodedTask = Buffer.from(JSON.stringify(task)).toString('base64');
        expect(prepare({ body: task, statusCode: 200 })).toEqual([
          { json: expect.objectContaining({ allowed: true, encodedTask, repository: 'owner/repository' }) as object },
        ]);
        const refused = { allowed: false, result: { errorCode: 'NOT_ALLOWED', leaseId: 'lease', outcome: 'FAILED' } };
        for (const repository of [{ name: 'other' }, { providerType: 'GITLAB' }])
          expect(prepare({ body: task, statusCode: 200 }, repository)).toEqual([
            { json: expect.objectContaining(refused) as object },
          ]);
        expect(prepare({ body: '', statusCode: 204 })).toEqual([]);
        expect(
          /** Provides the callback of expect. */ () => prepare({ body: { ...task, id: "'; id" }, statusCode: 200 }),
        ).toThrow('not valid');
      },
    );

    it(
      'reports only the known fields and nothing without a result',
      /** Verifies that it reports only the known fields and nothing without a result. */ () => {
        const outputs = { 'Prepare task': { leaseId: 'lease' } };
        const stdout = JSON.stringify({ errorCode: null, log: 'secret', outcome: 'SUCCEEDED' });
        expect(runCode('Read result', { code: 0, stdout }, outputs)).toEqual([
          { json: { result: { errorCode: null, leaseId: 'lease', outcome: 'SUCCEEDED' } } },
        ]);
        expect(
          /** Provides the callback of expect. */ () =>
            runCode('Read result', { code: 1, stderr: 'not available' }, outputs),
        ).toThrow('not available');
      },
    );

    it(
      'claims only its own kind of task and contains no credentials',
      /** Verifies that it claims only its own kind of task and contains no credentials. */ () => {
        const claim = workflow.nodes.find(/** Finds the matching entry. */ ({ name }) => name === 'Claim task')!;
        expect(claim.parameters.jsonBody).toContain(`{ kinds: ["${kind}"] }`);
        expect(workflow.nodes.filter(/** Keeps matching entries. */ (node) => node.credentials)).toEqual([]);
      },
    );
  },
);
