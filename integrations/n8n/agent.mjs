// Prepares and publishes the work of an agent for one Repovio task. agent.sh starts this file in a container with the write
// token. It never runs Git in a directory of the agent, and it treats the result of the session as untrusted data.
//
// Usage: node agent.mjs <prepare|publish|discard>
//
// Input:  /work/task.json, /work/repository, /runner/agents.json, and the token in AGENT_TASK_TOKEN
// prepare: writes /work/session.json and /work/session.bundle for agent-session.mjs, or /work/result.json
// publish: reads /work/session-result.json and writes /work/result.json
// discard: removes a published result that Repovio did not accept
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ChangeError, stageChange } from './changes.mjs';

/** Expected end of a task that Repovio understands. */
class TaskError extends Error {
  /** Keep the code that Repovio stores beside the message. */
  constructor(errorCode, message) {
    super(message);
    this.errorCode = errorCode;
  }
}

const work = process.env.REPOVIO_WORK ?? '/work';
const gitDirectory = join(work, 'git');
const token = process.env.AGENT_TASK_TOKEN;
/** Read a JSON file. */
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const task = readJson(join(work, 'task.json'));
const repository = readFileSync(join(work, 'repository'), 'utf8').trim();
const allowlist = readJson(process.env.REPOVIO_AGENTS ?? '/runner/agents.json');
const settings = Object.hasOwn(allowlist, repository) ? allowlist[repository] : undefined;
const endpoint = (settings?.endpoint ?? 'https://api.github.com').replace(/\/*$/, '/');
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const maximumSummary = 60_000;

/** Call the provider. Redirects are refused, because a moved repository or issue is not the approved one. */
async function request(method, path, body) {
  const response = await fetch(new URL(`repos/${repository}${path && `/${path}`}`, endpoint), {
    body: body && JSON.stringify(body),
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    method,
    redirect: 'manual',
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  return { body: text ? JSON.parse(text) : null, status: response.status };
}

/** Call the provider and require one of the expected statuses. */
async function expect(statuses, method, path, body) {
  const response = await request(method, path, body);
  if (!statuses.includes(response.status))
    throw new Error(`${method} ${path} returned ${response.status}: ${response.body?.message ?? ''}`);
  return response;
}

/** Run Git in the clone of the runner. The token is in the environment, so that it is never stored or listed. */
function git(args, { authenticated = false, ...options } = {}) {
  const credentials = Buffer.from(`x-access-token:${token}`).toString('base64');
  const result = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    ...options,
    env: {
      ...process.env,
      ...(existsSync(gitDirectory) && { GIT_DIR: gitDirectory }),
      GIT_AUTHOR_EMAIL: 'repovio-runner@localhost',
      GIT_AUTHOR_NAME: 'Repovio runner',
      GIT_COMMITTER_EMAIL: 'repovio-runner@localhost',
      GIT_COMMITTER_NAME: 'Repovio runner',
      GIT_TERMINAL_PROMPT: '0',
      ...(authenticated && {
        GIT_CONFIG_COUNT: '1',
        GIT_CONFIG_KEY_0: 'http.extraHeader',
        GIT_CONFIG_VALUE_0: `Authorization: Basic ${credentials}`,
      }),
    },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`git ${args[0]} failed: ${result.stderr}`);
  return result.stdout;
}

/** Get the commit of the branch at the provider, or null when the branch does not exist. */
async function getHead() {
  const { body, status } = await expect([200, 404], 'GET', `git/ref/heads/${task.branchName}`);
  return status === 404 ? null : body.object.sha;
}

/** Require the commit that Repovio expects, so that no work of a person is overwritten. */
async function assertExpectedHead() {
  if ((await getHead()) !== task.expectedHeadSha) throw new TaskError('HEAD_CHANGED', 'The branch has another commit.');
}

/** Find the project in the configuration of this host. Repovio never sends a directory or a command. */
function getProject() {
  const project = settings?.projects?.find(
    /** Finds the matching entry. */ ({ agent, key }) => agent === task.codingAgent && key === task.codingProjectKey,
  );
  if (!project) throw new TaskError('NOT_ALLOWED', 'The agent and the project are not configured for this repository.');
  if (!/^\w[\w.-]*$/.test(project.directory)) throw new Error('The directory of the project is not valid.');
  return project;
}

/** Check everything that Repovio sent before the token is used. */
function assertAllowed() {
  if (!settings?.kinds?.includes(task.kind) || task.kind !== 'PLAN')
    throw new TaskError('NOT_ALLOWED', `${task.kind} is not allowed for ${repository}.`);
  if (
    task.itemKind !== 'ISSUE' ||
    !/^[1-9]\d{0,9}$/.test(task.number) ||
    !uuid.test(task.id) ||
    !uuid.test(task.workItemId) ||
    !new RegExp(`^repovio/issue-${task.number}-[0-9a-f]{8}$`).test(task.branchName) ||
    !(task.expectedHeadSha === null || /^[0-9a-f]{40,64}$/.test(task.expectedHeadSha))
  )
    throw new TaskError('NOT_ALLOWED', 'The task does not describe an approved issue.');
}

/** Clone the repository and describe the session. The agent gets the commits, but neither the token nor this clone. */
async function prepare() {
  const project = getProject();
  const { body: issue } = await expect([200], 'GET', `issues/${task.number}`);
  if (issue.pull_request) throw new TaskError('NOT_ALLOWED', `${task.number} is a pull request.`);
  await discardUnreported();
  await assertExpectedHead();

  const { body: remote } = await expect([200], 'GET', '');
  const branch = task.expectedHeadSha ? task.branchName : remote.default_branch;
  git(
    [
      'clone',
      '--quiet',
      '--bare',
      '--single-branch',
      '--no-tags',
      `--branch=${branch}`,
      '--',
      remote.clone_url,
      gitDirectory,
    ],
    {
      authenticated: true,
    },
  );
  const baseSha = git(['rev-parse', `refs/heads/${branch}`]).trim();
  if (task.expectedHeadSha && baseSha !== task.expectedHeadSha)
    throw new TaskError('HEAD_CHANGED', 'The branch has another commit.');
  git(['update-ref', 'refs/repovio/base', baseSha]);
  const bundle = join(work, 'session.bundle');
  git(['bundle', 'create', '--quiet', bundle, 'refs/repovio/base']);

  const minutes = Math.min(task.timeLimitSeconds / 60, settings.timeLimitMinutes ?? Infinity);
  const timeLimitSeconds = Math.round(minutes * 60);
  if (!(timeLimitSeconds > 0)) throw new Error('The time limit is not valid.');
  writeFileSync(join(work, 'session-seconds'), String(timeLimitSeconds));
  writeFileSync(
    join(work, 'session.json'),
    `${JSON.stringify({
      agent: task.codingAgent,
      baseSha,
      branchName: task.branchName,
      bundleBytes: readFileSync(bundle).length,
      command: project.command,
      directory: project.directory,
      model: project.model,
      planBody: task.planBody,
      prompt: task.prompt,
      sessionId: task.sessionId,
      timeLimitSeconds,
      title: `${repository}#${task.number}: ${issue.title}`.slice(0, 200),
      workItemId: task.workItemId,
    })}\n`,
  );
  return null;
}

/** Path of the note about the last published result of this work item. It exists before anything is published. */
const publishedPath = join(process.env.REPOVIO_PUBLISHED ?? '/published', `${task.workItemId}.json`);
/** Create the hidden note that identifies the comment of a task. */
const createMarker = (taskId) => `<!-- repovio-plan:${taskId} -->`;

/** Find the comment of a task. Only the runner knows the ID of the task before the comment exists. */
async function findComment(taskId) {
  for (let page = 1; ; page += 1) {
    const { body } = await expect([200], 'GET', `issues/${task.number}/comments?per_page=100&page=${page}`);
    const found = body.find(
      /** Finds the matching entry. */ (comment) => comment.body?.startsWith(createMarker(taskId)),
    );
    if (found || body.length < 100) return found;
  }
}

/** Remove the published result of this task. A later task may already have published another one. */
async function discard() {
  const published = existsSync(publishedPath) ? readJson(publishedPath) : undefined;
  if (published?.taskId === task.id) await remove(published);
}

/** Remove a published result. The branch is changed only while it still has the commit of the runner. */
async function remove({ branchName, headSha, previousHeadSha, taskId }) {
  const comment = await findComment(taskId);
  if (comment) await expect([204, 404], 'DELETE', `issues/comments/${comment.id}`);
  if ((await getHead()) === headSha) {
    const ref = `refs/heads/${branchName}`;
    if (previousHeadSha) await expect([200], 'PATCH', `git/${ref}`, { force: true, sha: previousHeadSha });
    else await expect([204, 422], 'DELETE', `git/${ref}`);
  }
  rmSync(publishedPath);
}

/** Remove the result of an earlier task that Repovio never received, for example because this host was offline. */
async function discardUnreported() {
  if (!existsSync(publishedPath)) return;
  const published = readJson(publishedPath);
  const wasExpected = published.branchName === task.branchName && published.previousHeadSha === task.expectedHeadSha;
  if (wasExpected && (await getHead()) === published.headSha) await remove(published);
}

/** Keep names of packages and people in the text of an agent from notifying anybody. Code stays unchanged. */
function withoutMentions(text) {
  return text
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map(/** Projects each entry. */ (part, index) => (index % 2 ? part : part.replace(/@(?=[a-z\d])/gi, '@\u200B')))
    .join('');
}

/** Post the summary on the issue, or find the comment when only the answer of the provider was lost. */
async function comment(summary, headSha) {
  const text = `${createMarker(task.id)}
### Plan, revision ${task.revision}

${withoutMentions(summary)}

---
Files: branch \`${task.branchName}\`, commit ${headSha}. Approve this plan or request changes in Repovio.`;
  try {
    return (await expect([201], 'POST', `issues/${task.number}/comments`, { body: text })).body;
  } catch (error) {
    const found = await findComment(task.id);
    if (found) return found;
    throw error;
  }
}

