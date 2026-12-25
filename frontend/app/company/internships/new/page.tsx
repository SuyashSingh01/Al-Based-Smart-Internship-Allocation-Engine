'use client';

import { useRouter } from 'next/navigation';
import { CREATE_INTERNSHIP, INTERNSHIPS } from '@/lib/graphql/operations/internships';
import { useAction } from '@/lib/hooks/useAction';
import { PageHeader } from '@/components/ui/layout';
import { RequireCompany } from '@/components/layout/ProfileGates';
import { InternshipForm, type InternshipInput } from '@/components/internships/InternshipForm';

function NewInternship() {
  const router = useRouter();
  const [create, { loading }] = useAction(CREATE_INTERNSHIP, {
    success: 'Internship posted',
    refetchQueries: [INTERNSHIPS],
  });

  const handleSubmit = async (input: InternshipInput) => {
    if (await create({ input })) router.push('/company');
  };

  return (
    <>
      <PageHeader title="Post an internship" description="The listing is published under your company as soon as you save it." />
      <InternshipForm submitLabel="Publish listing" submitting={loading} onSubmit={handleSubmit} />
    </>
  );
}

export default function NewInternshipPage() {
  return <RequireCompany>{() => <NewInternship />}</RequireCompany>;
}
