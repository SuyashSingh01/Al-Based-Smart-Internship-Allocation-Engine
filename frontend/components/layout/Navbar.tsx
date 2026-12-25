'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { GraduationCap, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { homePathFor } from '@/lib/auth/roles';
import { cn } from '@/lib/cn';
import { labelize } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';

const PUBLIC_LINKS = [
  { href: '/', label: 'Internships' },
  { href: '/companies', label: 'Companies' },
];

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' || pathname.startsWith('/internships') : pathname.startsWith(href);
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const links = user ? [...PUBLIC_LINKS, { href: homePathFor(user.role), label: 'Dashboard' }] : PUBLIC_LINKS;

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    router.push('/');
  };

  const navLinks = links.map((link) => (
    <Link
      key={link.href}
      href={link.href}
      onClick={() => setOpen(false)}
      className={cn(
        'rounded-md px-3 py-2 text-sm font-medium',
        isActive(pathname, link.href) ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:text-slate-900',
      )}
    >
      {link.label}
    </Link>
  ));

  const account = loading ? null : user ? (
    <div className="flex items-center gap-3">
      <div className="text-right leading-tight">
        <p className="text-sm font-medium text-slate-900">{user.name}</p>
        <Badge tone="indigo" className="mt-0.5">
          {labelize(user.role)}
        </Badge>
      </div>
      <Button variant="ghost" size="sm" onClick={handleLogout} aria-label="Log out">
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  ) : (
    <div className="flex items-center gap-2">
      <ButtonLink href="/login" variant="ghost" size="sm" onClick={() => setOpen(false)}>
        Log in
      </ButtonLink>
      <ButtonLink href="/register" size="sm" onClick={() => setOpen(false)}>
        Sign up
      </ButtonLink>
    </div>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="hidden sm:inline">PM Internship Scheme</span>
        </Link>

        <nav className="hidden flex-1 items-center gap-1 md:flex">{navLinks}</nav>
        <div className="hidden md:block">{account}</div>

        <Button variant="ghost" size="sm" className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {open && (
        <div className="space-y-3 border-t border-slate-200 px-4 py-3 md:hidden">
          <nav className="flex flex-col">{navLinks}</nav>
          {account}
        </div>
      )}
    </header>
  );
}
