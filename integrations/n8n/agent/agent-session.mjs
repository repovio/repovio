// Runs one task of an agent in its worktree and collects the changed files. agent.sh starts this file in the container of
// the agent, which has no access to the provider. The runner checks everything that this file returns.
//
// Input:  standard input with one line of JSON, followed by a Git bundle. When it ends, the runner cancelled the task.
// Output: one JSON object with the chat, the summary, and the changed files, or with TIME_LIMIT or SESSION_FAILED
import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clearTimeout, setTimeout } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';

const pollInterval = Number(process.env.REPOVIO_POLL_INTERVAL ?? 5_000);
/** Volume with one clone per project and one worktree per issue. */
const projects = process.env.REPOVIO_PROJECTS ?? '/projects';
const openCodeUrl = process.env.REPOVIO_OPENCODE_URL ?? 'http://127.0.0.1:4096';
const maximumBytes = 10 * 1024 * 1024;
const resultPath = '.repovio/result.md';
/** Ends when the time limit is reached or the runner cancels the task. */
const stop = new globalThis.AbortController();

/** Expected end of a session without a result. */
class SessionError extends Error {
  /** Keep the code that Repovio stores beside the message. */
  constructor(errorCode, message) {
    super(message);
    this.errorCode = errorCode;
  }
}

/** Read the task and the bundle. The input stays open, because its end cancels the task. */
async function readInput() {
  const chunks = [];
  let task;
  let size = 0;
  return new Promise(
    /** Provides the callback. */ (resolve, reject) => {
      process.stdin.on(
        'data',
        /** Provides the callback of on. */ (chunk) => {
          chunks.push(chunk);
          size += chunk.length;
          if (!task) {
            const start = Buffer.concat(chunks);
            const end = start.indexOf('\n');
            if (end < 0) return;
            task = JSON.parse(start.subarray(0, end).toString('utf8'));
            chunks.splice(0, chunks.length, start.subarray(end + 1));
            size = start.length - end - 1;
          }
          if (size >= task.bundleBytes) resolve({ bundle: Buffer.concat(chunks), task });
        },
      );
      process.stdin.on(
        'end',
        /** Provides the callback of on. */ () => {
          stop.abort('CANCELLED');
          reject(new Error('The task was cancelled.'));
        },
      );
    },
  );
}

/** Run Git without hooks. */
function git(directory, args, options = {}) {
  const result = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'gc.auto=0', '-C', directory, ...args], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`git ${args[0]} failed: ${result.stderr}`);
  return result.stdout;
}

/** Remove worktrees that were not used for a month. A later task creates them again, and their chats stay. */
function removeOldWorktrees(directory, current) {
  const oldest = Date.now() - 30 * 24 * 60 * 60 * 1_000;
  for (const name of readdirSync(`${directory}.repovio`)) {
    const path = join(`${directory}.repovio`, name);
    if (!name.endsWith('.json') && path !== current && statSync(path).mtimeMs < oldest)
      rmSync(path, { force: true, recursive: true });
  }
}

/** Prepare the worktree of the issue with exactly the files of the base commit. Ignored files, such as packages, stay. */
function prepareWorktree({ baseSha, branchName, workItemId, ...task }, bundle) {
  const directory = join(projects, task.directory);
  const worktree = join(`${directory}.repovio`, workItemId);
  mkdirSync(`${directory}.repovio`, { recursive: true });
  if (!existsSync(join(directory, '.git'))) git('/', ['init', '--quiet', directory]);
  const temporary = mkdtempSync(join(tmpdir(), 'repovio-'));
  try {
    writeFileSync(join(temporary, 'bundle'), bundle);
    git(directory, [
      'fetch',
      '--quiet',
      '--no-tags',
      '--no-write-fetch-head',
      join(temporary, 'bundle'),
      `+refs/repovio/base:refs/repovio/${workItemId}`,
    ]);
  } finally {
    rmSync(temporary, { recursive: true });
  }
  removeOldWorktrees(directory, worktree);
  git(directory, ['worktree', 'prune']);
  try {
    if (!existsSync(join(worktree, '.git'))) throw new Error('There is no worktree yet.');
    git(worktree, ['reset', '--quiet', '--hard']);
    git(worktree, ['clean', '--quiet', '-ffd']);
    git(worktree, ['checkout', '--quiet', '--force', '-B', branchName, baseSha]);
  } catch {
    // Also repairs a worktree that the agent damaged.
    rmSync(worktree, { force: true, recursive: true });
    git(directory, ['worktree', 'prune']);
    git(directory, ['worktree', 'add', '--quiet', '--force', '-B', branchName, worktree, baseSha]);
  }
  rmSync(join(worktree, '.repovio'), { force: true, recursive: true });
  mkdirSync(join(worktree, '.repovio'));
  return worktree;
}

