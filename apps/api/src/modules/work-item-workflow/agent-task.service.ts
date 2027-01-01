import { BadRequestException, Injectable } from '@nestjs/common';

import {
  type AgentSession,
  type CodingAgent,
  type Prisma,
  type WorkItem,
  type WorkItemDecision,
  WorkItemDecisionKind,
  WorkItemKind,
  WorkItemState,
  WorkItemTaskKind,
} from '../../generated/prisma/client.js';
import { PromptTemplatesService } from '../prompt-templates/prompt-templates.service.js';
import { renderPrompt } from '../prompt-templates/prompt-text.js';

/** Payload of a PLAN task. It is complete when the user decides, so that later changes do not affect the task. */
export interface AgentTaskPayload extends Prisma.JsonObject {
  branchName: string;
  codingAgent: CodingAgent;
  codingProjectKey: string;
  /** Commit that the branch must have, or null when the branch must not exist yet. */
  expectedHeadSha: string | null;
  /** Current plan for a chat that has to start again. */
  planBody: string | null;
  prompt: string;
  revision: number;
  /** Chat to continue, or null to start a new one. */
  sessionId: string | null;
  timeLimitSeconds: number;
}

/** Result of an agent task. */
export interface AgentTaskResult {
  headSha?: string | null;
  plan?: { body: string; commentUrl: string } | null;
  session?: { agent: CodingAgent; id: string } | null;
}

/** Decisions that ask the agent for a plan. A retry repeats the last of them. */
const planningKinds: WorkItemDecisionKind[] = [WorkItemDecisionKind.APPROVE, WorkItemDecisionKind.REQUEST_CHANGES];

/**
 * Name the branch for the work on an approved issue.
 *
 * @param number - Number of the issue.
 * @param decisionId - Approval of the issue.
 * @returns A branch that no earlier approval used.
 */
export function createBranchName(number: string, decisionId: string): string {
  return `repovio/issue-${number}-${decisionId.slice(0, 8)}`;
}

/** Creates the tasks for agents and stores their plans and chats. */
@Injectable()
export class AgentTaskService {
  /**
   * Initialize AgentTaskService with its required dependencies.
   *
   * @param prompts - Service providing the texts for agents.
   */
  constructor(private readonly prompts: PromptTemplatesService) {}

  /**
   * Ask an agent for a plan after a decision, if the repository uses agents.
   *
   * @param transaction - Transaction that holds the lock of the item and stored the decision.
   * @param item - Item after its status change.
   * @param decision - Decision of the user.
   * @returns A promise that resolves when the task exists or none is necessary.
   */
  async createPlanTask(
    transaction: Prisma.TransactionClient,
    item: WorkItem,
    decision: WorkItemDecision,
  ): Promise<void> {
    if (item.kind !== WorkItemKind.ISSUE || item.state !== WorkItemState.APPROVED) return;
    const repository = await transaction.repository.findUniqueOrThrow({ where: { id: item.repositoryId } });
    const { agentTasksEnabledAt, codingAgent, codingProjectKey } = repository;
    const issue = await transaction.issue.findUnique({ where: { id: item.issueId! } });
    if (!agentTasksEnabledAt || !codingProjectKey || !issue || !item.branchName) return;

    const [cause, approval, session, latestPlan] = await Promise.all([
      this.findLastDecision(transaction, item.id, planningKinds),
      this.findLastDecision(transaction, item.id, [WorkItemDecisionKind.APPROVE]),
      transaction.agentSession.findUnique({ where: { workItemId: item.id } }),
      transaction.workItemPlan.findFirst({ orderBy: { revision: 'desc' }, where: { workItemId: item.id } }),
    ]);
    if (!cause || !approval) return;

    // Plans from before the last approval belong to other content and another branch.
    const plan = latestPlan && latestPlan.createdAt >= approval.createdAt ? latestPlan : null;
    const requestsChanges = cause.kind === WorkItemDecisionKind.REQUEST_CHANGES;
    const template = await this.prompts.resolve(
      transaction,
      requestsChanges ? 'REQUEST_CHANGES' : 'PLAN',
      item.repositoryId,
    );
    const payload: AgentTaskPayload = {
      branchName: item.branchName,
      codingAgent,
      codingProjectKey,
      expectedHeadSha: plan?.commitSha ?? null,
      planBody: plan?.body ?? null,
      prompt: renderPrompt(template, {
        branch: item.branchName,
        feedback: cause.comment ?? undefined,
        issue: {
          body: item.approvedBody ?? '',
          number: issue.number,
          title: item.approvedTitle ?? issue.title,
          url: issue.url,
        },
        repository: `${repository.owner}/${repository.name}`,
      }),
      revision: (latestPlan?.revision ?? 0) + 1,
      sessionId: this.findSessionId(session, codingAgent),
      timeLimitSeconds: repository.agentTimeLimitMinutes * 60,
    };
    await transaction.workItemTask.create({
      data: {
        decisionId: decision.id,
        key: decision.id,
        kind: WorkItemTaskKind.PLAN,
        payload,
        workItemId: item.id,
      },
    });
  }

