import { Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';

import { JobRunnerService } from '../../jobs/job-runner.service.js';
import { WorkItemMergeService } from './work-item-merge.service.js';
import { WorkItemProgressService } from './work-item-progress.service.js';

/** Runs the status changes that do not depend on a synchronization. */
@Injectable()
export class WorkItemScheduleService {
  private running = false;

  /**
   * Initialize WorkItemScheduleService with its required dependencies.
   *
   * @param jobs - Runner that skips background jobs while scheduling is disabled.
   * @param progress - Service returning items without a valid approval to the inbox and ending expired tasks.
   * @param merges - Service creating the merge tasks of approved pull requests.
   */
  constructor(
    private readonly jobs: JobRunnerService,
    private readonly progress: WorkItemProgressService,
    private readonly merges: WorkItemMergeService,
  ) {}

  /**
   * Withdraw approvals of users without access, end expired agent tasks, and request merges, unless the previous run is
   * still working.
   *
   * @returns A promise that resolves when the operation completes.
   */
  @Interval(60_000)
  async schedule(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.jobs.run(
        'work-items',
        /** Runs the background work. */ async () => {
          await this.progress.revokeWithoutAccess();
          await this.progress.failExpiredAgentTasks();
          await this.merges.advanceAll();
        },
      );
    } finally {
      this.running = false;
    }
  }
}
