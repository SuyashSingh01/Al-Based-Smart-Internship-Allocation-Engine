'use client';

import { useQuery } from '@apollo/client';
import { useRouter } from 'next/navigation';
import { CREATE_COMPANY, MY_COMPANY, UPDATE_COMPANY } from '@/lib/graphql/operations/companies';
import { useAction } from '@/lib/hooks/useAction';
import type { Company } from '@/lib/types';
import { QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { CompanyForm, type CompanyInput } from '@/components/companies/CompanyForm';

export default function CompanyProfilePage() {
  const router = useRouter();
  const { data, loading, error } = useQuery<{ myCompany: Company | null }>(MY_COMPANY);
  const [create, { loading: creating }] = useAction(CREATE_COMPANY, {
    success: 'Company created. Post your first internship!',
    refetchQueries: [MY_COMPANY],
  });
  const [update, { loading: updating }] = useAction(UPDATE_COMPANY, { success: 'Company profile saved' });

  const company = data?.myCompany;

  const handleSubmit = async (input: CompanyInput) => {
    if (company) {
      await update({ id: company.id, input });
    } else if (await create({ input })) {
      router.push('/company');
    }
  };

  return (
    <>
      <PageHeader
        title={company ? 'Company profile' : 'Create your company'}
        description={company ? undefined : 'You become the owner of this company. One company per recruiter account.'}
      />
      <QueryState loading={loading} error={error} hasData={!!data}>
        <CompanyForm
          key={company?.id ?? 'new'}
          company={company}
          submitLabel={company ? 'Save changes' : 'Create company'}
          submitting={creating || updating}
          onSubmit={handleSubmit}
        />
      </QueryState>
    </>
  );
}
