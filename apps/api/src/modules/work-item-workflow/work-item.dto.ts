import {
  ApiDecideWorkItemSchema,
  ApiRejectedWorkItemsSchema,
  ApiRejectWorkItemsSchema,
  ApiWorkItemCommentsSchema,
  ApiWorkItemDetailSchema,
  ApiWorkItemQuerySchema,
  ApiWorkItemSchema,
  ApiWorkItemSummarySchema,
  type AvailableWorkItemDecision,
  type WorkItemApprovalBlocker,
} from '@repovio/schemas';

import { type Prisma, WorkItemTaskKind } from '../../generated/prisma/client.js';
import { createZodDto } from '../../util/schema-dto.js';
import { toWire } from '../../util/to-wire.js';
import { IssueDto, PullRequestDto, workItemInclude } from '../work-items/dto.js';
import { createMarkdownExcerpt } from './markdown-excerpt.js';
import { fingerprintDisplayed } from './work-item-fingerprint.js';
import { lastFailure } from './work-item-state.js';

const subjectSelect = { body: true, number: true, providerCreatedAt: true, title: true } as const;

/** Relations required to describe an item in the list. */
export const workItemListInclude = {
  issue: { select: subjectSelect },
  pullRequest: { select: subjectSelect },
  repository: { select: { agentTasksEnabledAt: true, enabled: true, name: true, owner: true } },
  transitions: lastFailure,
} satisfies Prisma.WorkItemInclude;

/** Relations required to describe an item with its content and history. */
export const workItemDetailInclude = {
  agentSession: true,
  issue: { include: workItemInclude },
  plans: { orderBy: { revision: 'desc' } },
  pullRequest: { include: workItemInclude },
  repository: {
    select: {
      agentTasksEnabledAt: true,
      codingProjectKey: true,
      enabled: true,
      mergesEnabledAt: true,
      name: true,
      owner: true,
    },
  },
  tasks: {
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { status: true },
    take: 1,
    where: { kind: { in: [WorkItemTaskKind.PLAN, WorkItemTaskKind.IMPLEMENT] } },
  },
  transitions: { include: { decision: true }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.WorkItemInclude;

/** Persisted item with the relations of `workItemListInclude`. */
export type WorkItemListModel = Prisma.WorkItemGetPayload<{ include: typeof workItemListInclude }>;

/** Persisted item with the relations of `workItemDetailInclude`. */
export type WorkItemDetailModel = Prisma.WorkItemGetPayload<{ include: typeof workItemDetailInclude }>;

/** Validated query for one view of the inbox. */
export class WorkItemQueryDto extends createZodDto(ApiWorkItemQuerySchema) {}

/** Decision about exactly the content that the user has seen. */
export class DecideWorkItemDto extends createZodDto(ApiDecideWorkItemSchema) {}

/** Items that are rejected together. */
export class RejectWorkItemsDto extends createZodDto(ApiRejectWorkItemsSchema) {}

/** Result of rejecting several items. */
export class RejectedWorkItemsDto extends createZodDto(ApiRejectedWorkItemsSchema) {}

/** Number of visible items per view of the inbox. */
export class WorkItemSummaryDto extends createZodDto(ApiWorkItemSummarySchema) {}

/** Comments of an item, or the reason why they cannot be shown. */
export class WorkItemCommentsDto extends createZodDto(ApiWorkItemCommentsSchema) {}

/**
 * Select the public fields of an item.
 *
 * @param model - Persisted item with its issue or pull request.
 * @param decisions - Decisions that the caller can make now.
 * @returns The public fields before their conversion to transport values.
 */
function publicFields(model: Omit<WorkItemListModel, 'transitions'>, decisions: AvailableWorkItemDecision[]) {
  const subject = model.issue ?? model.pullRequest;
  return {
    decisions,
    excerpt: createMarkdownExcerpt(subject?.body ?? null),
    id: model.id,
    kind: model.kind,
    number: subject?.number ?? '',
    providerCreatedAt: subject?.providerCreatedAt ?? model.createdAt,
    repositoryId: model.repositoryId,
    repositoryName: model.repository.name,
    repositoryOwner: model.repository.owner,
    state: model.state,
    stateChangedAt: model.stateChangedAt,
    stateReason: model.stateReason,
    title: subject?.title ?? '',
    updateRequestId: model.updateRequestId,
  };
}

/** Issue or pull request with its status in the inbox. */
export class WorkItemDto extends createZodDto(ApiWorkItemSchema) {
  /**
   * Map a persisted item to its list representation.
   *
   * @param model - Persisted item with its issue or pull request.
   * @param decisions - Decisions that the caller can make now.
   * @returns The public representation without the full description.
   */
  static fromModel(model: WorkItemListModel, decisions: AvailableWorkItemDecision[]): WorkItemDto {
    return WorkItemDto.schema.parse(toWire(publicFields(model, decisions)));
  }
}

/** Item with its full content and history. */
export class WorkItemDetailDto extends createZodDto(ApiWorkItemDetailSchema) {
  /**
   * Map a persisted item with its history to its public representation.
   *
   * @param model - Persisted item with its content and history.
   * @param decisions - Decisions that the caller can make now.
   * @param approvalBlocker - Reason why the item cannot be approved, or null.
   * @returns The public representation with the full description.
   * @throws Error - The item has neither an issue nor a pull request.
   */
  static fromModel(
    model: WorkItemDetailModel,
    decisions: AvailableWorkItemDecision[],
    approvalBlocker: WorkItemApprovalBlocker | null,
  ): WorkItemDetailDto {
    return WorkItemDetailDto.schema.parse({
      ...(toWire({
        ...publicFields(model, decisions),
        agentTaskStatus: model.tasks[0]?.status ?? null,
        approvalBlocker,
        branchName: model.branchName,
        fingerprint: fingerprintDisplayed(model),
        mergesAfterApproval:
          model.pullRequest !== null && !model.updateRequestId && model.repository.mergesEnabledAt !== null,
        plans: model.plans.map(
          /** Projects one plan. */ ({ body, commentUrl, commitSha, createdAt, id, revision }) => ({
            body,
            commentUrl,
            commitSha,
            createdAt,
            id,
            revision,
          }),
        ),
        plansAfterApproval: model.issue !== null && model.repository.agentTasksEnabledAt !== null,
        session: model.agentSession && {
          agent: model.agentSession.agent,
          id: model.agentSession.externalId,
          lastUsedAt: model.agentSession.lastUsedAt,
        },
        history: model.transitions.map(
          /** Projects one status change without the user record. */ (transition) => ({
            comment: transition.decision?.comment ?? null,
            createdAt: transition.createdAt,
            decision: transition.decision?.kind ?? null,
            fromState: transition.fromState,
            id: transition.id,
            reason: transition.reason,
            toState: transition.toState,
            username: transition.decision?.username ?? null,
          }),
        ),
      }) as object),
      issue: model.issue && IssueDto.fromModel(model.issue, true),
      pullRequest: model.pullRequest && PullRequestDto.fromModel(model.pullRequest, true),
    });
  }
}
