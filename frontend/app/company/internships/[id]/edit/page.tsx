'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@apollo/client';
import { ArrowLeft } from 'lucide-react';
import { INTERNSHIP, UPDATE_INTERNSHIP } from '@/lib/graphql/operations/internships';
import { useAction } from '@/lib/hooks/useAction';
import type { Internship } from '@/lib/types';
import { QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { InternshipForm, type InternshipInput } from '@/components/internships/InternshipForm';

export default function EditInternshipPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading, error } = useQuery<{ internship: Internship }>(INTERNSHIP, { variables: { id } });
  const [update, { loading: saving }] = useAction(UPDATE_INTERNSHIP, { success: 'Listing saved' });
  const internship = data?.internship;

  const handleSubmit = async (input: InternshipInput) => {
    if (await update({ id, input })) router.push('/company');
  };

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/company" className="inline-flex items-center gap-1 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" /> Listings
          </Link>
        }
        title="Edit listing"
        description={internship?.title}
      />
      <QueryState loading={loading} error={error} hasData={!!internship}>
        {internship && (
          <InternshipForm key={internship.id} internship={internship} submitLabel="Save changes" submitting={saving} onSubmit={handleSubmit} />
        )}
      </QueryState>
    </>
  );
}
