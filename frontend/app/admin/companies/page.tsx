'use client';

import Link from 'next/link';
import { useQuery } from '@apollo/client';
import { COMPANIES, REMOVE_COMPANY } from '@/lib/graphql/operations/companies';
import { formatDate } from '@/lib/format';
import { useConfirmedDelete } from '@/lib/hooks/useConfirmedDelete';
import { useSearchPaging } from '@/lib/hooks/useSearchPaging';
import type { Company } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { SearchInput } from '@/components/ui/search-input';
import { Pager, Table, TBody, Td, Th } from '@/components/ui/table';

const PAGE_SIZE = 50;

export default function AdminCompaniesPage() {
  const { search, setSearch, page, setPage, variables } = useSearchPaging(PAGE_SIZE);
  const { data, loading, error, refetch } = useQuery<{ companies: Company[] }>(COMPANIES, { variables });
  const [deleteCompany, { loading: deleting }] = useConfirmedDelete(REMOVE_COMPANY, {
    noun: 'company',
    warning: 'Its internships stay listed under the company name but are no longer linked to it.',
    onDeleted: refetch,
  });
  const companies = data?.companies ?? [];

  return (
    <>
      <PageHeader title="Companies" />
      <SearchInput label="Search companies" placeholder="Search by name" value={search} onValueChange={setSearch} className="mb-4 max-w-md" />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {companies.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Company</Th>
                <Th>Sector</Th>
                <Th>Headquarters</Th>
                <Th>Verified</Th>
                <Th>Created</Th>
                <Th />
              </tr>
            </thead>
            <TBody>
              {companies.map((company) => (
                <tr key={company.id}>
                  <Td>
                    <Link href={`/companies/${company.id}`} className="font-medium text-slate-900 hover:text-brand-700">
                      {company.name}
                    </Link>
                  </Td>
                  <Td>{company.sector ?? '—'}</Td>
                  <Td>{company.headquartersLocation ?? '—'}</Td>
                  <Td>{company.isVerified ? <Badge tone="green">Verified</Badge> : <Badge>No</Badge>}</Td>
                  <Td>{formatDate(company.createdAt)}</Td>
                  <Td className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={deleting}
                      onClick={() => deleteCompany(company.id, company.name)}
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
          <EmptyState title="No companies found" />
        )}
        <Pager page={page} count={companies.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </QueryState>
    </>
  );
}
