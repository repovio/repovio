import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { workItemTaskKinds } from '@repovio/schemas';

import { Prisma, WorkItemTaskKind } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AgentTaskService, type AgentTaskPayload } from '../work-item-workflow/agent-task.service.js';
import type { LabelTaskPayload } from '../work-item-workflow/label-mirror.service.js';
import { WorkItemProgressService } from '../work-item-workflow/work-item-progress.service.js';
import { WorkItemTransitionService } from '../work-item-workflow/work-item-transition.service.js';
import { whereRunnerRepository, type RunnerAccess } from './runner-access.js';
import { assertLease, extendLease, leaseNext } from './runner-lease.js';
import { WorkItemTaskDto, workItemTaskInclude, type WorkItemTaskResultDto } from './work-item-task.dto.js';

/** Kind of task that a runner can perform. */
type RunnerTaskKind = (typeof workItemTaskKinds)[number];

/** Permission that a token needs for each kind of task. */
const kindPermissions = {
  IMPLEMENT: 'runner:agent',
  LABEL: 'runner:labels',
  MERGE: 'runner:merge',
  PLAN: 'runner:agent',
} as const satisfies Record<RunnerTaskKind, string>;

/** Leases tasks for issues and pull requests to external runners and applies their results. */
@Injectable()
export class WorkItemTasksService {
  /**
   * Initialize WorkItemTasksService with its required dependencies.
   *
   * @param prisma - Database client used for persisted application state.
   * @param progress - Service returning items without a valid approval to the inbox.
   * @param transitions - Service applying status changes.
   * @param agentTasks - Service storing the results of agents.
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly progress: WorkItemProgressService,
    private readonly transitions: WorkItemTransitionService,
    private readonly agentTasks: AgentTaskService,
  ) {}

  /**
   * Lease the oldest available task of the assigned repositories.
   *
   * An agent task is never leased twice, because a repeated prompt could do its work again.
   *
   * @param runner - Authenticated runner with the grants of its token.
   * @param kinds - Kinds of tasks that the caller can perform.
   * @returns The leased task, or null when no task is available.
   * @throws ForbiddenException - The token lacks the permission for a requested kind.
   */
  async claim(runner: RunnerAccess, kinds: readonly RunnerTaskKind[]): Promise<WorkItemTaskDto | null> {
    const permitted = this.permittedKinds(runner);
    if (kinds.some(/** Checks one entry. */ (kind) => !permitted.includes(kind))) throw new ForbiddenException();
    if (kinds.some(/** Checks one entry. */ (kind) => kind !== WorkItemTaskKind.LABEL))
      await this.progress.revokeWithoutAccess(runner.repositoryIds);

    const now = new Date();
    // Locking the item as well keeps a withdrawal from passing a step that starts at the same time.
    const claimed = await leaseNext(
      this.prisma,
      'work_item_tasks',
      now,
      Prisma.sql`
        SELECT "task"."id"
        FROM "work_item_tasks" AS "task"
        JOIN "work_items" AS "item" ON "item"."id" = "task"."workItemId"
        JOIN "repositories" AS "repository" ON "repository"."id" = "item"."repositoryId"
        JOIN "runner_repositories" AS "assignment" ON "assignment"."repositoryId" = "repository"."id"
        WHERE "assignment"."runnerId" = ${runner.id}::uuid
          AND "repository"."id" = ANY(${runner.repositoryIds}::uuid[])
          AND "task"."kind"::text IN (${Prisma.join([...kinds])})
          AND "repository"."enabled"
          AND (
            "task"."kind" <> 'LABEL'
            OR (
              "repository"."labelsEnabledAt" IS NOT NULL
              -- The label to remove is known only after the previous task of the item ended.
              AND NOT EXISTS (
                SELECT 1 FROM "work_item_tasks" AS "running"
                WHERE "running"."workItemId" = "item"."id" AND "running"."id" <> "task"."id"
                  AND "running"."kind" = 'LABEL' AND "running"."status" = 'LEASED'
              )
            )
          )
          AND (
            "task"."kind" = 'LABEL'
            -- Tasks from before the activation stay unused, also when it was disabled in the meantime.
            OR EXISTS (
              SELECT 1 FROM "work_item_decisions" AS "decision"
              WHERE "decision"."id" = "task"."decisionId" AND "decision"."createdAt" >=
                CASE "task"."kind" WHEN 'MERGE' THEN "repository"."mergesEnabledAt" ELSE "repository"."agentTasksEnabledAt" END
            )
          )
          AND (
            "task"."status" = 'AVAILABLE'
            OR (
              "task"."status" = 'LEASED' AND "task"."leaseExpiresAt" <= ${now} AND "task"."kind" IN ('LABEL', 'MERGE')
            )
          )
        ORDER BY "task"."createdAt", "task"."id"
        LIMIT 1
        FOR UPDATE OF "task", "item" SKIP LOCKED
      `,
    );
    if (!claimed) return null;
    return WorkItemTaskDto.fromModel(
      await this.prisma.workItemTask.findUniqueOrThrow({ include: workItemTaskInclude, where: { id: claimed.id } }),
      claimed.lease,
    );
  }

