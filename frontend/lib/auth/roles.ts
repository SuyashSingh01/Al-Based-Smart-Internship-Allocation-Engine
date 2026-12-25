import type { UserRole } from '../types';

const HOME_BY_ROLE: Record<UserRole, string> = {
  STUDENT: '/student',
  COMPANY: '/company',
  ADMIN: '/admin',
};

/** Where a user lands after signing in. */
export function homePathFor(role: UserRole | null | undefined): string {
  return role ? HOME_BY_ROLE[role] : '/';
}

/** Only follow same-site relative paths, so `?next=` can't redirect off-site. */
export function safeNextPath(next: string | null): string | null {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}
