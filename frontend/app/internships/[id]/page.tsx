'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@apollo/client';
import { ArrowLeft, Building2 } from 'lucide-react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { INTERNSHIP } from '@/lib/graphql/operations/internships';
import { MY_COMPANY } from '@/lib/graphql/operations/companies';
import { formatDate, labelize } from '@/lib/format';
import type { Company, Internship } from '@/lib/types';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { QueryState } from '@/components/ui/feedback';
import { DetailList, PageHeader, TagList } from '@/components/ui/layout';
import { ApplyPanel } from '@/components/applications/ApplyPanel';
import { CompanyName } from '@/components/companies/CompanyCard';
import { InternshipAvailability, InternshipMeta } from '@/components/internships/InternshipCard';

/** For the company that owns the listing: shortcuts to manage it. */
function OwnerPanel({ internship }: { internship: Internship }) {
  const { user } = useAuth();
  const isCompany = user?.role === 'COMPANY';
  const { data } = useQuery<{ myCompany: Company | null }>(MY_COMPANY, { skip: !isCompany });
  if (!isCompany || !data?.myCompany || data.myCompany.id !== internship.companyId) return null;

  return (
    <Card title="Your listing">
      <div className="flex flex-col gap-2">
        <ButtonLink href={`/company/internships/${internship.id}/applicants`}>Review applicants</ButtonLink>
        <ButtonLink href={`/company/internships/${internship.id}/edit`} variant="secondary">
          Edit listing
        </ButtonLink>
      </div>
    </Card>
  );
}

export default function InternshipDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useQuery<{ internship: Internship }>(INTERNSHIP, { variables: { id } });
  const internship = data?.internship;

  return (
    <QueryState loading={loading} error={error} hasData={!!internship}>
      {internship && (
        <>
          <PageHeader
            eyebrow={
              <Link href="/" className="inline-flex items-center gap-1 hover:text-slate-900">
                <ArrowLeft className="h-4 w-4" /> All internships
              </Link>
            }
            title={
              <span className="flex flex-wrap items-center gap-3">
                {internship.title} <InternshipAvailability internship={internship} />
              </span>
            }
            description={
              <span className="flex items-center gap-1.5">
                <Building2 className="h-4 w-4" />
                {internship.company ? (
                  <Link href={`/companies/${internship.company.id}`} className="hover:text-brand-700">
                    <CompanyName company={internship.company} />
                  </Link>
                ) : (
                  internship.companyName
                )}
                <span aria-hidden>·</span> {internship.sector}
              </span>
            }
          />

          <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
            <div className="space-y-6">
              <Card>
                <InternshipMeta internship={internship} />
                <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">{internship.description}</p>
              </Card>
              <Card title="Requirements">
                <div className="space-y-5">
                  <DetailList
                    items={[
                      ['Preferred qualification', labelize(internship.preferredQualification)],
                      ['Minimum CGPA', internship.minCgpa ? internship.minCgpa.toFixed(1) : 'None'],
                      ['Fields of study', internship.preferredFields?.join(', ') || 'Any'],
                      ['Languages', internship.requiredLanguages?.join(', ') || 'Any'],
                      ['Posted', formatDate(internship.createdAt)],
                    ]}
                  />
                  <div>
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">Required skills</p>
                    <TagList items={internship.requiredSkills} tone="brand" />
                  </div>
                  <div>
                    <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">Nice to have</p>
                    <TagList items={internship.preferredSkills} />
                  </div>
                </div>
              </Card>
            </div>
            <aside id="apply" className="space-y-6">
              <ApplyPanel internship={internship} />
              <OwnerPanel internship={internship} />
            </aside>
          </div>
        </>
      )}
    </QueryState>
  );
}
