'use client';

import { useQuery } from '@apollo/client';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthProvider';
import { CREATE_STUDENT, MY_STUDENT_PROFILE, UPDATE_STUDENT } from '@/lib/graphql/operations/students';
import { useAction } from '@/lib/hooks/useAction';
import type { Student } from '@/lib/types';
import { QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { StudentProfileForm, type StudentInput } from '@/components/students/StudentProfileForm';

export default function StudentProfilePage() {
  const router = useRouter();
  const { user } = useAuth();
  const { data, loading, error } = useQuery<{ myStudentProfile: Student | null }>(MY_STUDENT_PROFILE);
  const [create, { loading: creating }] = useAction(CREATE_STUDENT, {
    success: 'Profile created. Now find your matches!',
    refetchQueries: [MY_STUDENT_PROFILE],
  });
  const [update, { loading: updating }] = useAction(UPDATE_STUDENT, { success: 'Profile saved' });

  const student = data?.myStudentProfile;

  const handleSubmit = async (input: StudentInput) => {
    if (student) {
      await update({ id: student.id, input });
    } else if (await create({ input })) {
      router.push('/student');
    }
  };

  return (
    <>
      <PageHeader
        title={student ? 'Your profile' : 'Create your profile'}
        description="Keep this up to date: matching and allocation read it every time they run."
      />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {/* Keyed so the form re-initialises once the profile has loaded or been created. */}
        <StudentProfileForm
          key={student?.id ?? 'new'}
          student={student}
          defaults={{ name: user?.name ?? '', email: user?.email ?? '' }}
          submitLabel={student ? 'Save changes' : 'Create profile'}
          submitting={creating || updating}
          onSubmit={handleSubmit}
        />
      </QueryState>
    </>
  );
}
