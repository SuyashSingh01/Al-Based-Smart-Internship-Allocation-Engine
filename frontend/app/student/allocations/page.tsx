'use client';

import { useQuery } from '@apollo/client';
import { Award } from 'lucide-react';
import { MY_ALLOCATIONS } from '@/lib/graphql/operations/students';
import { formatDate, percent } from '@/lib/format';
import type { Allocation } from '@/lib/types';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { RequireStudentProfile } from '@/components/layout/ProfileGates';
import { InternshipCard } from '@/components/internships/InternshipCard';

const ORDINAL_SUFFIX: Record<number, string> = { 1: 'st', 2: 'nd', 3: 'rd' };

/** 1 → 1st, 2 → 2nd, 11 → 11th, 22 → 22nd. */
function ordinal(rank: number): string {
  const teen = rank % 100 >= 11 && rank % 100 <= 13;
  return `${rank}${teen ? 'th' : (ORDINAL_SUFFIX[rank % 10] ?? 'th')}`;
}

function AllocationsList() {
  const { data, loading, error } = useQuery<{ myAllocations: Allocation[] }>(MY_ALLOCATIONS);
  const allocations = data?.myAllocations ?? [];

  return (
    <>
      <PageHeader
        title="My allocations"
        description="Seats assigned to you in published allocation rounds. The company then confirms or declines."
      />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {allocations.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {allocations.map((allocation) =>
              allocation.internship ? (
                <InternshipCard
                  key={allocation.id}
                  internship={allocation.internship}
                  footer={
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">
                      <span>
                        Match {percent(allocation.score)}
                        {allocation.preferenceRank && ` · your ${ordinal(allocation.preferenceRank)} choice`}
                      </span>
                      <span className="text-xs">Allocated {formatDate(allocation.createdAt)}</span>
                    </div>
                  }
                />
              ) : null,
            )}
          </div>
        ) : (
          <EmptyState
            icon={<Award className="h-8 w-8" />}
            title="No allocation yet"
            description="When an admin publishes an allocation round that places you, your internship will appear here and in your applications."
            action={
              <ButtonLink href="/student" variant="secondary">
                See recommendations
              </ButtonLink>
            }
          />
        )}
      </QueryState>
    </>
  );
}

export default function StudentAllocationsPage() {
  return <RequireStudentProfile>{() => <AllocationsList />}</RequireStudentProfile>;
}
