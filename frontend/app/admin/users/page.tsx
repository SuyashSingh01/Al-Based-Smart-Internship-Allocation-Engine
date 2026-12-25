'use client';

import { useQuery } from '@apollo/client';
import { useState } from 'react';
import { USERS } from '@/lib/graphql/operations/admin';
import { USER_ROLES } from '@/lib/constants';
import { formatDate, formatDateTime, labelize } from '@/lib/format';
import type { User, UserRole } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { Select } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/layout';
import { Pager, Table, TBody, Td, Th } from '@/components/ui/table';

const PAGE_SIZE = 50;

export default function AdminUsersPage() {
  const [role, setRole] = useState<UserRole | ''>('');
  const [page, setPage] = useState(0);
  const { data, loading, error } = useQuery<{ users: User[] }>(USERS, {
    variables: { role: role || undefined, skip: page * PAGE_SIZE, take: PAGE_SIZE },
  });
  const users = data?.users ?? [];

  const changeRole = (next: UserRole | '') => {
    setRole(next);
    setPage(0);
  };

  return (
    <>
      <PageHeader
        title="Users"
        description="Every account. Admins are created by the seed script, never by sign-up."
        actions={
          <Select aria-label="Filter by role" options={USER_ROLES} value={role} onValueChange={changeRole} emptyLabel="All roles" className="w-40" />
        }
      />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {users.length ? (
          <Table>
            <thead>
              <tr>
                <Th>User</Th>
                <Th>Role</Th>
                <Th>Sign-in</Th>
                <Th>Email verified</Th>
                <Th>Last login</Th>
                <Th>Joined</Th>
              </tr>
            </thead>
            <TBody>
              {users.map((user) => (
                <tr key={user.id}>
                  <Td>
                    <p className="font-medium text-slate-900">{user.name}</p>
                    <p className="text-xs text-slate-500">{user.email}</p>
                  </Td>
                  <Td>
                    <Badge tone="indigo">{labelize(user.role)}</Badge>
                  </Td>
                  <Td>{labelize(user.authProvider)}</Td>
                  <Td>{user.emailVerified ? 'Yes' : 'No'}</Td>
                  <Td>{formatDateTime(user.lastLoginAt)}</Td>
                  <Td>{formatDate(user.createdAt)}</Td>
                </tr>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="No users found" />
        )}
        <Pager page={page} count={users.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </QueryState>
    </>
  );
}