/** Create a commit from the changed files of the session, without a checkout. */
function createCommit(changes) {
  const parent = git(['rev-parse', 'refs/repovio/base']).trim();
  git(['read-tree', parent]);
  for (const change of changes) stageChange(git, change, settings.allowedPaths);
  const message = `docs: plan issue #${task.number}\n\nRevision ${task.revision} by the agent of Repovio.`;
  return git(['commit-tree', '-p', parent, '-m', message, git(['write-tree']).trim()]).trim();
}

/** Check the result of the session and publish it completely or not at all. */
async function publish() {
  getProject();
  const path = join(work, 'session-result.json');
  let result;
  try {
    result = readJson(path);
  } catch {
    throw new Error('The session ended without a readable result.');
  }
  const { changes, errorCode, sessionId, summary } = result;
  const session =
    typeof sessionId === 'string' && /^[\w.:-]{1,200}$/.test(sessionId)
      ? { agent: task.codingAgent, id: sessionId }
      : null;
  try {
    if (errorCode === 'TIME_LIMIT') throw new TaskError('TIME_LIMIT', 'The session was interrupted.');
    if (errorCode || !session) throw new TaskError('SESSION_FAILED', `The session failed: ${String(result.message)}`);
    if (typeof summary !== 'string' || !summary.trim()) throw new TaskError('NO_CHANGE', 'There is no summary.');
    if (!Array.isArray(changes) || changes.length > 500) throw new TaskError('NOT_ALLOWED', 'Too many files changed.');
    const headSha = createCommit(changes);
    const plan = await publishPlan(headSha, summary.trim().slice(0, maximumSummary));
    return { errorCode: null, headSha, outcome: 'SUCCEEDED', plan, session };
  } catch (error) {
    // The chat stays available for the user and a retry.
    return { ...createFailure(error), session };
  }
}

