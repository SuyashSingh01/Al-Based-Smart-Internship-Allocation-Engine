'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@apollo/client';
import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
import { UPDATE_APPLICATION_STATUS } from '@/lib/graphql/operations/applications';
import { APPLICATIONS_BY_INTERNSHIP, INTERNSHIP } from '@/lib/graphql/operations/internships';
import { APPLICATION_STATUSES } from '@/lib/constants';
import { useAction } from '@/lib/hooks/useAction';
import type { Application, ApplicationStatus, Internship } from '@/lib/types';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/layout';
import { ApplicantCard } from '@/components/applications/ApplicantCard';
import { InternshipAvailability } from '@/components/internships/InternshipCard';

const DECISION_MESSAGES: Partial<Record<ApplicationStatus, string>> = {
  MATCHED: 'Applicant shortlisted',
  ACCEPTED: 'Applicant accepted. One seat taken.',
  REJECTED: 'Applicant rejected',
};

/** Best match first; applications without a score go last. */
function byMatchScore(a: Application, b: Application): number {
  return (b.matchScore?.overallScore ?? -1) - (a.matchScore?.overallScore ?? -1);
}

export default function ApplicantsPage() {
  const { id } = useParams<{ id: string }>();
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [pending, setPending] = useState<{ id: string; status: ApplicationStatus } | null>(null);

  const internshipQuery = useQuery<{ internship: Internship }>(INTERNSHIP, { variables: { id } });
  const applicantsQuery = useQuery<{ applicationsByInternship: Application[] }>(APPLICATIONS_BY_INTERNSHIP, {
    variables: { internshipId: id },
  });
  // Accepting changes the seat count, so the listing is refetched too.
  const [decide] = useAction<{ updateApplicationStatus: Application }>(UPDATE_APPLICATION_STATUS, {
    success: (data) => DECISION_MESSAGES[data.updateApplicationStatus.status] ?? 'Application updated',
    refetchQueries: [INTERNSHIP],
  });

  const internship = internshipQuery.data?.internship;
  const applicants = useMemo(() => {
    const all = applicantsQuery.data?.applicationsByInternship ?? [];
    return all.filter((a) => !statusFilter || a.status === statusFilter).sort(byMatchScore);
  }, [applicantsQuery.data, statusFilter]);

  const handleDecide = async (application: Application, status: ApplicationStatus) => {
    if (status === 'REJECTED' && !window.confirm(`Reject ${application.student?.name ?? 'this applicant'}? This is final.`)) return;
    setPending({ id: application.id, status });
    await decide({ id: application.id, input: { status } });
    setPending(null);
  };

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/company" className="inline-flex items-center gap-1 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Listings
          </Link>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            Applicants {internship && <InternshipAvailability internship={internship} />}
          </span>
        }
        description={
          internship && `${internship.title} · ${internship.filledPositions} of ${internship.capacity} seats filled`
        }
        actions={
          <Select
            aria-label="Filter by status"
            options={APPLICATION_STATUSES}
            value={statusFilter}
            onValueChange={(status) => setStatusFilter(status)}
            emptyLabel="All statuses"
            className="w-44"
          />
        }
      />
      <QueryState loading={applicantsQuery.loading} error={applicantsQuery.error} hasData={!!applicantsQuery.data}>
        {applicants.length ? (
          <div className="space-y-4">
            {applicants.map((application) => (
              <ApplicantCard
                key={application.id}
                application={application}
                pendingStatus={pending?.id === application.id ? pending.status : null}
                onDecide={(status) => handleDecide(application, status)}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title={statusFilter ? 'No applicants with this status' : 'No applicants yet'}
            description="Students who apply, and students placed here by an allocation round, show up in this list ranked by match score."
          />
        )}
      </QueryState>
    </>
  );
}
