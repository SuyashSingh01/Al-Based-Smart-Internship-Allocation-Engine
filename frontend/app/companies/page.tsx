'use client';

import { useQuery } from '@apollo/client';
import { COMPANIES } from '@/lib/graphql/operations/companies';
import { useSearchPaging } from '@/lib/hooks/useSearchPaging';
import type { Company } from '@/lib/types';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { SearchInput } from '@/components/ui/search-input';
import { Pager } from '@/components/ui/table';
import { CompanyCard } from '@/components/companies/CompanyCard';

const PAGE_SIZE = 24;

export default function CompaniesPage() {
  const { search, setSearch, page, setPage, variables } = useSearchPaging(PAGE_SIZE);
  const { data, loading, error } = useQuery<{ companies: Company[] }>(COMPANIES, { variables });
  const companies = data?.companies ?? [];

  return (
    <>
      <PageHeader title="Companies" description="Organisations offering internships under the scheme." />
      <SearchInput label="Search companies" placeholder="Search by name" value={search} onValueChange={setSearch} className="mb-6 max-w-md" />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {companies.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {companies.map((company) => (
              <CompanyCard key={company.id} company={company} />
            ))}
          </div>
        ) : (
          <EmptyState title="No companies found" />
        )}
        <Pager page={page} count={companies.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </QueryState>
    </>
  );
}
