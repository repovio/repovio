// Checks and stages files that a coding session changed. The session is not trusted, so nothing here reads its directory.
// Used by apply.mjs and agent.mjs.

/** The session changed something that needs a person. */
export class ChangeError extends Error {}

const gitNames = new Set(['', '.', '..', '.git', '.gitmodules']);
/** Directories and files that start programs: workflows of the provider, and settings, hooks, and tools of agents. */
const automationNames =
  /^(\.agents|\.claude|\.codex|\.cursor|\.gemini|\.opencode|\.mcp\.json|\.claude\.json|opencode\.jsonc?)$/;

/** Report whether a path could start a program or change the repository outside of its files. */
function isProtected(path, allowedPaths) {
  const segments = path.toLowerCase().split('/');
  if (segments.some(/** Checks one entry. */ (segment) => gitNames.has(segment))) return true;
  if (
    allowedPaths.some(
      /** Checks one entry. */ (allowed) => path === allowed || (allowed.endsWith('/') && path.startsWith(allowed)),
    )
  )
    return false;
  return (
    segments[0] === '.github' || segments.some(/** Checks one entry. */ (segment) => automationNames.test(segment))
  );
}

/**
 * Stage one regular file. Links, submodules, and protected files must stay unchanged.
 *
 * `git` runs Git in the clone of the runner and returns its output. `content` is Base64, or null for a deleted file.
 */
export function stageChange(git, { content, mode, path }, allowedPaths = []) {
  if (typeof path !== 'string' || path.includes('\0') || isProtected(path, allowedPaths))
    throw new ChangeError(`The session must not change ${JSON.stringify(path)}.`);
  const currentMode = /^(\d+) /.exec(git(['ls-files', '--stage', '--', `:(literal)${path}`]))?.[1];
  const newMode = mode ?? currentMode ?? '100644';
  if ((currentMode && !currentMode.startsWith('100')) || !['100644', '100755'].includes(newMode))
    throw new ChangeError(`${path} is not a regular file.`);
  if (content === null)
    // Unlike --force-remove, this works in a bare clone.
    return void git(['update-index', '-z', '--index-info'], { input: `0 ${'0'.repeat(40)}\t${path}\0` });
  // Applies the line endings of .gitattributes, but no filter, because the clone configures none.
  const object = git(['hash-object', '-w', '--stdin', `--path=${path}`], { input: Buffer.from(content, 'base64') });
  git(['update-index', '--add', '--cacheinfo', `${newMode},${object.trim()},${path}`]);
}
