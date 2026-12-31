/**
 * Search workflow runs by their title, workflow, and repository.
 *
 * @param text - Text that the user entered.
 * @returns A filter for the list of workflow runs, or undefined without a text.
 */
export function workflowRunSearchWhere(text: string): Record<string, unknown> | undefined {
  const value = text.trim();
  if (!value) return undefined;
  const contains = { contains: value, mode: 'insensitive' };
  return {
    OR: [
      { displayTitle: contains },
      { workflowName: contains },
      { repository: { name: contains } },
      { repository: { owner: contains } },
    ],
  };
}