/** Add the rules of the runner. A new chat also gets the current plan, because it does not know it. */
function createPrompt({ planBody, prompt }, isNew) {
  const plan =
    isNew && planBody
      ? `\n\nThis is a new chat. The current plan is below, and its files are in this directory.\n\n${planBody}`
      : '';
  return `${prompt}${plan}

Rules of the runner:
- Work only in the current directory. The runner collects all changed files when you are finished.
- Write your complete summary as Markdown to ${resultPath}. Without this file, your work is discarded. The runner does not
  commit the file.
- Do not change .github, and do not change settings, skills, or tools of agents, such as .claude, .codex, or .opencode. Do
  not add symbolic links or submodules. Such a change discards your work.
- Nobody answers questions while you work.`;
}

/** Call OpenCode and return the status and the data of the response. */
async function request(method, path, body) {
  const response = await fetch(new URL(path, openCodeUrl), {
    body: body && JSON.stringify(body),
    headers: {
      authorization: `Basic ${Buffer.from(`opencode:${process.env.OPENCODE_PASSWORD}`).toString('base64')}`,
      'content-type': 'application/json',
    },
    method,
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`${method} ${path} returned ${response.status}: ${text.slice(0, 500)}`);
  return text ? JSON.parse(text).data : {};
}

/** Continue the chat in OpenCode if it belongs to this worktree, or start a new one. */
async function runOpenCode(task, worktree, setSession) {
  const stored = task.sessionId && (await request('GET', `/api/session/${encodeURIComponent(task.sessionId)}`));
  const isKnown = stored?.location?.directory === worktree;
  const id = isKnown
    ? task.sessionId
    : (
        await request('POST', '/api/session', {
          location: { directory: worktree },
          model: task.model,
          // The container limits the agent. Nobody could answer a question.
          permissions: [
            { action: '*', effect: 'allow', resource: '*' },
            { action: 'question', effect: 'deny', resource: '*' },
          ],
          title: task.title,
        })
      ).id;
  setSession(id);
  try {
    // A person may still use the chat. Its files belong to this task now.
    if (isKnown) await request('POST', `/api/session/${id}/interrupt`);
    const { time } = await request('POST', `/api/session/${id}/prompt`, { text: createPrompt(task, !isKnown) });
    let errors = 0;
    for (;;) {
      await sleep(pollInterval, undefined, { signal: stop.signal });
      try {
        const current = await request('GET', `/api/session/${id}`);
        const isActive = Object.hasOwn(await request('GET', '/api/session/active'), id);
        errors = 0;
        // The outcome of an earlier prompt stays until this one ends.
        if (isActive || !(current.time?.idle >= time.created)) continue;
        if (current.outcome !== 'succeeded') throw new SessionError('SESSION_FAILED', `Outcome: ${current.outcome}`);
        return;
      } catch (error) {
        errors += 1;
        if (error instanceof SessionError || errors === 5) throw error;
      }
    }
  } catch (error) {
    await request('POST', `/api/session/${id}/interrupt`).catch(/** Handles the failure. */ () => undefined);
    throw error;
  }
}

/** Stop all programs that a tool started. Tools give their shells an own process group, but the environment stays. */
function killPrograms(marker) {
  for (const pid of readdirSync('/proc').filter(/** Keeps matching entries. */ (name) => /^\d+$/.test(name))) {
    try {
      if (readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').includes(marker))
        process.kill(Number(pid), 'SIGKILL');
    } catch {
      // The program has ended or belongs to the system.
    }
  }
}

/**
 * Run a command-line tool in the worktree with the prompt as its input.
 *
 * `onLine` gets every line of the output. When the task is interrupted, the tool can store its chat first.
 */
async function runTool(command, args, { env, input, onLine, worktree }) {
  const marker = `REPOVIO_TASK=${randomUUID()}`;
  const child = spawn(command, args, {
    cwd: worktree,
    env: { ...process.env, ...env, REPOVIO_TASK: marker.slice(marker.indexOf('=') + 1) },
  });
  let timer;
  /** Ask the tool to stop, and end it if it does not react. */
  const interrupt = () => {
    child.kill('SIGTERM');
    timer = setTimeout(/** Runs after the delay. */ () => child.kill('SIGKILL'), 5_000);
  };
  stop.signal.addEventListener('abort', interrupt);
  let errors = '';
  let rest = '';
  child.stderr
    .setEncoding('utf8')
    .on('data', /** Provides the callback of on. */ (text) => (errors = (errors + text).slice(-20_000)));
  child.stdout.setEncoding('utf8').on(
    'data',
    /** Provides the callback of on. */ (text) => {
      const lines = (rest + text).split('\n');
      rest = lines.pop();
      lines.forEach(onLine);
    },
  );
  // The tool may end without reading its input.
  child.stdin.on('error', /** Provides the callback of on. */ () => undefined).end(input);
  try {
    const code = await new Promise(
      /** Provides the callback. */ (resolve, reject) => {
        child.on('error', reject);
        // Programs in the background would keep the output open.
        child.on('exit', /** Provides the callback of on. */ () => killPrograms(marker));
        child.on('close', resolve);
        if (stop.signal.aborted) interrupt();
      },
    );
    if (rest) onLine(rest);
    if (stop.signal.aborted) throw new Error('Interrupted');
    return { code, errors };
  } finally {
    clearTimeout(timer);
    stop.signal.removeEventListener('abort', interrupt);
  }
}

/** Parse a line of JSON. Tools also print other text. */
function parseLine(line) {
  try {
    return JSON.parse(line) ?? {};
  } catch {
    return {};
  }
}

/** Perform one prompt with Claude Code. */
async function runClaude({ model }, options) {
  // Claude Code removes chats after 30 days by default, but an approval can take longer.
  const settings = JSON.stringify({ cleanupPeriodDays: 3_650 });
  const args = ['-p', '--output-format', 'json', '--permission-mode', 'bypassPermissions', '--settings', settings];
  if (model) args.push('--model', model);
  const sessionId = options.sessionId ?? randomUUID();
  args.push(options.sessionId ? '--resume' : '--session-id', sessionId);
  options.setSession(sessionId);
  let result = {};
  const { code, errors } = await runTool('claude', args, {
    ...options,
    /** Read one line of the output. */
    onLine: (line) => {
      const event = parseLine(line);
      if (event.type === 'result') result = event;
    },
  });
  if (options.sessionId && errors.includes('No conversation found')) return { isMissing: true };
  return { isFailed: code !== 0 || result.is_error !== false, message: result.result ?? errors };
}

/** Perform one prompt with Codex. The container replaces the sandbox of Codex, which cannot start in it. */
async function runCodex({ model }, options) {
  const args = ['exec', '--json', '--dangerously-bypass-approvals-and-sandbox'];
  if (model) args.push('--model', model);
  if (options.sessionId) args.push('resume', options.sessionId);
  let last = {};
  const { code, errors } = await runTool('codex', [...args, '-'], {
    ...options,
    /** Read one line of the output. */
    onLine: (line) => {
      const event = parseLine(line);
      if (event.type === 'thread.started') options.setSession(event.thread_id);
      if (event.type?.startsWith('turn.')) last = event;
    },
  });
  if (options.sessionId && errors.includes('no rollout found')) return { isMissing: true };
  const isFailed = code !== 0 || last.type !== 'turn.completed';
  return { isFailed, message: last.error?.message ?? errors };
}

/**
 * Perform one prompt with the script of the administrator.
 *
 * The script gets the prompt as its input and the chat to continue in REPOVIO_SESSION_ID. Its first line of output is the
 * ID of the chat. Exit code 44 means that the chat does not exist anymore.
 */
async function runCustom({ command }, options) {
  if (!Array.isArray(command)) throw new Error('The command of the custom agent is not configured.');
  let isKnown = false;
  const { code, errors } = await runTool(command[0], command.slice(1), {
    ...options,
    env: { REPOVIO_SESSION_ID: options.sessionId ?? '' },
    /** Read one line of the output. */
    onLine: (line) => {
      if (!isKnown) options.setSession(line.trim());
      isKnown = true;
    },
  });
  if (options.sessionId && code === 44) return { isMissing: true };
  return { isFailed: code !== 0, message: errors };
}

/**
 * Use a tool that performs one prompt per call.
 *
 * These tools do not report the directory of a chat, so a note beside the worktree connects both.
 */
function withTool(run) {
  return /** Provides the callback. */ async (task, worktree, setSession) => {
    const notePath = `${worktree}.json`;
    const note = existsSync(notePath) ? readFileSync(notePath, 'utf8') : '';
    /** Describe the session that belongs to a worktree. */
    const createNote = (id) => JSON.stringify({ agent: task.agent, sessionId: id });
    const isKnown = Boolean(task.sessionId) && note === createNote(task.sessionId);
    const options = {
      /** Report the session and remember it beside the worktree. */
      setSession: (id) => {
        setSession(id);
        writeFileSync(notePath, createNote(id));
      },
      worktree,
    };
    let result = { isMissing: true };
    if (isKnown) {
      setSession(task.sessionId);
      result = await run(task, { ...options, input: createPrompt(task, false), sessionId: task.sessionId });
    }
    if (result.isMissing) result = await run(task, { ...options, input: createPrompt(task, true), sessionId: null });
    if (result.isFailed) throw new SessionError('SESSION_FAILED', result.message);
  };
}

const agents = {
  CLAUDE: withTool(runClaude),
  CODEX: withTool(runCodex),
  CUSTOM: withTool(runCustom),
  OPENCODE: runOpenCode,
};

/** List the files that differ from the base commit, also when the agent created commits. */
function collectChanges({ baseSha }, worktree) {
  const temporary = mkdtempSync(join(tmpdir(), 'repovio-'));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: join(temporary, 'index') };
    git(worktree, ['read-tree', baseSha], { env });
    git(worktree, ['add', '--all', '--', '.', ':(exclude).repovio'], { env });
    const entries = git(worktree, ['diff-index', '--cached', '--raw', '--no-renames', '--no-abbrev', '-z', baseSha], {
      env,
    });
    const parts = entries.split('\0').slice(0, -1);
    const changes = [];
    let size = 0;
    for (let index = 0; index < parts.length; index += 2) {
      const [, mode, , object, status] = parts[index].split(' ');
      const path = parts[index + 1];
      if (status === 'D') changes.push({ content: null, path });
      // The runner refuses links and submodules, so their content is not necessary.
      else if (!mode.startsWith('100')) changes.push({ content: '', mode, path });
      else {
        const content = git(worktree, ['cat-file', 'blob', object], { encoding: 'buffer' });
        size += content.length;
        if (size > maximumBytes) throw new SessionError('SESSION_FAILED', 'The changed files are too large.');
        changes.push({ content: content.toString('base64'), mode, path });
      }
    }
    return changes;
  } finally {
    rmSync(temporary, { force: true, recursive: true });
  }
}

