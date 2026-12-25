'use client';

import Link from 'next/link';
import { useQuery } from '@apollo/client';
import { useState } from 'react';
import { ALL_APPLICATIONS, REMOVE_APPLICATION } from '@/lib/graphql/operations/applications';
import { formatDate, percent } from '@/lib/format';
import { useConfirmedDelete } from '@/lib/hooks/useConfirmedDelete';
import type { Application } from '@/lib/types';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { Pager, Table, TBody, Td, Th } from '@/components/ui/table';

const PAGE_SIZE = 100;

export default function AdminApplicationsPage() {
  const [page, setPage] = useState(0);
  const { data, loading, error, refetch } = useQuery<{ applications: Application[] }>(ALL_APPLICATIONS, {
    variables: { skip: page * PAGE_SIZE, take: PAGE_SIZE },
  });
  const [deleteApplication, { loading: deleting }] = useConfirmedDelete(REMOVE_APPLICATION, {
    noun: 'application',
    onDeleted: refetch,
  });
  const applications = data?.applications ?? [];

  return (
    <>
      <PageHeader title="Applications" description="Every application on the platform, newest first." />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {applications.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Internship</Th>
                <Th>Status</Th>
                <Th>Match</Th>
                <Th>Applied</Th>
                <Th />
              </tr>
            </thead>
            <TBody>
              {applications.map((application) => (
                <tr key={application.id}>
                  <Td>
                    <p className="font-medium text-slate-900">{application.student?.name ?? '—'}</p>
                    <p className="text-xs text-slate-500">{application.student?.email}</p>
                  </Td>
                  <Td>
                    <Link href={`/internships/${application.internshipId}`} className="text-slate-900 hover:text-brand-700">
                      {application.internship?.title ?? 'Internship'}
                    </Link>
                    <p className="text-xs text-slate-500">{application.internship?.companyName}</p>
                  </Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge status={application.status} />
                      {application.allocationRoundId && <Badge tone="blue">Allocated</Badge>}
                    </div>
                  </Td>
                  <Td className="tabular-nums">{percent(application.matchScore?.overallScore)}</Td>
                  <Td>{formatDate(application.appliedAt)}</Td>
                  <Td className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={deleting}
                      onClick={() =>
                        deleteApplication(application.id, `${application.student?.name ?? 'student'} → ${application.internship?.title ?? 'internship'}`)
                      }
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      Delete
                    </Button>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="No applications yet" />
        )}
        <Pager page={page} count={applications.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </QueryState>
    </>
  );
}
