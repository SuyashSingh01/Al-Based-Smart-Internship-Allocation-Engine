'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@apollo/client';
import { ArrowLeft, Globe, MapPin } from 'lucide-react';
import { COMPANY } from '@/lib/graphql/operations/companies';
import type { Company } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { CompanyLogo, CompanyName } from '@/components/companies/CompanyCard';
import { InternshipCard } from '@/components/internships/InternshipCard';

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useQuery<{ company: Company }>(COMPANY, { variables: { id } });
  const company = data?.company;
  const openings = company?.internships?.filter((i) => i.isActive) ?? [];

  return (
    <QueryState loading={loading} error={error} hasData={!!company}>
      {company && (
        <div className="space-y-6">
          <Link href="/companies" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> All companies
          </Link>
          <Card>
            <div className="flex flex-wrap items-start gap-4">
              <CompanyLogo company={company} size="lg" />
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold text-slate-900">
                  <CompanyName company={company} />
                </h1>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                  {company.sector && <span>{company.sector}</span>}
                  {company.headquartersLocation && (
                    <span className="flex items-center gap-1">
                      <MapPin className="h-4 w-4" />
                      {company.headquartersLocation}
                    </span>
                  )}
                  {company.website && (
                    <a href={company.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-brand-700 hover:underline">
                      <Globe className="h-4 w-4" />
                      Website
                    </a>
                  )}
                </div>
                {company.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{company.description}</p>}
              </div>
            </div>
          </Card>

          <div>
            <h2 className="mb-3 text-lg font-semibold text-slate-900">Open internships ({openings.length})</h2>
            {openings.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {openings.map((internship) => (
                  <InternshipCard key={internship.id} internship={internship} />
                ))}
              </div>
            ) : (
              <EmptyState title="No open internships right now" />
            )}
          </div>
        </div>
      )}
    </QueryState>
  );
}
