import { execFileSync, spawn } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

/** Performs a prompt like Claude Code, Codex, or a custom script. Chats are files. */
const fakeTool = `#!/usr/bin/env node
const { spawn } = require('node:child_process');
const { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const [name, args] = [process.argv[1].split('/').at(-1), process.argv.slice(2)];
const input = readFileSync(0, 'utf8');
const after = (flag) => args[args.indexOf(flag) + 1];
const resumed = { claude: args.includes('--resume') && after('--resume'), codex: args.includes('resume') && after('resume') }[name]
  ?? process.env.REPOVIO_SESSION_ID;
appendFileSync(process.env.TOOL_CALLS, JSON.stringify({ args, input, resumed: resumed || null }) + '\\n');
const chats = process.env.TOOL_CALLS + '-chats';
mkdirSync(chats, { recursive: true });
if (resumed && !existsSync(chats + '/' + resumed)) {
  console.error({ claude: 'No conversation found with session ID: x', codex: 'Error: no rollout found for thread id x' }[name] ?? 'missing');
  process.exit(name === 'custom' ? 44 : 1);
}
const id = resumed || (name === 'claude' ? after('--session-id') : name + '-' + Date.now());
writeFileSync(chats + '/' + id, '');
if (name === 'codex') console.log(JSON.stringify({ thread_id: id, type: 'thread.started' }));
if (name === 'custom') console.log(id);
if (input.includes('HANG')) {
  // A shell of the tool in an own process group.
  const shell = spawn('sleep', ['60'], { detached: true, stdio: 'ignore' });
  writeFileSync(process.env.TOOL_CALLS + '-shell', String(shell.pid));
  setInterval(() => undefined, 1000);
} else {
  const failed = input.includes('FAIL');
  mkdirSync('.repovio', { recursive: true });
  writeFileSync('.repovio/result.md', 'Plan of ' + name);
  if (name === 'claude') console.log(JSON.stringify({ is_error: failed, result: 'text', session_id: id, type: 'result' }));
  if (name === 'codex') console.log(JSON.stringify({ type: failed ? 'turn.failed' : 'turn.completed' }));
  if (name === 'custom') console.log('Finished');
  if (name === 'custom' && failed) process.exit(1);
}
`;
const integration = resolve(process.cwd(), '../../integrations/n8n');
const branchName = 'repovio/issue-42-1a2b3c4d';
const issueUrl = 'https://github.test/owner/repository/issues/42';
const workItemId = '8c0f7f2e-3f0b-4a57-8a6e-0e8f0c5f2b11';
const modelKey = 'model-key-that-must-stay-secret';

/** Runs the containers of agent.sh as local processes with the same files and variables. */
const fakeDocker = `#!/usr/bin/env bash
set -euo pipefail
root=$(dirname "$(dirname "$0")")
command=$1; shift
if [[ $command == exec ]]; then
  [[ -z "\${AGENT_TASK_TOKEN:-}" ]] || exit 9
  source "$root/agent.env"
  exec node ${integration}/agent/agent-session.mjs
fi
if [[ $command == run ]]; then
  while [[ $1 != node ]]; do
    if [[ $1 == --volume ]]; then
      case $2 in
        *:/work) export REPOVIO_WORK=\${2%:/work} ;;
        *:/published) export REPOVIO_PUBLISHED=\${2%:/published} ;;
        *agents.json:ro) export REPOVIO_AGENTS=\${2%%:*} ;;
      esac
    fi
    shift
  done
  exec node ${integration}/agent.mjs "$3"
fi
`;

interface Session {
  directory: string;
  outcome?: string;
  prompts: string[];
}

interface Result {
  errorCode: string | null;
  headSha?: string;
  outcome: string;
  plan?: { body: string; commentUrl: string };
  session?: { agent: string; id: string } | null;
}

