'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Briefcase, GraduationCap } from 'lucide-react';
import { Suspense, useState } from 'react';
import { useAuth, type RegisterValues } from '@/lib/auth/AuthProvider';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/graphql/errors';
import { useFormState } from '@/lib/hooks/useFormState';
import { Button } from '@/components/ui/button';
import { ErrorAlert, LoadingBlock } from '@/components/ui/feedback';
import { Field, Input } from '@/components/ui/form';
import { AuthCard, OAuthButtons } from '@/components/layout/AuthCard';

const MIN_PASSWORD_LENGTH = 8;

const ROLE_OPTIONS: Array<{ role: RegisterValues['role']; label: string; icon: React.ReactNode }> = [
  { role: 'STUDENT', label: "I'm a student", icon: <GraduationCap className="h-5 w-5" /> },
  { role: 'COMPANY', label: "I'm hiring", icon: <Briefcase className="h-5 w-5" /> },
];

/** A new account has no profile yet, so send it straight to the profile form. */
const AFTER_SIGN_UP: Record<RegisterValues['role'], string> = {
  STUDENT: '/student/profile',
  COMPANY: '/company/profile',
};

function RegisterForm() {
  const { register } = useAuth();
  const router = useRouter();
  const initialRole = useSearchParams().get('role') === 'COMPANY' ? 'COMPANY' : 'STUDENT';
  const { values, set } = useFormState<RegisterValues>({ name: '', email: '', password: '', role: initialRole });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register({ ...values, name: values.name.trim(), email: values.email.trim() });
      router.replace(AFTER_SIGN_UP[user.role === 'COMPANY' ? 'COMPANY' : 'STUDENT']);
    } catch (err) {
      setError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle={
        <>
          Already have one?{' '}
          <Link href="/login" className="font-medium text-brand-700 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorAlert error={error} />
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account type">
          {ROLE_OPTIONS.map((option) => (
            <button
              key={option.role}
              type="button"
              role="radio"
              aria-checked={values.role === option.role}
              onClick={() => set('role', option.role)}
              className={cn(
                'flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 text-sm font-medium transition-colors',
                values.role === option.role
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-slate-200 text-slate-600 hover:border-slate-300',
              )}
            >
              {option.icon}
              {option.label}
            </button>
          ))}
        </div>
        <Field label={values.role === 'COMPANY' ? 'Your name' : 'Full name'}>
          {(id) => <Input id={id} autoComplete="name" required value={values.name} onChange={(e) => set('name', e.target.value)} />}
        </Field>
        <Field label="Email">
          {(id) => <Input id={id} type="email" autoComplete="email" required value={values.email} onChange={(e) => set('email', e.target.value)} />}
        </Field>
        <Field label="Password" hint={`At least ${MIN_PASSWORD_LENGTH} characters`}>
          {(id) => (
            <Input
              id={id}
              type="password"
              autoComplete="new-password"
              minLength={MIN_PASSWORD_LENGTH}
              required
              value={values.password}
              onChange={(e) => set('password', e.target.value)}
            />
          )}
        </Field>
        <Button type="submit" loading={submitting} className="w-full">
          Create account
        </Button>
      </form>
      <div className="mt-6">
        <OAuthButtons />
      </div>
    </AuthCard>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <RegisterForm />
    </Suspense>
  );
}
