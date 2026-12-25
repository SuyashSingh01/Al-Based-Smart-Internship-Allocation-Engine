export const ALLOCATION_QUEUE = 'allocation';
export const RUN_ALLOCATION_JOB = 'run-allocation-round';

/** Redis payload: only the round id. The worker reads the snapshot from Postgres. */
export interface AllocationJobData {
  roundId: string;
  correlationId: string;
}
