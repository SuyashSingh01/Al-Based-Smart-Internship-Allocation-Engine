'use client';

import { useQuery } from '@apollo/client';
import { STUDENTS } from '@/lib/graphql/operations/students';
import { useSearchPaging } from '@/lib/hooks/useSearchPaging';
import type { Student } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { SearchInput } from '@/components/ui/search-input';
import { Pager } from '@/components/ui/table';
import { StudentSummary } from '@/components/students/StudentSummary';

const PAGE_SIZE = 20;

export default function FindCandidatesPage() {
  const { search, setSearch, page, setPage, variables } = useSearchPaging(PAGE_SIZE);
  const { data, loading, error } = useQuery<{ students: Student[] }>(STUDENTS, { variables });
  const students = data?.students ?? [];

  return (
    <>
      <PageHeader title="Find candidates" description="Search student profiles by name or email." />
      <SearchInput label="Search students" placeholder="Name or email" value={search} onValueChange={setSearch} className="mb-6 max-w-md" />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {students.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {students.map((student) => (
              <Card key={student.id} title={student.name}>
                <StudentSummary student={student} />
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState title="No students found" />
        )}
        <Pager page={page} count={students.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </QueryState>
    </>
  );
}
