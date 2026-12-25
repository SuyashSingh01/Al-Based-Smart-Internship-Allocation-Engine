'use client';

import { useQuery } from '@apollo/client';
import { useState } from 'react';
import { useAuth } from '@/lib/auth/AuthProvider';
import { CREATE_APPLICATION } from '@/lib/graphql/operations/applications';
import { MY_APPLICATIONS, MY_MATCHES, MY_STUDENT_PROFILE } from '@/lib/graphql/operations/students';
import { formatDate, seatsLeft } from '@/lib/format';
import { useAction } from '@/lib/hooks/useAction';
import type { Application, Internship, Student } from '@/lib/types';
import { StatusBadge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Textarea } from '@/components/ui/form';
import { LoadingBlock } from '@/components/ui/feedback';

/** Why a student can't apply right now, or null if they can. */
function closedReason(internship: Internship): string | null {
  if (!internship.isActive) return 'This internship is no longer taking applications.';
  if (seatsLeft(internship) === 0) return 'All seats for this internship are filled.';
  return null;
}

function StudentApplyForm({ internship }: { internship: Internship }) {
  const [coverLetter, setCoverLetter] = useState('');
  const profile = useQuery<{ myStudentProfile: Student | null }>(MY_STUDENT_PROFILE);
  const applications = useQuery<{ myApplications: Application[] }>(MY_APPLICATIONS);
  const [apply, { loading: applying }] = useAction(CREATE_APPLICATION, {
    success: 'Application sent',
    refetchQueries: [MY_APPLICATIONS, MY_MATCHES],
  });

  if (!profile.data || !applications.data) return <LoadingBlock />;

  if (!profile.data.myStudentProfile) {
    return (
      <div className="space-y-3 text-sm text-slate-600">
        <p>Create your student profile before applying.</p>
        <ButtonLink href="/student/profile">Create profile</ButtonLink>
      </div>
    );
  }

  const existing = applications.data.myApplications.find((a) => a.internshipId === internship.id);
  if (existing) {
    return (
      <div className="space-y-2 text-sm text-slate-600">
        <p className="flex items-center gap-2">
          You applied on {formatDate(existing.appliedAt)} <StatusBadge status={existing.status} />
        </p>
        <ButtonLink href="/student/applications" variant="secondary" size="sm">
          Track my applications
        </ButtonLink>
      </div>
    );
  }

  const reason = closedReason(internship);
  if (reason) return <p className="text-sm text-slate-600">{reason}</p>;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const input = { internshipId: internship.id, coverLetter: coverLetter.trim() || undefined };
    if (await apply({ input })) setCoverLetter('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field label="Cover letter" hint="Optional. Up to 5,000 characters.">
        {(id) => (
          <Textarea
            id={id}
            rows={5}
            maxLength={5000}
            placeholder="Why are you a good fit for this role?"
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
          />
        )}
      </Field>
      <Button type="submit" loading={applying} className="w-full">
        Apply now
      </Button>
    </form>
  );
}

/** The apply box on an internship page; its content depends on who is looking. */
export function ApplyPanel({ internship }: { internship: Internship }) {
  const { user, loading } = useAuth();
  if (loading) return null;

  if (!user) {
    return (
      <Card title="Apply">
        <div className="space-y-3 text-sm text-slate-600">
          <p>Log in with a student account to apply and see how well you match.</p>
          <div className="flex gap-2">
            <ButtonLink href={`/login?next=/internships/${internship.id}`}>Log in</ButtonLink>
            <ButtonLink href="/register" variant="secondary">
              Sign up
            </ButtonLink>
          </div>
        </div>
      </Card>
    );
  }

  if (user.role !== 'STUDENT') return null;

  return (
    <Card title="Apply">
      <StudentApplyForm internship={internship} />
    </Card>
  );
}
