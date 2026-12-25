'use client';

import { RoleSection, type SectionLink } from '@/components/layout/RoleSection';

const LINKS: SectionLink[] = [
  { href: '/admin', label: 'Overview', exact: true },
  { href: '/admin/allocation', label: 'Allocation' },
  { href: '/admin/matching', label: 'Batch matching' },
  { href: '/admin/applications', label: 'Applications' },
  { href: '/admin/students', label: 'Students' },
  { href: '/admin/companies', label: 'Companies' },
  { href: '/admin/users', label: 'Users' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleSection role="ADMIN" links={LINKS}>
      {children}
    </RoleSection>
  );
}