/** Push the commit and post the summary. A failure removes both again. */
async function publishPlan(headSha, summary) {
  await assertExpectedHead();
  writeFileSync(
    publishedPath,
    JSON.stringify({
      branchName: task.branchName,
      headSha,
      previousHeadSha: task.expectedHeadSha,
      taskId: task.id,
    }),
  );
  const ref = `refs/heads/${task.branchName}`;
  try {
    // The push is refused when the branch changed since the last check.
    const lease = `--force-with-lease=${ref}:${task.expectedHeadSha ?? ''}`;
    git(['push', '--quiet', '--no-verify', lease, 'origin', `${headSha}:${ref}`], { authenticated: true });
    const { html_url: commentUrl } = await comment(summary, headSha);
    return { body: summary, commentUrl };
  } catch (error) {
    await discard();
    await assertExpectedHead();
    throw error;
  }
}

/** Describe the end of a task that did not succeed. */
function createFailure(error) {
  console.error(error instanceof TaskError ? `${error.errorCode}: ${error.message}` : error);
  if (error instanceof ChangeError) return { errorCode: 'NOT_ALLOWED', outcome: 'FAILED' };
  return { errorCode: error instanceof TaskError ? error.errorCode : 'INTERNAL', outcome: 'FAILED' };
}

const phases = { discard, prepare, publish };
const phase = process.argv[2];
if (phase === 'discard') {
  assertAllowed();
  await discard();
} else {
  let result;
  try {
    assertAllowed();
    result = await phases[phase]();
  } catch (error) {
    result = createFailure(error);
  }
  if (result) writeFileSync(join(work, 'result.json'), JSON.stringify(result));
}
