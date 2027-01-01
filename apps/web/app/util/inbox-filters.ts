import type { LocationQuery } from 'vue-router';

import type { WorkItemKind, WorkItemQuery, WorkItemView } from '~/types/api/resources';

/** Views of the inbox in their displayed order. */
export const workItemViews: WorkItemView[] = ['NEEDS_DECISION', 'IN_PROGRESS', 'FINISHED'];
const workItemKinds: WorkItemKind[] = ['ISSUE', 'PULL_REQUEST'];

/** Read the inbox filters from the address and ignore unknown values. */
export function parseInboxFilters(query: LocationQuery): WorkItemQuery {
  return {
    kind: workItemKinds.find(/** Finds the matching entry. */ (kind) => kind === query.kind),
    repositoryId: typeof query.repository === 'string' ? query.repository : undefined,
    view: workItemViews.find(/** Finds the matching entry. */ (view) => view === query.view) ?? 'NEEDS_DECISION',
  };
}

/** Write the inbox filters to the address and omit defaults. */
export function createInboxQuery({ kind, repositoryId, view }: WorkItemQuery): Record<string, string> {
  return {
    ...(view === 'NEEDS_DECISION' ? {} : { view }),
    ...(kind ? { kind } : {}),
    ...(repositoryId ? { repository: repositoryId } : {}),
  };
}