  /**
   * Store the chat that an agent used, also after a failure, so that a retry can continue it.
   *
   * @param transaction - Transaction that holds the lock of the item.
   * @param workItemId - Local identifier of the work item.
   * @param payload - Payload of the task.
   * @param session - Reported chat.
   * @returns A promise that resolves when the chat is stored.
   * @throws BadRequestException - The chat belongs to another agent.
   */
  async storeSession(
    transaction: Prisma.TransactionClient,
    workItemId: string,
    payload: AgentTaskPayload,
    session: NonNullable<AgentTaskResult['session']>,
  ): Promise<void> {
    if (session.agent !== payload.codingAgent)
      throw new BadRequestException('The chat belongs to another agent than the task.');
    const data = { agent: session.agent, externalId: session.id, lastUsedAt: new Date() };
    await transaction.agentSession.upsert({ create: { ...data, workItemId }, update: data, where: { workItemId } });
  }

  /**
   * Store the plan of a successful task.
   *
   * @param transaction - Transaction that holds the lock of the item.
   * @param item - Locked work item.
   * @param payload - Payload of the task.
   * @param result - Reported result.
   * @returns A promise that resolves when the plan is stored.
   * @throws BadRequestException - The result is incomplete, or its comment does not belong to the issue.
   */
  async storePlan(
    transaction: Prisma.TransactionClient,
    item: WorkItem,
    payload: AgentTaskPayload,
    result: AgentTaskResult,
  ): Promise<void> {
    if (!result.headSha || !result.plan || !result.session)
      throw new BadRequestException('A successful plan needs a commit, a chat, and the plan.');
    const { url } = await transaction.issue.findUniqueOrThrow({ select: { url: true }, where: { id: item.issueId! } });
    const { body, commentUrl } = result.plan;
    const prefix = `${url}#issuecomment-`;
    if (!commentUrl.startsWith(prefix) || !/^\d{1,20}$/.test(commentUrl.slice(prefix.length)))
      throw new BadRequestException('The comment does not belong to the issue.');
    await transaction.workItemPlan.create({
      data: { body, commentUrl, commitSha: result.headSha, revision: payload.revision, workItemId: item.id },
    });
  }

  /**
   * Find the latest decision of the given kinds.
   *
   * @param transaction - Transaction that holds the lock of the item.
   * @param workItemId - Local identifier of the work item.
   * @param kinds - Kinds of decisions.
   * @returns The decision, or null when none exists.
   */
  private findLastDecision(
    transaction: Prisma.TransactionClient,
    workItemId: string,
    kinds: WorkItemDecisionKind[],
  ): Promise<WorkItemDecision | null> {
    return transaction.workItemDecision.findFirst({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      where: { kind: { in: kinds }, workItemId },
    });
  }

  /**
   * Find the chat that an agent can continue.
   *
   * @param session - Stored chat of the item.
   * @param agent - Agent that performs the task.
   * @returns The identifier of the chat, or null when it belongs to another agent.
   */
  private findSessionId(session: AgentSession | null, agent: CodingAgent): string | null {
    return session?.agent === agent ? session.externalId : null;
  }
}
