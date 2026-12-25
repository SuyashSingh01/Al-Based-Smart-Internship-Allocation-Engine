'use client';

import { useQuery } from '@apollo/client';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { homePathFor } from '@/lib/auth/roles';
import { INTERNSHIPS } from '@/lib/graphql/operations/internships';
import { useDebouncedValue } from '@/lib/hooks/useDebouncedValue';
import { useFormState } from '@/lib/hooks/useFormState';
import type { Internship } from '@/lib/types';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { Pager } from '@/components/ui/table';
import { InternshipCard } from '@/components/internships/InternshipCard';
import {
  EMPTY_INTERNSHIP_FILTERS,
  InternshipFilters,
  filterVariables,
  type InternshipFilterValues,
} from '@/components/internships/InternshipFilters';

const PAGE_SIZE = 12;

function Hero() {
  const { user } = useAuth();
  return (
    <section className="mb-8 overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-800 px-6 py-10 text-white sm:px-10">
      <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
        <Sparkles className="h-3.5 w-3.5" />
        AI-powered matching with fair seat allocation
      </p>
      <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Find the internship that fits you</h1>
      <p className="mt-3 max-w-2xl text-brand-100">
        Browse open internships, or build a profile to get ranked recommendations with a clear explanation of why each one fits.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {user ? (
          <ButtonLink href={homePathFor(user.role)} className="bg-white text-brand-700 hover:bg-brand-50">
            Go to my dashboard
          </ButtonLink>
        ) : (
          <>
            <ButtonLink href="/register" className="bg-white text-brand-700 hover:bg-brand-50">
              Get matched
            </ButtonLink>
            <ButtonLink href="/register?role=COMPANY" variant="ghost" className="text-white hover:bg-white/10 hover:text-white">
              I&apos;m hiring
            </ButtonLink>
          </>
        )}
      </div>
    </section>
  );
}

export default function BrowseInternshipsPage() {
  const { values, set } = useFormState<InternshipFilterValues>(EMPTY_INTERNSHIP_FILTERS);
  const [page, setPage] = useState(0);
  const filters = useDebouncedValue(values);

  const changeFilter = <K extends keyof InternshipFilterValues>(key: K, value: InternshipFilterValues[K]) => {
    set(key, value);
    setPage(0);
  };

  const { data, loading, error } = useQuery<{ internships: Internship[] }>(INTERNSHIPS, {
    variables: { ...filterVariables(filters), onlyActive: true, skip: page * PAGE_SIZE, take: PAGE_SIZE },
  });
  const internships = data?.internships ?? [];

  return (
    <>
      <Hero />
      <InternshipFilters values={values} onChange={changeFilter} />
      <div className="mt-6">
        <QueryState loading={loading} error={error} hasData={!!data}>
          {internships.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {internships.map((internship) => (
                <InternshipCard key={internship.id} internship={internship} />
              ))}
            </div>
          ) : (
            <EmptyState title="No internships found" description="Try a different search, or clear the sector and location filters." />
          )}
          <Pager page={page} count={internships.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
        </QueryState>
      </div>
    </>
  );
}
