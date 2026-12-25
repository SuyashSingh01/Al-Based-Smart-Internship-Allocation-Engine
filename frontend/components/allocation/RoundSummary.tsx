import { decimal, percent } from '@/lib/format';
import type { AllocationSummary } from '@/lib/types';
import { StatCard, StatGrid } from '@/components/ui/layout';

function share(part: number, whole: number): string {
  return whole ? percent(part / whole) : '—';
}

/** The headline numbers of a completed round. */
export function RoundSummary({ summary }: { summary: AllocationSummary }) {
  return (
    <StatGrid>
      <StatCard
        label="Students placed"
        value={`${summary.allocatedStudents} / ${summary.studentsConsidered}`}
        hint={`${share(summary.allocatedStudents, summary.studentsConsidered)} placed · ${summary.studentsWithoutCandidates} had no eligible internship`}
      />
      <StatCard
        label="Seats used"
        value={`${summary.seatsAllocated} / ${summary.seatsAvailable}`}
        hint={`${summary.internshipsInPool} internships in the pool`}
      />
      <StatCard
        label="Average score"
        value={percent(summary.averageScore)}
        hint={`Average preference rank ${decimal(summary.averagePreferenceRank, 1)}`}
      />
      <StatCard
        label="First choice"
        value={summary.firstPreferenceCount}
        hint={`${share(summary.firstPreferenceCount, summary.allocatedStudents)} of placed students`}
      />
      <StatCard
        label="Under-represented placed"
        value={`${summary.underrepresentedAllocated} / ${summary.underrepresentedStudents}`}
        hint="SC/ST/OBC or rural/aspirational district"
      />
      <StatCard label="Not placed" value={summary.unallocatedStudents} />
      <StatCard label="Ranking failures" value={summary.failedStudents} hint="Students the ML service couldn't rank" />
      <StatCard label="Solver time" value={`${summary.solverMilliseconds} ms`} />
    </StatGrid>
  );
}
