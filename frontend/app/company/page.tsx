'use client';

import Link from 'next/link';
import { useQuery } from '@apollo/client';
import { Plus } from 'lucide-react';
import { INTERNSHIPS, REMOVE_INTERNSHIP, UPDATE_INTERNSHIP } from '@/lib/graphql/operations/internships';
import { formatDate, formatStipend } from '@/lib/format';
import { useAction } from '@/lib/hooks/useAction';
import { useConfirmedDelete } from '@/lib/hooks/useConfirmedDelete';
import type { Company, Internship } from '@/lib/types';
import { Button, ButtonLink } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader, StatCard, StatGrid } from '@/components/ui/layout';
import { Table, TBody, Td, Th } from '@/components/ui/table';
import { RequireCompany } from '@/components/layout/ProfileGates';
import { InternshipAvailability } from '@/components/internships/InternshipCard';

/** A company's own listings, closed ones included. */
const MAX_LISTINGS = 200;

function ListingStats({ internships }: { internships: Internship[] }) {
  const open = internships.filter((i) => i.isActive);
  const seats = internships.reduce((sum, i) => sum + i.capacity, 0);
  const filled = internships.reduce((sum, i) => sum + i.filledPositions, 0);
  return (
    <StatGrid className="mb-6">
      <StatCard label="Listings" value={internships.length} />
      <StatCard label="Open" value={open.length} />
      <StatCard label="Seats" value={seats} />
      <StatCard label="Seats filled" value={filled} />
    </StatGrid>
  );
}

function Listings({ company }: { company: Company }) {
  const variables = { companyId: company.id, onlyActive: false, take: MAX_LISTINGS };
  const { data, loading, error, refetch } = useQuery<{ internships: Internship[] }>(INTERNSHIPS, { variables });
  const [update, { loading: updating }] = useAction(UPDATE_INTERNSHIP, { success: 'Listing updated' });
  const [deleteListing, { loading: removing }] = useConfirmedDelete(REMOVE_INTERNSHIP, {
    noun: 'listing',
    warning: 'Its applications are deleted too.',
    onDeleted: refetch,
  });
  const internships = data?.internships ?? [];

  const toggleOpen = (internship: Internship) =>
    update({ id: internship.id, input: { isActive: !internship.isActive } });

  return (
    <>
      <PageHeader
        title={company.name}
        description="Your internship listings. Closed listings stay here but drop out of search, matching and allocation."
        actions={
          <ButtonLink href="/company/internships/new">
            <Plus className="h-4 w-4" />
            Post internship
          </ButtonLink>
        }
      />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {internships.length ? (
          <>
            <ListingStats internships={internships} />
            <Table>
              <thead>
                <tr>
                  <Th>Internship</Th>
                  <Th>Status</Th>
                  <Th>Seats</Th>
                  <Th>Stipend</Th>
                  <Th>Posted</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <TBody>
                {internships.map((internship) => (
                  <tr key={internship.id}>
                    <Td>
                      <Link href={`/internships/${internship.id}`} className="font-medium text-slate-900 hover:text-brand-700">
                        {internship.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {internship.location} · {internship.sector}
                      </p>
                    </Td>
                    <Td>
                      <InternshipAvailability internship={internship} />
                    </Td>
                    <Td className="tabular-nums">
                      {internship.filledPositions}/{internship.capacity}
                    </Td>
                    <Td>{formatStipend(internship.stipend)}</Td>
                    <Td>{formatDate(internship.createdAt)}</Td>
                    <Td>
                      <div className="flex justify-end gap-1">
                        <ButtonLink href={`/company/internships/${internship.id}/applicants`} size="sm">
                          Applicants
                        </ButtonLink>
                        <ButtonLink href={`/company/internships/${internship.id}/edit`} variant="secondary" size="sm">
                          Edit
                        </ButtonLink>
                        <Button variant="ghost" size="sm" disabled={updating} onClick={() => toggleOpen(internship)}>
                          {internship.isActive ? 'Close' : 'Reopen'}
                        </Button>
                        <Button variant="ghost" size="sm" disabled={removing} onClick={() => deleteListing(internship.id, internship.title)} className="text-red-600 hover:bg-red-50 hover:text-red-700">
                          Delete
                        </Button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </TBody>
            </Table>
          </>
        ) : (
          <EmptyState
            title="No listings yet"
            description="Post your first internship to start receiving applications and allocations."
            action={<ButtonLink href="/company/internships/new">Post internship</ButtonLink>}
          />
        )}
      </QueryState>
    </>
  );
}

export default function CompanyListingsPage() {
  return <RequireCompany>{(company) => <Listings company={company} />}</RequireCompany>;
}