describe(
  'runner scripts for agent tasks',
  /** Groups scenarios for runner scripts for agent tasks. */ () => {
    let base: string;
    let comments: { body: string; html_url: string; id: number }[];
    let failComment: boolean;
    let hangs: boolean;
    let headSha: string;
    let remote: string;
    let requests: string[];
    let server: Server;
    let sessions: Map<string, Session>;
    let taskNumber: number;
    let work: (worktree: string) => void;

    beforeEach(
      /** Prepares the state of one test. */ async () => {
        base = mkdtempSync(join(tmpdir(), 'repovio-agent-'));
        remote = join(base, 'remote.git');
        comments = [];
        failComment = false;
        hangs = false;
        requests = [];
        sessions = new Map();
        taskNumber = 0;
        work = /** Provides the callback. */ (worktree) => write(worktree, '.repovio/result.md', 'My plan');

        const source = join(base, 'source');
        write(source, '.github/workflows/ci.yml', 'on: push\n');
        write(source, 'index.js', 'oldName();\n');
        write(source, 'unused.js', '\n');
        symlinkSync('index.js', join(source, 'link'));
        git(source, 'init', '--quiet', '--initial-branch=main');
        git(source, 'add', '--all');
        git(source, 'commit', '--quiet', '--message=init');
        git(source, 'clone', '--quiet', '--bare', source, remote);
        headSha = git(source, 'rev-parse', 'HEAD');

        server = createServer(
          /** Provides the callback of createServer. */ (request, response) => {
            let body = '';
            request.on('data', /** Provides the callback of on. */ (chunk: Buffer) => (body += chunk.toString()));
            request.on(
              'end',
              /** Provides the callback of on. */ () => {
                const path = request.url!.split('?')[0]!;
                requests.push(`${request.method} ${path}`);
                const input = body ? (JSON.parse(body) as Record<string, unknown>) : {};
                const [status, answer] = path.startsWith('/api/session')
                  ? respondLikeOpenCode(request.method!, path, input)
                  : respondLikeGitHub(request.method!, path.replace('/repos/owner/repository', ''), input);
                response.statusCode = status;
                response.end(answer === undefined ? '' : JSON.stringify(answer));
              },
            );
          },
        );
        await new Promise<void>(/** Provides the callback. */ (done) => server.listen(0, '127.0.0.1', done));

        const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        write(base, 'bin/docker', fakeDocker);
        chmodSync(join(base, 'bin/docker'), 0o755);
        write(
          base,
          'agent.env',
          [
            `export REPOVIO_OPENCODE_URL=${url} REPOVIO_POLL_INTERVAL=20 REPOVIO_PROJECTS=${join(base, 'projects')}`,
            `export OPENCODE_PASSWORD=password ANTHROPIC_API_KEY=${modelKey}`,
          ].join('\n'),
        );
        mkdirSync(join(base, 'projects'));
        write(base, 'runner/agent-token', 'write-token');
        configure({ endpoint: url });
      },
    );

    afterEach(
      /** Restores the state after one test. */ async () => {
        await new Promise(/** Provides the callback. */ (done) => server.close(done));
        rmSync(base, { force: true, recursive: true });
      },
    );

    /** Write the allowlist of the host. */
    function configure(settings: object): void {
      const path = join(base, 'runner/agents.json');
      const current = existsSync(path)
        ? (JSON.parse(readFileSync(path, 'utf8')) as { 'owner/repository': object })['owner/repository']
        : {
            kinds: ['PLAN'],
            projects: [{ agent: 'OPENCODE', directory: 'shop', key: 'shop', model: { id: 'model' } }],
          };
      write(base, 'runner/agents.json', JSON.stringify({ 'owner/repository': { ...current, ...settings } }));
    }

    /** Run Git with a fixed identity. */
    function git(directory: string, ...args: string[]): string {
      const identity = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com'];
      return execFileSync('git', [...identity, '-C', directory, ...args], { encoding: 'utf8' }).trim();
    }

    /** Write a file, and its directory if necessary. */
    function write(directory: string, path: string, content: string): void {
      mkdirSync(dirname(join(directory, path)), { recursive: true });
      writeFileSync(join(directory, path), content);
    }

    /** Get the commit of a branch at the provider, or null. */
    function readBranch(name = branchName): string | null {
      return git(remote, 'for-each-ref', '--format=%(objectname)', `refs/heads/${name}`) || null;
    }

    /** Answer like the GitHub REST API. */
    function respondLikeGitHub(method: string, path: string, input: Record<string, unknown>): [number, unknown?] {
      if (path === '') return [200, { clone_url: remote, default_branch: 'main' }];
      if (path === '/issues/42') return [200, { title: 'Export orders' }];
      if (path === '/issues/43') return [200, { pull_request: {}, title: 'Export orders' }];
      if (path === '/issues/42/comments' && method === 'GET') return [200, comments];
      if (path === '/issues/42/comments') {
        if (failComment) return [500, { message: 'Broken' }];
        const id = comments.length + 1;
        comments.push({ body: input.body as string, html_url: `${issueUrl}#issuecomment-${id}`, id });
        return [201, comments.at(-1)];
      }
      if (path.startsWith('/issues/comments/')) {
        comments = comments.filter(/** Keeps matching entries. */ ({ id }) => id !== Number(path.split('/').at(-1)));
        return [204];
      }
      const ref = `refs/heads/${path.split('/heads/')[1]}`;
      if (method === 'DELETE') git(remote, 'update-ref', '-d', ref);
      else if (method === 'PATCH') git(remote, 'update-ref', ref, input.sha as string);
      if (method === 'DELETE') return [204];
      const sha = readBranch(ref.slice('refs/heads/'.length));
      return sha ? [200, { object: { sha } }] : [404, { message: 'Not Found' }];
    }

    /** Answer like OpenCode. The agent works as soon as it receives the prompt. */
    function respondLikeOpenCode(method: string, path: string, input: Record<string, unknown>): [number, unknown?] {
      const [id, action] = path.split('/').slice(3);
      if (!id) {
        const created = `ses_${sessions.size + 1}`;
        sessions.set(created, { directory: (input.location as { directory: string }).directory, prompts: [] });
        return [200, { data: { id: created } }];
      }
      if (id === 'active') return [200, { data: hangs ? Object.fromEntries(sessions) : {} }];
      const session = sessions.get(id);
      if (!session) return [404, {}];
      if (action === 'prompt') {
        session.prompts.push(input.text as string);
        session.outcome ??= 'succeeded';
        work(session.directory);
        return [200, { data: { time: { created: 1 } } }];
      }
      return [
        200,
        {
          data: { location: { directory: session.directory }, outcome: session.outcome, time: { idle: hangs ? 0 : 2 } },
        },
      ];
    }

    /** Run agent.sh like n8n does over SSH. */
    async function runAgent(...args: string[]): Promise<{ code: number; stdout: string }> {
      const child = spawn(join(integration, 'agent.sh'), args, {
        env: {
          REPOVIO_RUNNER_HOME: join(base, 'runner'),
          REPOVIO_RUNNER_STATE: join(base, 'state'),
          PATH: `${join(base, 'bin')}:${process.env.PATH}`,
        },
        stdio: ['ignore', 'pipe', 'inherit'],
      });
      let stdout = '';
      child.stdout.on('data', /** Provides the callback of on. */ (chunk: Buffer) => (stdout += chunk.toString()));
      return new Promise(
        /** Provides the callback. */ (done) =>
          child.on('close', /** Provides the callback of on. */ (code) => done({ code: code!, stdout })),
      );
    }

    /** Send a task in small parts and start it. */
    async function start(task: object = {}): Promise<string> {
      taskNumber += 1;
      const id = `0b8e0a52-54f3-4c57-9c8b-${String(taskNumber).padStart(12, '0')}`;
      const encoded = Buffer.from(
        JSON.stringify({
          branchName,
          codingAgent: 'OPENCODE',
          codingProjectKey: 'shop',
          expectedHeadSha: null,
          id,
          itemKind: 'ISSUE',
          kind: 'PLAN',
          number: 42,
          planBody: null,
          prompt: 'Plan the issue.',
          revision: 1,
          sessionId: null,
          timeLimitSeconds: 60,
          workItemId,
          ...task,
        }),
      ).toString('base64');
      const parts = encoded.match(/.{1,300}/g)!;
      for (const [index, part] of parts.entries()) await runAgent('put', id, String(index), part);
      expect(await runAgent('start', id, 'owner/repository', String(parts.length))).toEqual({
        code: 0,
        stdout: '{"running":true}\n',
      });
      return id;
    }

    /** Wait until a task has a result. */
    async function finish(id: string): Promise<Result> {
      for (let attempt = 0; attempt < 200; attempt += 1) {
        const { stdout } = await runAgent('status', id);
        const status = JSON.parse(stdout) as Result & { running?: true };
        if (!status.running) return status;
        await sleep(50);
      }
      throw new Error(readFileSync(join(base, 'state/agent/tasks', id, 'log'), 'utf8'));
    }

    /** Perform one complete task. */
    async function perform(task: object = {}): Promise<Result> {
      return finish(await start(task));
    }

    /** Require that a task left nothing at the provider. */
    function expectNothingPublished(): void {
      expect(readBranch()).toBeNull();
      expect(comments).toEqual([]);
    }

    it(
      'publishes the changed files on the branch and the summary on the issue',
      /** Verifies that it publishes the changed files on the branch and the summary on the issue. */ async () => {
        work = /** Provides the callback. */ (worktree) => {
          write(worktree, 'specs/ä/plan.md', '# Plan\n');
          write(worktree, 'index.js', 'newName();\n');
          rmSync(join(worktree, 'unused.js'));
          // Commits of the agent count like changed files.
          git(worktree, 'add', 'index.js');
          git(worktree, 'commit', '--quiet', '--message=agent');
          write(worktree, '.repovio/result.md', 'Update @scope/package and `@scope/code`.\n');
        };

        const result = await perform();

        expect(result).toEqual({
          errorCode: null,
          headSha: readBranch(),
          outcome: 'SUCCEEDED',
          plan: { body: 'Update @scope/package and `@scope/code`.', commentUrl: `${issueUrl}#issuecomment-1` },
          session: { agent: 'OPENCODE', id: 'ses_1' },
        });
        expect(git(remote, 'rev-parse', `${branchName}~1`)).toBe(headSha);
        expect(readBranch('main')).toBe(headSha);
        expect(
          git(remote, '-c', 'core.quotePath=false', 'diff', '--no-renames', '--name-status', 'main', branchName)
            .split('\n')
            .sort(),
        ).toEqual(['A\tspecs/ä/plan.md', 'D\tunused.js', 'M\tindex.js']);
        expect(comments).toHaveLength(1);
        expect(comments[0]!.body).toContain('Update @\u200Bscope/package and `@scope/code`.');
        const { directory, prompts } = sessions.get('ses_1')!;
        expect(directory).toBe(join(base, 'projects/shop.repovio', workItemId));
        expect(prompts[0]).toMatch(/^Plan the issue\.\n\nRules of the runner:[^]*\.repovio\/result\.md/);
      },
    );

    it(
      'continues the chat for a changed plan',
      /** Verifies that it continues the chat for a changed plan. */ async () => {
        const first = await perform();
        work = /** Provides the callback. */ (worktree) => {
          write(worktree, 'plan.md', 'second');
          write(worktree, '.repovio/result.md', 'Second plan');
        };

        const second = await perform({
          expectedHeadSha: first.headSha,
          planBody: 'My plan',
          revision: 2,
          sessionId: 'ses_1',
        });

        expect(second).toMatchObject({ outcome: 'SUCCEEDED', session: { id: 'ses_1' } });
        expect(git(remote, 'rev-parse', `${branchName}~1`)).toBe(first.headSha);
        expect(sessions.size).toBe(1);
        expect(sessions.get('ses_1')!.prompts[1]).not.toContain('My plan');
        expect(comments.map(/** Projects each entry. */ ({ body }) => /revision (\d)/.exec(body)![1])).toEqual([
          '1',
          '2',
        ]);
      },
    );

    it.each([
      ['is missing', /** Provides the callback. */ () => undefined],
      [
        'belongs to another directory',
        /** Provides the callback. */ () =>
          sessions.set('ses_9', { directory: '/projects/other', outcome: 'succeeded', prompts: [] }),
      ],
    ])(
      'starts a new chat with the current plan when the stored one %s',
      /** Verifies that it starts a new chat with the current plan when the stored one %s. */ async (_, prepare) => {
        prepare();

        const result = await perform({ planBody: 'The current plan', sessionId: 'ses_9' });

        expect(result.session!.id).not.toBe('ses_9');
        expect(sessions.get(result.session!.id)!.prompts[0]).toContain('The current plan');
        expect(sessions.get('ses_9')?.prompts ?? []).toEqual([]);
      },
    );

    it(
      'interrupts the agent at the time limit and keeps the chat',
      /** Verifies that it interrupts the agent at the time limit and keeps the chat. */ async () => {
        hangs = true;
        configure({ timeLimitMinutes: 0.02 });

        await expect(perform()).resolves.toEqual({
          errorCode: 'TIME_LIMIT',
          outcome: 'FAILED',
          session: { agent: 'OPENCODE', id: 'ses_1' },
        });
        expect(requests).toContain('POST /api/session/ses_1/interrupt');
        expectNothingPublished();
      },
    );

    it(
      'interrupts the agent of a cancelled task and publishes nothing',
      /** Verifies that it interrupts the agent of a cancelled task and publishes nothing. */ async () => {
        hangs = true;
        const id = await start();
        while (!requests.includes('POST /api/session/ses_1/prompt')) await sleep(20);

        await expect(runAgent('cancel', id)).resolves.toEqual({ code: 0, stdout: '{"cancelled":true}\n' });

        expect(requests).toContain('POST /api/session/ses_1/interrupt');
        expectNothingPublished();
      },
    );

    it(
      'removes a published result that Repovio refused',
      /** Verifies that it removes a published result that Repovio refused. */ async () => {
        const first = await perform();
        const id = await start({ expectedHeadSha: first.headSha, revision: 2, sessionId: 'ses_1' });
        await finish(id);
        // Repeated commands have no further effect.
        await runAgent('start', id, 'owner/repository', '1');
        expect(comments).toHaveLength(2);

        await runAgent('cancel', id);
        await runAgent('cancel', id);

        expect(readBranch()).toBe(first.headSha);
        expect(comments.map(/** Projects each entry. */ ({ id: commentId }) => commentId)).toEqual([1]);
      },
    );

    it(
      'replaces a published result that Repovio never received',
      /** Verifies that it replaces a published result that Repovio never received. */ async () => {
        const lost = await perform();
        const result = await perform();

        expect(result.outcome).toBe('SUCCEEDED');
        expect(result.headSha).toBe(readBranch());
        expect(git(remote, 'rev-parse', `${branchName}~1`)).toBe(headSha);
        expect(lost.outcome).toBe('SUCCEEDED');
        expect(comments).toHaveLength(1);
      },
    );

    it.each([
      [
        'a workflow',
        /** Provides the callback. */ (worktree: string) =>
          write(worktree, '.github/workflows/ci.yml', 'on: pull_request\n'),
      ],
      [
        'the settings of an agent',
        /** Provides the callback. */ (worktree: string) => write(worktree, 'app/.claude/settings.json', '{}'),
      ],
      [
        'a new link',
        /** Provides the callback. */ (worktree: string) => symlinkSync('/etc/passwd', join(worktree, 'secret')),
      ],
      [
        'an existing link',
        /** Provides the callback. */ (worktree: string) => {
          rmSync(join(worktree, 'link'));
          write(worktree, 'link', 'text');
        },
      ],
    ])(
      'discards everything when the agent changed %s',
      /** Verifies that it discards everything when the agent changed %s. */ async (_, change) => {
        work = /** Provides the callback. */ (worktree) => {
          write(worktree, '.repovio/result.md', 'My plan');
          change(worktree);
        };

        await expect(perform()).resolves.toMatchObject({ errorCode: 'NOT_ALLOWED', outcome: 'FAILED' });
        expectNothingPublished();
      },
    );

    it(
      'accepts a protected file that this host allows',
      /** Verifies that it accepts a protected file that this host allows. */ async () => {
        configure({ allowedPaths: ['.claude/skills/'] });
        work = /** Provides the callback. */ (worktree) => {
          write(worktree, '.repovio/result.md', 'My plan');
          write(worktree, '.claude/skills/plan/SKILL.md', 'Text');
        };

        await expect(perform()).resolves.toMatchObject({ outcome: 'SUCCEEDED' });
      },
    );

    it.each([
      ['NO_CHANGE', 'without a summary', /** Provides the callback. */ () => undefined],
      [
        'SESSION_FAILED',
        'with the key of the model',
        /** Provides the callback. */ (worktree: string) => write(worktree, '.repovio/result.md', `Key: ${modelKey}`),
      ],
      [
        'SESSION_FAILED',
        'of a failed chat',
        /** Provides the callback. */ (worktree: string) => {
          write(worktree, '.repovio/result.md', 'My plan');
          sessions.get('ses_1')!.outcome = 'failed';
        },
      ],
    ])(
      'reports %s for a result %s',
      /** Verifies that it reports %s for a result %s. */ async (errorCode, _, change) => {
        work = change;

        await expect(perform()).resolves.toMatchObject({ errorCode, outcome: 'FAILED', session: { id: 'ses_1' } });
        expectNothingPublished();
      },
    );

    it(
      'removes the commit when the comment fails',
      /** Verifies that it removes the commit when the comment fails. */ async () => {
        failComment = true;

        await expect(perform()).resolves.toMatchObject({ errorCode: 'INTERNAL', outcome: 'FAILED' });
        expectNothingPublished();
      },
    );

    it(
      'does not overwrite a branch that somebody else changed',
      /** Verifies that it does not overwrite a branch that somebody else changed. */ async () => {
        work = /** Provides the callback. */ (worktree) => {
          write(worktree, '.repovio/result.md', 'My plan');
          git(remote, 'update-ref', `refs/heads/${branchName}`, headSha);
        };

        await expect(perform()).resolves.toMatchObject({ errorCode: 'HEAD_CHANGED', outcome: 'FAILED' });
        expect(readBranch()).toBe(headSha);
        expect(comments).toEqual([]);

        await expect(perform()).resolves.toEqual({ errorCode: 'HEAD_CHANGED', outcome: 'FAILED' });
        expect(sessions.size).toBe(1);
      },
    );

    it.each([
      ['an unknown project', { codingProjectKey: '../shop' }],
      ['another agent', { codingAgent: 'CODEX' }],
      ['another kind', { kind: 'IMPLEMENT' }],
      ['another branch', { branchName: 'main' }],
      ['a pull request', { branchName: 'repovio/issue-43-1a2b3c4d', number: 43 }],
    ])(
      'starts no session for %s',
      /** Verifies that it starts no session for %s. */ async (_, task) => {
        await expect(perform(task)).resolves.toEqual({ errorCode: 'NOT_ALLOWED', outcome: 'FAILED' });
        expect(sessions.size).toBe(0);
        expectNothingPublished();
      },
    );

    describe.each([
      ['CLAUDE', 'claude'],
      ['CODEX', 'codex'],
      ['CUSTOM', 'custom'],
    ])(
      '%s',
      /** Groups scenarios for %s. */ (codingAgent, name) => {
        let calls: string;

        beforeEach(
          /** Prepares the state of one test. */ () => {
            calls = join(base, 'calls');
            const tool = join(base, 'tools', name);
            write(base, `tools/${name}`, fakeTool);
            chmodSync(tool, 0o755);
            const env = readFileSync(join(base, 'agent.env'), 'utf8');
            write(base, 'agent.env', `${env}\nexport TOOL_CALLS=${calls} PATH=${join(base, 'tools')}:$PATH`);
            configure({
              projects: [
                { agent: codingAgent, directory: 'shop', key: 'shop', ...(name === 'custom' && { command: [tool] }) },
              ],
            });
          },
        );

        /** Read the calls of the tool. */
        function readCalls(): { args: string[]; input: string; resumed: string | null }[] {
          return readFileSync(calls, 'utf8')
            .trim()
            .split('\n')
            .map(
              /** Projects each entry. */ (line) =>
                JSON.parse(line) as { args: string[]; input: string; resumed: string | null },
            );
        }

        it(
          'continues the chat of the first prompt',
          /** Verifies that it continues the chat of the first prompt. */ async () => {
            const first = await perform({ codingAgent });
            const second = await perform({
              codingAgent,
              expectedHeadSha: first.headSha,
              planBody: 'The current plan',
              sessionId: first.session!.id,
            });

            expect(first).toMatchObject({ outcome: 'SUCCEEDED', plan: { body: `Plan of ${name}` } });
            expect(second.session).toEqual({ agent: codingAgent, id: first.session!.id });
            expect(readCalls().map(/** Projects each entry. */ ({ resumed }) => resumed)).toEqual([
              null,
              first.session!.id,
            ]);
            expect(readCalls()[1]!.input).not.toContain('The current plan');
            expect(
              readCalls().some(/** Checks one entry. */ ({ args }) => args.join(' ').includes('Plan the issue')),
            ).toBe(false);
          },
        );

        it(
          'starts a new chat for a missing and for a foreign one',
          /** Verifies that it starts a new chat for a missing and for a foreign one. */ async () => {
            const first = await perform({ codingAgent });
            rmSync(`${calls}-chats`, { recursive: true });
            const task = { codingAgent, expectedHeadSha: first.headSha, planBody: 'The current plan' };

            const second = await perform({ ...task, sessionId: first.session!.id });
            const third = await perform({ ...task, expectedHeadSha: second.headSha, sessionId: 'foreign' });

            expect(readCalls().map(/** Projects each entry. */ ({ resumed }) => resumed)).toEqual([
              null,
              first.session!.id,
              null,
              null,
            ]);
            expect(readCalls()[2]!.input).toContain('The current plan');
            expect(second.session!.id).not.toBe(first.session!.id);
            expect(third.session!.id).not.toBe(second.session!.id);
          },
        );

        it(
          'stops all programs at the time limit and keeps the chat',
          /** Verifies that it stops all programs at the time limit and keeps the chat. */ async () => {
            const result = await perform({ codingAgent, prompt: 'HANG', timeLimitSeconds: 1 });

            expect(result).toMatchObject({ errorCode: 'TIME_LIMIT', session: { agent: codingAgent } });
            const shell = Number(readFileSync(`${calls}-shell`, 'utf8'));
            const status = join('/proc', String(shell), 'status');
            expect(!existsSync(status) || /State:\sZ/.test(readFileSync(status, 'utf8'))).toBe(true);
            expectNothingPublished();
          },
        );

        it(
          'reports a failed prompt and refuses a project of another agent',
          /** Verifies that it reports a failed prompt and refuses a project of another agent. */ async () => {
            await expect(perform({ codingAgent, prompt: 'FAIL' })).resolves.toMatchObject({
              errorCode: 'SESSION_FAILED',
            });
            await expect(perform()).resolves.toEqual({ errorCode: 'NOT_ALLOWED', outcome: 'FAILED' });
            // Repovio cannot choose the program or the directory.
            await perform({ codingAgent, command: ['touch', join(base, 'hacked')], directory: '../other' });
            expect(existsSync(join(base, 'hacked')) || existsSync(join(base, 'other'))).toBe(false);
          },
        );
      },
    );

    it(
      'refuses unsafe arguments',
      /** Verifies that it refuses unsafe arguments. */ async () => {
        const id = '0b8e0a52-54f3-4c57-9c8b-3f6f5f7a9d10';
        for (const args of [
          ['status', '../../etc'],
          ['put', id, '../1', 'YQ=='],
          ['put', id, '1', '$(id)'],
          ['start', id, 'owner/repository; id', '1'],
        ])
          expect((await runAgent(...args)).code).toBe(2);
        expect((await runAgent('status', id)).code).toBe(4);
      },
    );
  },
);
