import type { Page } from '@playwright/test';

import { mockLocalization } from './localization';

/** Build one inbox entry with its content and history. */
export function createItem(id: string, overrides: Record<string, unknown> = {}) {
  const kind = (overrides.kind as string | undefined) ?? 'ISSUE';
  const number = id.replace(/\D/g, '');
  const title = (overrides.title as string | undefined) ?? `Item ${number}`;
  const base = {
    assignees: [],
    author: { avatarUrl: null, displayName: null, url: 'https://github.test/octo', username: 'octo' },
    body: `## Problem\n\nDescription of ${title}`,
    closedAt: null,
    id: `subject-${number}`,
    labels: [{ color: '1d76db', description: null, name: 'enhancement' }],
    number,
    providerCreatedAt: '2026-12-28T10:00:00.000Z',
    providerType: 'GITHUB',
    providerUpdatedAt: '2026-12-28T10:00:00.000Z',
    repositoryId: 'repository-1',
    repositoryName: 'shop',
    repositoryOwner: 'example',
    state: 'OPEN',
    title,
    url: `https://github.test/example/shop/issues/${number}`,
  };
  return {
    agentTaskStatus: null as string | null,
    approvalBlocker: null as string | null,
    branchName: null as string | null,
    decisions: ['APPROVE', 'REJECT'],
    excerpt: `Problem Description of ${title}`,
    fingerprint: number.padEnd(64, 'a'),
    history: [
      {
        comment: null as string | null,
        createdAt: '2026-12-28T10:00:00.000Z',
        decision: null,
        fromState: null,
        id: `transition-${id}`,
        reason: 'FOUND',
        toState: 'NEW',
        username: null,
      },
    ],
    id,
    issue: kind === 'ISSUE' ? { ...base, milestone: 'v2' } : null,
    kind,
    mergesAfterApproval: false,
    plans: [] as object[],
    plansAfterApproval: false,
    number,
    providerCreatedAt: '2026-12-28T10:00:00.000Z',
    pullRequest:
      kind === 'PULL_REQUEST'
        ? {
            ...base,
            draft: false,
            mergedAt: null,
            sourceBranch: 'feature/export',
            targetBranch: 'main',
            workflowApprovalRequired: false,
            workflowStatus: 'SUCCESS',
          }
        : null,
    repositoryId: 'repository-1',
    repositoryName: 'shop',
    repositoryOwner: 'example',
    session: null as object | null,
    state: 'NEW',
    stateChangedAt: '2026-12-28T10:00:00.000Z',
    stateReason: 'FOUND' as string | null,
    title,
    updateRequestId: null,
    ...overrides,
  };
}

/** Entry served by the mocked API. */
export type Item = ReturnType<typeof createItem>;

const viewStates: Record<string, string[]> = {
  FINISHED: ['DONE', 'REJECTED'],
  IN_PROGRESS: ['APPROVED', 'IN_PROGRESS', 'IN_REVIEW'],
  NEEDS_DECISION: ['NEW', 'PLANNED', 'FAILED'],
};

/** Mock the authenticated shell and an inbox that changes with decisions. */
export async function mockInbox(page: Page, items: Item[], role: 'MANAGER' | 'VIEWER' = 'MANAGER'): Promise<void> {
  /** Wrap entries in one result page. */
  const createPage = (entries: object[]) => ({
    items: entries,
    meta: { hasNextPage: false, hasPrevPage: false, itemCount: entries.length, page: 1, pageCount: 1, perPage: 100 },
  });
  /** Select the entries of one view. */
  const inView = (view: string) =>
    items.filter(/** Keeps matching entries. */ ({ state }) => viewStates[view]?.includes(state));
  await mockLocalization(page, { role });
  await page.route(
    /\/api\/v1\/repositories(?:\?.*)?$/,
    /** Answers the intercepted request. */ (route) =>
      route.fulfill({
        json: createPage([
          { id: 'repository-1', name: 'shop', owner: 'example' },
          { id: 'repository-2', name: 'api', owner: 'example' },
        ]),
      }),
  );
  await page.route(
    '**/api/v1/work-items/summary',
    /** Answers the intercepted request. */ (route) =>
      route.fulfill({
        json: {
          finished: inView('FINISHED').length,
          inProgress: inView('IN_PROGRESS').length,
          needsDecision: inView('NEEDS_DECISION').length,
        },
      }),
  );
  await page.route(
    /\/api\/v1\/work-items\?/,
    /** Answers the intercepted request. */ (route) => {
      const query = new URL(route.request().url()).searchParams;
      const kind = query.get('kind');
      const repositoryId = query.get('repositoryId');
      return route.fulfill({
        json: createPage(
          inView(query.get('view') ?? '').filter(
            /** Keeps matching entries. */ (item) =>
              (!kind || item.kind === kind) && (!repositoryId || item.repositoryId === repositoryId),
          ),
        ),
      });
    },
  );
  await page.route(
    '**/api/v1/work-items/reject',
    /** Answers the intercepted request. */ (route) => {
      const { ids } = route.request().postDataJSON() as { ids: string[] };
      for (const item of items)
        if (ids.includes(item.id)) Object.assign(item, { decisions: ['RECONSIDER'], state: 'REJECTED' });
      return route.fulfill({ json: { rejectedIds: ids } });
    },
  );
  await page.route(
    /\/api\/v1\/work-items\/item-\d+$/,
    /** Answers the intercepted request. */ (route) => {
      const item = items.find(/** Finds the matching entry. */ ({ id }) => route.request().url().endsWith(`/${id}`));
      return item ? route.fulfill({ json: item }) : route.fulfill({ json: {}, status: 404 });
    },
  );
  await page.route(
    /\/api\/v1\/work-items\/item-\d+\/comments$/,
    /** Answers the intercepted request. */ (route) =>
      route.fulfill({
        json: {
          comments: [
            {
              author: { avatarUrl: null, displayName: null, url: null, username: 'reviewer' },
              body: 'A **semicolon** works best.',
              createdAt: '2026-12-28T11:00:00.000Z',
              id: '1',
              url: 'https://github.test/comment',
            },
          ],
          state: 'AVAILABLE',
          truncated: false,
        },
      }),
  );
  await page.route(
    /\/api\/v1\/work-items\/item-\d+\/decisions$/,
    /** Answers the intercepted request. */ (route) => {
      const { comment, fingerprint, kind } = route.request().postDataJSON() as {
        comment?: string;
        fingerprint: string;
        kind: string;
      };
      const item = items.find(/** Finds the matching entry. */ ({ id }) => route.request().url().includes(`/${id}/`))!;
      if (fingerprint !== item.fingerprint) return route.fulfill({ json: {}, status: 409 });
      const [state, decisions] = {
        APPROVE: ['APPROVED', ['WITHDRAW']],
        APPROVE_PLAN: ['IN_PROGRESS', ['WITHDRAW']],
        RECONSIDER: ['NEW', ['APPROVE', 'REJECT']],
        REJECT: ['REJECTED', ['RECONSIDER']],
        REQUEST_CHANGES: ['APPROVED', ['WITHDRAW']],
        RETRY: ['APPROVED', ['WITHDRAW']],
        WITHDRAW: ['NEW', ['APPROVE', 'REJECT']],
      }[kind] as [string, string[]];
      const transition = { ...item.history[0]!, fromState: item.state, toState: state };
      item.history.push({
        ...transition,
        comment: comment ?? null,
        decision: kind,
        id: `${kind}-${item.history.length}`,
        username: 'tobi',
      } as never);
      Object.assign(item, { decisions, state });
      return route.fulfill({ json: item });
    },
  );
}
