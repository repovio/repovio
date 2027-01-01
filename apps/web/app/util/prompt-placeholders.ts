/** Placeholders of a text that prevent it from being saved. */
export interface PlaceholderProblems {
  missing: string[];
  unknown: string[];
}

/** Write a placeholder the way it appears in a prompt. */
export function formatPlaceholder(name: string): string {
  return `{{${name}}}`;
}

/**
 * Find placeholders that the API would refuse.
 *
 * @param body - Text of the prompt.
 * @param placeholders - Placeholders that exist for this kind of task.
 * @param required - Placeholders that the text must contain.
 * @returns The unknown and the missing placeholders.
 */
export function findPlaceholderProblems(
  body: string,
  placeholders: readonly string[],
  required: readonly string[],
): PlaceholderProblems {
  const found = new Set(
    [...body.matchAll(/\{\{([^{}]*)\}\}/gu)].map(/** Projects each entry. */ ([, name]) => name!.trim()),
  );
  return {
    missing: required.filter(/** Keeps matching entries. */ (name) => !found.has(name)),
    unknown: [...found].filter(/** Keeps matching entries. */ (name) => !placeholders.includes(name)),
  };
}
