import { z } from 'zod';

import { workItemStates } from './work-item-states.js';
import { ApiIssueSchema, ApiPullRequestSchema, ApiWorkItemActorSchema } from './work-items.js';

const paginationSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(1000).default(10),
  fields: z.string().optional(),
});
const timestampSchema = z.iso.datetime({ offset: true });

/** Types of entries in the inbox. */
export const workItemKinds = ['ISSUE', 'PULL_REQUEST'] as const;

/** Causes of automatic state changes. */
export const workItemStateReasons = [
  'FOUND',
  'CONTENT_CHANGED',
  'ACCESS_LOST',
  'CLOSED',
  'MERGED',
  'REOPENED',
] as const;

/** Decisions that the history can contain. */
export const workItemDecisionKinds = [
  'APPROVE',
  'APPROVE_PLAN',
  'REQUEST_CHANGES',
  'REJECT',
  'RETRY',
  'WITHDRAW',
  'RECONSIDER',
] as const;

/** Decisions that a user can make without automation. */
export const availableWorkItemDecisions = ['APPROVE', 'REJECT', 'WITHDRAW', 'RECONSIDER'] as const;

/** Views of the inbox. Every entry belongs to exactly one. */
export const workItemViews = ['NEEDS_DECISION', 'IN_PROGRESS', 'FINISHED'] as const;

/** Largest number of entries that can be rejected together. */
export const maximumRejectedWorkItems = 100;

/** Paginated query for the inbox. It accepts no custom conditions, because the order and the views are fixed. */
export const ApiWorkItemQuerySchema = paginationSchema.extend({
  kind: z.enum(workItemKinds).optional(),
  repositoryId: z.uuid().optional(),
  view: z.enum(workItemViews).optional(),
});

/** Issue or pull request with its approval state. */
export const ApiWorkItemSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(workItemKinds),
  state: z.enum(workItemStates),
  stateReason: z.enum(workItemStateReasons).nullable(),
  stateChangedAt: timestampSchema,
  repositoryId: z.uuid(),
  repositoryOwner: z.string(),
  repositoryName: z.string(),
  number: z.string(),
  title: z.string(),
  excerpt: z.string().meta({ description: 'Beginning of the description as plain text.' }),
  providerCreatedAt: timestampSchema,
  updateRequestId: z.uuid().nullable().meta({ description: 'Package update that decides about this pull request.' }),
  decisions: z
    .array(z.enum(availableWorkItemDecisions))
    .meta({ description: 'Decisions that the caller can make now.' }),
});

/** Entry with its full content and history. */
export const ApiWorkItemDetailSchema = ApiWorkItemSchema.extend({
  fingerprint: z.string().meta({ description: 'Fingerprint of the displayed content, required for decisions.' }),
  issue: ApiIssueSchema.nullable(),
  pullRequest: ApiPullRequestSchema.nullable(),
  history: z.array(
    z.strictObject({
      id: z.uuid(),
      createdAt: timestampSchema,
      fromState: z.enum(workItemStates).nullable(),
      toState: z.enum(workItemStates),
      reason: z.enum(workItemStateReasons).nullable(),
      decision: z.enum(workItemDecisionKinds).nullable(),
      username: z.string().nullable(),
    }),
  ),
});

/** Number of visible entries per view. */
export const ApiWorkItemSummarySchema = z.strictObject({
  needsDecision: z.number().int().nonnegative(),
  inProgress: z.number().int().nonnegative(),
  finished: z.number().int().nonnegative(),
});

/** Comments read from the provider, or the reason why they cannot be shown. */
export const ApiWorkItemCommentsSchema = z.strictObject({
  state: z.enum(['AVAILABLE', 'UNSUPPORTED', 'RATE_LIMITED', 'UNAVAILABLE']),
  comments: z.array(
    z.strictObject({
      id: z.string(),
      author: ApiWorkItemActorSchema.nullable(),
      body: z.string(),
      createdAt: timestampSchema,
      url: z.string(),
    }),
  ),
  truncated: z.boolean().meta({ description: 'Whether further comments exist at the provider.' }),
});

/** Decision about exactly the content that the user has seen. */
export const ApiDecideWorkItemSchema = z.strictObject({
  kind: z.enum(availableWorkItemDecisions),
  fingerprint: z.string().regex(/^[0-9a-f]{64}$/),
});

/** Entries that are rejected together. */
export const ApiRejectWorkItemsSchema = z.strictObject({
  ids: z
    .array(z.uuid())
    .min(1)
    .max(maximumRejectedWorkItems)
    .refine(
      /** Checks that no entry is listed twice. */ (ids) => new Set(ids).size === ids.length,
      'Every entry can be listed only once.',
    ),
});

/** Entries that were rejected. Entries that changed or that the caller cannot manage are missing. */
export const ApiRejectedWorkItemsSchema = z.strictObject({ rejectedIds: z.array(z.uuid()) });

/** Approval state of an entry. */
export type WorkItemState = (typeof workItemStates)[number];
/** Type of an entry. */
export type WorkItemKind = (typeof workItemKinds)[number];
/** View of the inbox. */
export type WorkItemView = (typeof workItemViews)[number];
/** Decision that a user can make without automation. */
export type AvailableWorkItemDecision = (typeof availableWorkItemDecisions)[number];
/** Entry of the inbox. */
export type WorkItem = z.infer<typeof ApiWorkItemSchema>;
/** Entry with its content and history. */
export type WorkItemDetail = z.infer<typeof ApiWorkItemDetailSchema>;
/** State change of an entry. */
export type WorkItemTransition = WorkItemDetail['history'][number];
/** Number of entries per view. */
export type WorkItemSummary = z.infer<typeof ApiWorkItemSummarySchema>;
/** Comments of an entry. */
export type WorkItemComments = z.infer<typeof ApiWorkItemCommentsSchema>;
/** Comment of an entry. */
export type WorkItemComment = WorkItemComments['comments'][number];
/** Filters of an inbox view. */
export type WorkItemQuery = Pick<z.infer<typeof ApiWorkItemQuerySchema>, 'kind' | 'repositoryId' | 'view'>;
/** Identifiers of the entries that were rejected together. */
export type RejectedWorkItems = z.infer<typeof ApiRejectedWorkItemsSchema>;
