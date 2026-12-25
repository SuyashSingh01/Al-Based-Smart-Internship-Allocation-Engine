'use client';

import { RoleSection, type SectionLink } from '@/components/layout/RoleSection';

const LINKS: SectionLink[] = [
  // A listing's edit and applicants pages live under Listings.
  { href: '/company', label: 'Listings', exact: true, matches: /^\/company\/internships\/(?!new$)/ },
  { href: '/company/internships/new', label: 'Post internship', exact: true },
  { href: '/company/students', label: 'Find candidates' },
  { href: '/company/profile', label: 'Company profile' },
];

export default function CompanyLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleSection role="COMPANY" links={LINKS}>
      {children}
    </RoleSection>
  );
}
