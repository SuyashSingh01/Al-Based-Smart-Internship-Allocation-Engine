'use client';

import Link from 'next/link';
import { useQuery } from '@apollo/client';
import { ALLOCATION_POLICIES, ALLOCATION_ROUNDS } from '@/lib/graphql/operations/allocation';
import { formatDate, formatDateTime, labelize, percent } from '@/lib/format';
import { usePollWhile } from '@/lib/hooks/usePollWhile';
import type { AllocationPolicy, AllocationRound, AllocationRoundStatus } from '@/lib/types';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { Table, TBody, Td, Th } from '@/components/ui/table';
import { PolicyForm } from '@/components/allocation/PolicyForm';
import { RoundForm } from '@/components/allocation/RoundForm';

const ACTIVE_ROUND_STATUSES: AllocationRoundStatus[] = ['PENDING', 'RUNNING'];

function RoundsTable({ rounds }: { rounds: AllocationRound[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Round</Th>
          <Th>Status</Th>
          <Th>Placed</Th>
          <Th>Avg score</Th>
          <Th>Policy</Th>
          <Th>Created</Th>
        </tr>
      </thead>
      <TBody>
        {rounds.map((round) => (
          <tr key={round.id}>
            <Td>
              <Link href={`/admin/allocation/${round.id}`} className="font-medium text-brand-700 hover:underline">
                {round.name}
              </Link>
            </Td>
            <Td>
              <StatusBadge status={round.status} />
            </Td>
            <Td className="tabular-nums">
              {round.summary ? `${round.summary.allocatedStudents} / ${round.summary.studentsConsidered}` : `— / ${round.totalStudents}`}
            </Td>
            <Td className="tabular-nums">{percent(round.summary?.averageScore)}</Td>
            <Td>{round.policy?.name ?? <span className="text-slate-400">None</span>}</Td>
            <Td>{formatDateTime(round.createdAt)}</Td>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}

function PolicyList({ policies }: { policies: AllocationPolicy[] }) {
  if (!policies.length) return <p className="text-sm text-slate-500">No policies yet.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {policies.map((policy) => (
        <li key={policy.id} className="py-3 first:pt-0 last:pb-0">
          <p className="text-sm font-medium text-slate-900">{policy.name}</p>
          <p className="text-xs text-slate-500">
            {labelize(policy.dimension)} · {policy.reservations.map((r) => `${r.group} ${percent(r.share, 1)}`).join(', ')} ·{' '}
            {formatDate(policy.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function AllocationPage() {
  const roundsQuery = useQuery<{ allocationRounds: AllocationRound[] }>(ALLOCATION_ROUNDS, { variables: { take: 20 } });
  const policiesQuery = useQuery<{ allocationPolicies: AllocationPolicy[] }>(ALLOCATION_POLICIES);
  const rounds = roundsQuery.data?.allocationRounds ?? [];
  const policies = policiesQuery.data?.allocationPolicies ?? [];
  usePollWhile(roundsQuery, rounds.some((round) => ACTIVE_ROUND_STATUSES.includes(round.status)));

  return (
    <>
      <PageHeader
        title="Allocation rounds"
        description="Assign real seats across the whole cohort: most students placed first, then quotas met, then the best total match score."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <Card title="Start a round" description="Covers every student not yet placed and every open internship with a free seat.">
            <RoundForm policies={policies} />
          </Card>
          <div>
            <h2 className="mb-3 text-base font-semibold text-slate-900">Rounds</h2>
            <QueryState loading={roundsQuery.loading} error={roundsQuery.error} hasData={!!roundsQuery.data}>
              {rounds.length ? <RoundsTable rounds={rounds} /> : <EmptyState title="No rounds yet" />}
            </QueryState>
          </div>
        </div>
        <div className="space-y-6">
          <Card title="Reservation policies" description="Immutable once created, so every round can be audited.">
            <QueryState loading={policiesQuery.loading} error={policiesQuery.error} hasData={!!policiesQuery.data}>
              <PolicyList policies={policies} />
            </QueryState>
          </Card>
          <Card title="New policy">
            <PolicyForm />
          </Card>
        </div>
      </div>
    </>
  );
}
