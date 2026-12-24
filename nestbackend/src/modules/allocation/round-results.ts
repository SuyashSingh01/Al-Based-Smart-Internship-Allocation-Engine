import { Allocation, AllocationStatus } from './entities/allocation.entity';
import { AllocationSummary, QuotaOutcome } from './entities/allocation-round.entity';
import { RankedStudent } from '../matching/matching.service';
import { isUnderrepresented } from '../../common/fairness/student-groups';
import { average, roundTo } from '../../common/utils/math';

/*
 * Pure functions that turn a run's rankings and solver output into stored
 * results. No I/O, so they are easy to reason about and reuse.
 */

/** Statuses meaning "the solver gave this student a seat" (whatever happened at publish). */
export const SOLVER_ALLOCATED: readonly AllocationStatus[] = [
  AllocationStatus.ALLOCATED,
  AllocationStatus.PUBLISHED,
  AllocationStatus.SKIPPED,
];

/** One student's result row: allocated with score and rank, or unallocated with a reason. */
export function toAllocationRow(
  roundId: string,
  { student, result, error }: RankedStudent,
  assignments: ReadonlyMap<string, string>,
): Partial<Allocation> {
  const matches = result?.matches ?? [];
  const base: Partial<Allocation> = {
    roundId,
    studentId: student.id,
    candidateCount: matches.length,
    socialCategory: student.socialCategory,
    districtType: student.districtType,
  };
  if (!result) return { ...base, status: AllocationStatus.UNALLOCATED, reason: `Ranking failed: ${error}` };
  if (!matches.length) {
    return { ...base, status: AllocationStatus.UNALLOCATED, reason: 'No eligible internship scored above the minimum score' };
  }

  const internshipId = assignments.get(student.id);
  const rank = matches.findIndex((m) => m.internship_id === internshipId);
  if (!internshipId || rank < 0) {
    return {
      ...base,
      status: AllocationStatus.UNALLOCATED,
      reason: `The seats in all ${matches.length} of the student’s eligible internships went to other students`,
    };
  }
  return { ...base, status: AllocationStatus.ALLOCATED, internshipId, score: matches[rank].overall_score, preferenceRank: rank + 1 };
}

export interface RoundRunFacts {
  ranked: RankedStudent[];
  rows: Array<Partial<Allocation>>;
  internshipsInPool: number;
  seats: ReadonlyMap<string, number>;
  solverMilliseconds: number;
  quotas?: QuotaOutcome[];
}

/** The round summary admins review before publishing. */
export function summariseRound({ ranked, rows, internshipsInPool, seats, solverMilliseconds, quotas }: RoundRunFacts): AllocationSummary {
  const allocated = rows.filter((r) => r.status === AllocationStatus.ALLOCATED);
  const allocatedIds = new Set(allocated.map((r) => r.studentId));
  const underrepresented = ranked.filter((r) => isUnderrepresented(r.student));

  return {
    studentsConsidered: ranked.length,
    allocatedStudents: allocated.length,
    unallocatedStudents: ranked.length - allocated.length,
    failedStudents: ranked.filter((r) => !r.result).length,
    studentsWithoutCandidates: ranked.filter((r) => r.result && !r.result.matches.length).length,
    internshipsInPool,
    seatsAvailable: [...seats.values()].reduce((a, b) => a + b, 0),
    seatsAllocated: allocated.length,
    averageScore: roundTo(average(allocated.map((r) => r.score ?? 0)), 4),
    averagePreferenceRank: roundTo(average(allocated.map((r) => r.preferenceRank ?? 0)), 2),
    firstPreferenceCount: allocated.filter((r) => r.preferenceRank === 1).length,
    underrepresentedStudents: underrepresented.length,
    underrepresentedAllocated: underrepresented.filter((r) => allocatedIds.has(r.student.id)).length,
    solverMilliseconds,
    quotas,
  };
}

/** Group ids by their reason, so each distinct reason is one UPDATE. */
export function groupByReason(reasons: ReadonlyMap<string, string>): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const [id, reason] of reasons) groups.set(reason, [...(groups.get(reason) ?? []), id]);
  return groups;
}
