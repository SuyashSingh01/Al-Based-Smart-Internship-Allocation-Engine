'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@apollo/client';
import { ArrowLeft } from 'lucide-react';
import {
  ALLOCATION_FAIRNESS,
  ALLOCATION_RESULTS,
  ALLOCATION_ROUND,
  ALLOCATION_ROUNDS,
  CANCEL_ALLOCATION_ROUND,
  PUBLISH_ALLOCATION_ROUND,
} from '@/lib/graphql/operations/allocation';
import { formatDateTime, labelize, percent } from '@/lib/format';
import { useAction } from '@/lib/hooks/useAction';
import { usePollWhile } from '@/lib/hooks/usePollWhile';
import type { AllocationRound, AllocationRoundStatus, FairnessReport } from '@/lib/types';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorAlert, QueryState } from '@/components/ui/feedback';
import { DetailList, PageHeader } from '@/components/ui/layout';
import { AllocationResultsTable } from '@/components/allocation/AllocationResultsTable';
import { FairnessReportView } from '@/components/allocation/FairnessReportView';
import { QuotaTable } from '@/components/allocation/QuotaTable';
import { RoundSummary } from '@/components/allocation/RoundSummary';
import { JobProgress } from '@/components/matching/JobProgress';

const RUNNING: AllocationRoundStatus[] = ['PENDING', 'RUNNING'];
const HAS_RESULTS: AllocationRoundStatus[] = ['COMPLETED', 'PUBLISHED'];
const CANCELLABLE: AllocationRoundStatus[] = ['PENDING', 'RUNNING', 'COMPLETED', 'FAILED'];

function RoundActions({ round }: { round: AllocationRound }) {
  // Publishing turns results into applications and changes every downstream view.
  const refetchQueries = [ALLOCATION_ROUNDS, ALLOCATION_RESULTS, ALLOCATION_FAIRNESS];
  const [publish, { loading: publishing }] = useAction<{ publishAllocationRound: AllocationRound }>(PUBLISH_ALLOCATION_ROUND, {
    success: (d) =>
      `Published: ${d.publishAllocationRound.publishedCount} applications created, ${d.publishAllocationRound.skippedCount} skipped`,
    refetchQueries,
  });
  const [cancel, { loading: cancelling }] = useAction(CANCEL_ALLOCATION_ROUND, {
    success: 'Round cancelled',
    refetchQueries: [ALLOCATION_ROUNDS],
  });

  const handlePublish = () => {
    const ok = window.confirm(
      'Publish this round? Every allocation becomes a MATCHED application that students and companies can see. Seats are re-checked first.',
    );
    if (ok) void publish({ id: round.id });
  };

  const handleCancel = () => {
    if (window.confirm('Cancel this round and discard its results?')) void cancel({ id: round.id });
  };

  return (
    <>
      {CANCELLABLE.includes(round.status) && (
        <Button variant="secondary" onClick={handleCancel} loading={cancelling} disabled={publishing}>
          Cancel round
        </Button>
      )}
      {round.status === 'COMPLETED' && (
        <Button onClick={handlePublish} loading={publishing} disabled={cancelling}>
          Publish results
        </Button>
      )}
    </>
  );
}

function RoundSettings({ round }: { round: AllocationRound }) {
  return (
    <Card title="Settings">
      <DetailList
        items={[
          ['Policy', round.policy ? `${round.policy.name} (${labelize(round.policy.dimension)})` : 'None'],
          ['Minimum score', percent(round.minScoreThreshold)],
          ['Preferences per student', round.preferencesPerStudent],
          ['Diversity boost', round.diversityBoost ? 'On' : 'Off'],
          ['Students / internships', `${round.totalStudents} / ${round.totalInternships}`],
          ['Started', formatDateTime(round.startedAt)],
          ['Completed', formatDateTime(round.completedAt)],
          ['Published', round.publishedAt ? `${formatDateTime(round.publishedAt)} · ${round.publishedCount} created, ${round.skippedCount} skipped` : '—'],
        ]}
      />
    </Card>
  );
}

function Fairness({ roundId }: { roundId: string }) {
  const { data, loading, error } = useQuery<{ allocationFairness: FairnessReport }>(ALLOCATION_FAIRNESS, { variables: { roundId } });
  return (
    <QueryState loading={loading} error={error} hasData={!!data}>
      {data && <FairnessReportView report={data.allocationFairness} />}
    </QueryState>
  );
}

export default function AllocationRoundPage() {
  const { id } = useParams<{ id: string }>();
  const roundQuery = useQuery<{ allocationRound: AllocationRound }>(ALLOCATION_ROUND, { variables: { id } });
  const round = roundQuery.data?.allocationRound;
  usePollWhile(roundQuery, !!round && RUNNING.includes(round.status));

  return (
    <QueryState loading={roundQuery.loading} error={roundQuery.error} hasData={!!round}>
      {round && (
        <div className="space-y-6">
          <PageHeader
            eyebrow={
              <Link href="/admin/allocation" className="inline-flex items-center gap-1 hover:text-slate-900">
                <ArrowLeft className="h-4 w-4" /> All rounds
              </Link>
            }
            title={
              <span className="flex flex-wrap items-center gap-3">
                {round.name} <StatusBadge status={round.status} />
              </span>
            }
            description={`Created ${formatDateTime(round.createdAt)}`}
            actions={<RoundActions round={round} />}
          />

          {RUNNING.includes(round.status) && (
            <Card title="Ranking students" description="The ML service ranks each student, then the solver assigns seats.">
              <JobProgress processed={round.processedStudents} failed={round.failedStudents} total={round.totalStudents} />
            </Card>
          )}
          {round.status === 'FAILED' && <ErrorAlert error={round.error ?? 'The round failed.'} />}

          {round.summary && <RoundSummary summary={round.summary} />}
          {!!round.summary?.quotas?.length && (
            <Card title="Quota outcomes">
              <QuotaTable quotas={round.summary.quotas} />
            </Card>
          )}
          <RoundSettings round={round} />

          {HAS_RESULTS.includes(round.status) && (
            <>
              <Fairness roundId={round.id} />
              <AllocationResultsTable roundId={round.id} />
            </>
          )}
        </div>
      )}
    </QueryState>
  );
}