  /**
   * Extend the lease of a running task.
   *
   * @param runner - Authenticated runner with the grants of its token.
   * @param id - Local identifier of the task.
   * @param leaseId - Lease received with the task.
   * @returns A promise that resolves when the lease is extended.
   * @throws NotFoundException - The task does not exist, belongs to another runner, or needs another permission.
   * @throws ConflictException - The lease is wrong or expired, or the task was cancelled.
   */
  async heartbeat(runner: RunnerAccess, id: string, leaseId: string): Promise<void> {
    await this.findItemId(this.prisma, runner, id);
    await extendLease(this.prisma, 'work_item_tasks', new Date(), id, leaseId);
  }

  /**
   * Finish a task. A failed merge or agent task also fails its item, but a failed label does not. Repeating a result changes nothing.
   *
   * @param runner - Authenticated runner with the grants of its token.
   * @param id - Local identifier of the task.
   * @param result - Reported outcome.
   * @returns A promise that resolves when the result is stored.
   * @throws NotFoundException - The task does not exist, belongs to another runner, or needs another permission.
   * @throws ConflictException - The lease is wrong or expired, or the task was cancelled.
   * @throws BadRequestException - The result does not fit the task.
   */
  async finish(runner: RunnerAccess, id: string, result: WorkItemTaskResultDto): Promise<void> {
    await this.prisma.$transaction(
      /** Runs the changes in one transaction. */ async (transaction) => {
        const item = await this.transitions.lock(transaction, await this.findItemId(transaction, runner, id));
        const task = item && (await transaction.workItemTask.findUnique({ where: { id } }));
        if (!task) throw new NotFoundException('Task not found.');

        const now = new Date();
        if (!assertLease(task, result.leaseId, now)) return;
        const failed = result.outcome === 'FAILED';
        if (failed !== Boolean(result.errorCode))
          throw new BadRequestException('Exactly failed tasks must have an error code.');

        await transaction.workItemTask.update({
          data: {
            errorCode: result.errorCode ?? null,
            finishedAt: now,
            leaseExpiresAt: null,
            status: result.outcome,
          },
          where: { id },
        });
        if (task.kind === WorkItemTaskKind.LABEL) {
          const { addLabel } = task.payload as unknown as LabelTaskPayload;
          if (!failed) await transaction.workItem.update({ data: { appliedLabel: addLabel }, where: { id: item.id } });
          return;
        }
        const isPlan = task.kind === WorkItemTaskKind.PLAN;
        if (!isPlan && (result.headSha || result.plan || result.session))
          throw new BadRequestException('Only an agent task has a commit, a plan, or a chat.');
        const payload = task.payload as unknown as AgentTaskPayload;
        if (isPlan && result.session) await this.agentTasks.storeSession(transaction, item.id, payload, result.session);
        if (failed) {
          await this.transitions.apply(transaction, item, { type: 'TASK_FAILED' }, { reason: result.errorCode! });
        } else if (isPlan) {
          await this.agentTasks.storePlan(transaction, item, payload, result);
          await this.transitions.apply(transaction, item, { type: 'PLAN_REPORTED' }, {});
        }
      },
    );
  }

  /**
   * Find the item of a task that the caller may handle.
   *
   * @param client - Database client or running transaction.
   * @param runner - Authenticated runner with the grants of its token.
   * @param id - Local identifier of the task.
   * @returns The local identifier of the work item.
   * @throws NotFoundException - The task does not exist, belongs to another runner, or needs another permission.
   */
  private async findItemId(client: Prisma.TransactionClient, runner: RunnerAccess, id: string): Promise<string> {
    const task = await client.workItemTask.findFirst({
      select: { workItemId: true },
      where: {
        id,
        kind: { in: this.permittedKinds(runner) },
        workItem: { repository: whereRunnerRepository(runner) },
      },
    });
    if (!task) throw new NotFoundException('Task not found.');
    return task.workItemId;
  }

  /**
   * List the kinds that the token of a runner permits.
   *
   * @param runner - Authenticated runner with the grants of its token.
   * @returns The permitted kinds of tasks.
   */
  private permittedKinds(runner: RunnerAccess): RunnerTaskKind[] {
    return Object.values(WorkItemTaskKind).filter(
      /** Keeps matching entries. */ (kind) => runner.permissions.includes(kindPermissions[kind]),
    );
  }
}
