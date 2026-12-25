'use client';

import { useQuery } from '@apollo/client';
import { useState } from 'react';
import { ALLOCATION_RESULTS } from '@/lib/graphql/operations/allocation';
import { labelize, percent } from '@/lib/format';
import type { Allocation, AllocationStatus } from '@/lib/types';
import { StatusBadge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { Select } from '@/components/ui/form';
import { Pager, Table, TBody, Td, Th } from '@/components/ui/table';

const STATUSES: AllocationStatus[] = ['ALLOCATED', 'UNALLOCATED', 'PUBLISHED', 'SKIPPED'];
const PAGE_SIZE = 100;

/** One row per student in the round: where they were placed, or why not. */
export function AllocationResultsTable({ roundId }: { roundId: string }) {
  const [status, setStatus] = useState<AllocationStatus | ''>('');
  const [page, setPage] = useState(0);
  const { data, loading, error } = useQuery<{ allocationResults: Allocation[] }>(ALLOCATION_RESULTS, {
    variables: { roundId, status: status || undefined, skip: page * PAGE_SIZE, take: PAGE_SIZE },
  });
  const results = data?.allocationResults ?? [];

  const changeStatus = (next: AllocationStatus | '') => {
    setStatus(next);
    setPage(0);
  };

  return (
    <Card
      title="Results"
      description="Best score first."
      actions={
        <Select aria-label="Filter results" options={STATUSES} value={status} onValueChange={changeStatus} emptyLabel="All results" className="w-44" />
      }
      bodyClassName="p-0"
    >
      <div className="p-4">
        <QueryState loading={loading} error={error} hasData={!!data}>
          {results.length ? (
            <Table className="shadow-none">
              <thead>
                <tr>
                  <Th>Student</Th>
                  <Th>Status</Th>
                  <Th>Internship</Th>
                  <Th>Score</Th>
                  <Th>Choice</Th>
                  <Th>Group</Th>
                  <Th>Reason</Th>
                </tr>
              </thead>
              <TBody>
                {results.map((result) => (
                  <tr key={result.id}>
                    <Td>
                      <p className="font-medium text-slate-900">{result.student?.name ?? result.studentId}</p>
                      <p className="text-xs text-slate-500">{result.student?.email}</p>
                    </Td>
                    <Td>
                      <StatusBadge status={result.status} />
                    </Td>
                    <Td>
                      {result.internship ? (
                        <>
                          {result.internship.title}
                          <p className="text-xs text-slate-500">{result.internship.companyName}</p>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </Td>
                    <Td className="tabular-nums">{percent(result.score)}</Td>
                    <Td className="tabular-nums">
                      {result.preferenceRank ? `#${result.preferenceRank} of ${result.candidateCount}` : `${result.candidateCount} eligible`}
                    </Td>
                    <Td className="text-xs">
                      {result.socialCategory ?? '—'} · {labelize(result.districtType)}
                    </Td>
                    <Td className="max-w-xs whitespace-normal text-xs text-slate-500">{result.reason ?? ''}</Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState title="No results match this filter" />
          )}
          <Pager page={page} count={results.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </QueryState>
      </div>
    </Card>
  );
}
