'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { useEffect } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { homePathFor } from '@/lib/auth/roles';
import { cn } from '@/lib/cn';
import { labelize } from '@/lib/format';
import type { UserRole } from '@/lib/types';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, LoadingBlock } from '@/components/ui/feedback';

export interface SectionLink {
  href: string;
  label: string;
  /** Match only this exact path (for a section's index page). */
  exact?: boolean;
  /** Extra paths that also belong to this tab, e.g. a listing's sub-pages. */
  matches?: RegExp;
}

function isLinkActive(link: SectionLink, pathname: string): boolean {
  if (link.matches?.test(pathname)) return true;
  return link.exact ? pathname === link.href : pathname.startsWith(link.href);
}

interface RoleSectionProps {
  role: UserRole;
  links: SectionLink[];
  children: React.ReactNode;
}

/**
 * The frame of a role's dashboard: sends guests to log in, turns away other
 * roles, and shows the section's tab bar. The API enforces the same rules;
 * this only keeps people out of screens they can't use.
 */
export function RoleSection({ role, links, children }: RoleSectionProps) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, user, router, pathname]);

  if (loading || !user) return <LoadingBlock />;

  if (user.role !== role) {
    return (
      <EmptyState
        icon={<ShieldAlert className="h-8 w-8" />}
        title={`This area is for ${labelize(role).toLowerCase()} accounts`}
        description={`You're signed in as ${labelize(user.role).toLowerCase()}.`}
        action={<ButtonLink href={homePathFor(user.role)}>Go to my dashboard</ButtonLink>}
      />
    );
  }

  return (
    <div>
      <nav className="-mx-4 mb-6 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
        <ul className="flex gap-1">
          {links.map((link) => {
            const active = isLinkActive(link, pathname);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={cn(
                    '-mb-px block whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium',
                    active
                      ? 'border-brand-600 text-brand-700'
                      : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800',
                  )}
                >
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      {children}
    </div>
  );
}
