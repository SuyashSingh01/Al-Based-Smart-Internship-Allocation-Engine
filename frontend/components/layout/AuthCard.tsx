import { OAUTH_START_URLS } from '@/lib/config';
import { buttonClasses } from '@/components/ui/button';

interface AuthCardProps {
  title: string;
  subtitle: React.ReactNode;
  children: React.ReactNode;
}

/** The centred card shared by the login and sign-up screens. */
export function AuthCard({ title, subtitle, children }: AuthCardProps) {
  return (
    <div className="mx-auto w-full max-w-md py-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

/** Social sign-in buttons. They only work when the backend has GOOGLE_* / META_* credentials. */
export function OAuthButtons() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs uppercase tracking-wide text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />
        or continue with
        <span className="h-px flex-1 bg-slate-200" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <a href={OAUTH_START_URLS.google} className={buttonClasses('secondary')}>
          Google
        </a>
        <a href={OAUTH_START_URLS.meta} className={buttonClasses('secondary')}>
          Facebook
        </a>
      </div>
    </div>
  );
}
