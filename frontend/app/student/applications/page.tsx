'use client';

import Link from 'next/link';
import { useQuery } from '@apollo/client';
import { WITHDRAW_APPLICATION } from '@/lib/graphql/operations/applications';
import { MY_APPLICATIONS, MY_MATCHES } from '@/lib/graphql/operations/students';
import { WITHDRAWABLE_STATUSES } from '@/lib/constants';
import { formatDate, percent } from '@/lib/format';
import { useAction } from '@/lib/hooks/useAction';
import type { Application } from '@/lib/types';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { Table, TBody, Td, Th } from '@/components/ui/table';
import { RequireStudentProfile } from '@/components/layout/ProfileGates';

function withdrawWarning(application: Application): string {
  return application.status === 'ACCEPTED'
    ? 'Withdraw this accepted application? Your seat will be given back.'
    : 'Withdraw this application? This cannot be undone.';
}

function ApplicationsTable() {
  const { data, loading, error } = useQuery<{ myApplications: Application[] }>(MY_APPLICATIONS);
  const [withdraw, { loading: withdrawing }] = useAction(WITHDRAW_APPLICATION, {
    success: 'Application withdrawn',
    refetchQueries: [MY_APPLICATIONS, MY_MATCHES],
  });
  const applications = data?.myApplications ?? [];

  const handleWithdraw = (application: Application) => {
    if (window.confirm(withdrawWarning(application))) void withdraw({ id: application.id });
  };

  return (
    <>
      <PageHeader title="My applications" description="Track every application and the company's decision." />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {applications.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Internship</Th>
                <Th>Status</Th>
                <Th>Match</Th>
                <Th>Applied</Th>
                <Th>Decided</Th>
                <Th />
              </tr>
            </thead>
            <TBody>
              {applications.map((application) => (
                <tr key={application.id}>
                  <Td>
                    <Link href={`/internships/${application.internshipId}`} className="font-medium text-slate-900 hover:text-brand-700">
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
                  <Td>{formatDate(application.respondedAt)}</Td>
                  <Td className="text-right">
                    {WITHDRAWABLE_STATUSES.includes(application.status) && (
                      <Button variant="ghost" size="sm" disabled={withdrawing} onClick={() => handleWithdraw(application)}>
                        Withdraw
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState
            title="No applications yet"
            description="Apply from your recommendations or by browsing open internships."
            action={<ButtonLink href="/student">See recommendations</ButtonLink>}
          />
        )}
      </QueryState>
    </>
  );
}

export default function StudentApplicationsPage() {
  return <RequireStudentProfile>{() => <ApplicationsTable />}</RequireStudentProfile>;
}