/** Stop an accidental publication of a credential. This is no protection against an agent that hides it. */
function assertNoCredentials(texts) {
  const secrets = Object.entries(process.env)
    .filter(
      /** Keeps matching entries. */ ([name, value]) => /(KEY|PASSWORD|SECRET|TOKEN)$/.test(name) && value.length >= 8,
    )
    .map(/** Projects each entry. */ ([, value]) => value);
  if (
    texts.some(
      /** Checks one entry. */ (text) => secrets.some(/** Checks one entry. */ (secret) => text.includes(secret)),
    )
  )
    throw new SessionError('SESSION_FAILED', 'The result contains a credential of the agent.');
}

/** Perform the task and describe its result. */
async function main() {
  const { bundle, task } = await readInput();
  const timer = setTimeout(/** Runs after the delay. */ () => stop.abort('TIME_LIMIT'), task.timeLimitSeconds * 1_000);
  let sessionId = null;
  try {
    const worktree = prepareWorktree(task, bundle);
    await agents[task.agent](task, worktree, /** Provides the callback of the call. */ (id) => (sessionId = id));
    const path = join(worktree, resultPath);
    const summary = existsSync(path) ? readFileSync(path, 'utf8') : '';
    const changes = collectChanges(task, worktree);
    assertNoCredentials([
      summary,
      ...changes.map(/** Projects each entry. */ ({ content }) => Buffer.from(content ?? '', 'base64').toString()),
    ]);
    return { changes, sessionId, summary };
  } catch (error) {
    if (stop.signal.aborted) return { errorCode: stop.signal.reason, message: 'Interrupted', sessionId };
    return {
      errorCode: error.errorCode ?? 'SESSION_FAILED',
      message: String(error.message).slice(0, 2_000),
      sessionId,
    };
  } finally {
    clearTimeout(timer);
  }
}

const result = await main();
process.stdout.write(JSON.stringify(result), /** Provides the callback of write. */ () => process.exit());
