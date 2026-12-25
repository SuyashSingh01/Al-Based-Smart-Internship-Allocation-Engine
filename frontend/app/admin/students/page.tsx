'use client';

import { useQuery } from '@apollo/client';
import { REMOVE_STUDENT, STUDENTS } from '@/lib/graphql/operations/students';
import { formatDate, labelize } from '@/lib/format';
import { useConfirmedDelete } from '@/lib/hooks/useConfirmedDelete';
import { useSearchPaging } from '@/lib/hooks/useSearchPaging';
import type { Student } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { SearchInput } from '@/components/ui/search-input';
import { Pager, Table, TBody, Td, Th } from '@/components/ui/table';

const PAGE_SIZE = 50;

export default function AdminStudentsPage() {
  const { search, setSearch, page, setPage, variables } = useSearchPaging(PAGE_SIZE);
  const { data, loading, error, refetch } = useQuery<{ students: Student[] }>(STUDENTS, { variables });
  const [deleteStudent, { loading: deleting }] = useConfirmedDelete(REMOVE_STUDENT, {
    noun: 'student',
    warning: 'Their applications are deleted too.',
    onDeleted: refetch,
  });
  const students = data?.students ?? [];

  return (
    <>
      <PageHeader title="Students" description="Every student profile, with the attributes used for fairness and quotas." />
      <SearchInput label="Search students" placeholder="Name or email" value={search} onValueChange={setSearch} className="mb-4 max-w-md" />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {students.length ? (
          <Table>
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Education</Th>
                <Th>CGPA</Th>
                <Th>Category</Th>
                <Th>District</Th>
                <Th>Joined</Th>
                <Th />
              </tr>
            </thead>
            <TBody>
              {students.map((student) => (
                <tr key={student.id}>
                  <Td>
                    <p className="font-medium text-slate-900">{student.name}</p>
                    <p className="text-xs text-slate-500">{student.email}</p>
                  </Td>
                  <Td>
                    {labelize(student.qualification)}
                    <p className="text-xs text-slate-500">{student.fieldOfStudy}</p>
                  </Td>
                  <Td className="tabular-nums">{student.cgpa.toFixed(2)}</Td>
                  <Td>{student.socialCategory}</Td>
                  <Td>{labelize(student.districtType)}</Td>
                  <Td>{formatDate(student.createdAt)}</Td>
                  <Td className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={deleting}
                      onClick={() => deleteStudent(student.id, student.name)}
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
          <EmptyState title="No students found" />
        )}
        <Pager page={page} count={students.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </QueryState>
    </>
  );
}
