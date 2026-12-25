import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { ALLOCATION_QUEUE, AllocationJobData } from './allocation.constants';
import { AllocationService } from './allocation.service';
import { AllocationRoundStatus, AllocationSummary } from './entities/allocation-round.entity';
import { MatchingGateway } from '../matching/matching.gateway';

/**
 * BullMQ worker for allocation rounds. Concurrency 1: rounds are rare, and the
 * service already refuses to start a second round while one is active.
 * Progress is pushed on the `/matching` socket, keyed by the round id.
 */
@Processor(ALLOCATION_QUEUE, { concurrency: 1 })
export class AllocationProcessor extends WorkerHost {
  private readonly logger = new Logger(AllocationProcessor.name);

  constructor(
    private readonly allocation: AllocationService,
    private readonly gateway: MatchingGateway,
  ) {
    super();
  }

  async process(job: Job<AllocationJobData>): Promise<AllocationSummary | { skipped: true }> {
    const { roundId, correlationId } = job.data;
    this.logger.log(`[${correlationId}] Running allocation round ${roundId} (attempt ${job.attemptsMade + 1})`);

    const summary = await this.allocation.runRound(roundId, async (processed, failed, total) => {
      await job.updateProgress(total ? Math.round((processed / total) * 100) : 0);
      this.gateway.emitJobUpdate(roundId, { status: AllocationRoundStatus.RUNNING, processed, failed, total });
    });
    if (!summary) return { skipped: true };

    this.gateway.emitJobUpdate(roundId, {
      status: AllocationRoundStatus.COMPLETED,
      processed: summary.studentsConsidered,
      failed: summary.failedStudents,
      total: summary.studentsConsidered,
      result: { ...summary },
    });
    return summary;
  }

  /**
   * Fires after every failed attempt. Earlier attempts go back to PENDING
   * while BullMQ waits to retry; the last one (or an UnrecoverableError) is final.
   */
  @OnWorkerEvent('failed')
  async onFailed(job: Job<AllocationJobData> | undefined, error: Error): Promise<void> {
    if (!job) return;
    const { roundId, correlationId } = job.data;
    const final = error.name === 'UnrecoverableError' || job.attemptsMade >= (job.opts.attempts ?? 1);
    const message = final ? error.message : `Attempt ${job.attemptsMade} failed (${error.message}); retrying`;

    this.logger.error(`[${correlationId}] Allocation round ${roundId}: ${message}`);
    await this.allocation.markAttemptFailed(roundId, message, final);
    this.gateway.emitJobUpdate(roundId, {
      status: final ? AllocationRoundStatus.FAILED : AllocationRoundStatus.PENDING,
      error: message,
    });
  }
}
