'use client';

import { useQuery } from '@apollo/client';
import { Building2, UserRound } from 'lucide-react';
import { MY_COMPANY } from '@/lib/graphql/operations/companies';
import { MY_STUDENT_PROFILE } from '@/lib/graphql/operations/students';
import type { Company, Student } from '@/lib/types';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';

/** Renders children with the student's profile, or a prompt to create one. */
export function RequireStudentProfile({ children }: { children: (student: Student) => React.ReactNode }) {
  const { data, loading, error } = useQuery<{ myStudentProfile: Student | null }>(MY_STUDENT_PROFILE);
  const student = data?.myStudentProfile;

  return (
    <QueryState loading={loading} error={error} hasData={!!data}>
      {student ? (
        children(student)
      ) : (
        <EmptyState
          icon={<UserRound className="h-8 w-8" />}
          title="Set up your student profile first"
          description="Your skills, education and preferences are what the AI uses to rank internships for you."
          action={<ButtonLink href="/student/profile">Create profile</ButtonLink>}
        />
      )}
    </QueryState>
  );
}

/** Renders children with the recruiter's company, or a prompt to create one. */
export function RequireCompany({ children }: { children: (company: Company) => React.ReactNode }) {
  const { data, loading, error } = useQuery<{ myCompany: Company | null }>(MY_COMPANY);
  const company = data?.myCompany;

  return (
    <QueryState loading={loading} error={error} hasData={!!data}>
      {company ? (
        children(company)
      ) : (
        <EmptyState
          icon={<Building2 className="h-8 w-8" />}
          title="Set up your company profile first"
          description="Listings are always posted under your company."
          action={<ButtonLink href="/company/profile">Create company profile</ButtonLink>}
        />
      )}
    </QueryState>
  );
}
