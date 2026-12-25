'use client';

import { RoleSection, type SectionLink } from '@/components/layout/RoleSection';

const LINKS: SectionLink[] = [
  { href: '/student', label: 'Recommendations', exact: true },
  { href: '/student/applications', label: 'Applications' },
  { href: '/student/allocations', label: 'Allocations' },
  { href: '/student/profile', label: 'Profile' },
];

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleSection role="STUDENT" links={LINKS}>
      {children}
    </RoleSection>
  );
}
