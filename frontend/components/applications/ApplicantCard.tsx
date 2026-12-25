'use client';

import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { COMPANY_TRANSITIONS } from '@/lib/constants';
import { formatDate, labelize, percent } from '@/lib/format';
import type { Application, ApplicationStatus } from '@/lib/types';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StudentSummary } from '@/components/students/StudentSummary';

const ACTION_LABELS: Partial<Record<ApplicationStatus, string>> = {
  MATCHED: 'Shortlist',
  ACCEPTED: 'Accept',
  REJECTED: 'Reject',
};

interface ApplicantCardProps {
  application: Application;
  /** Status currently being saved for this card, if any. */
  pendingStatus: ApplicationStatus | null;
  onDecide(status: ApplicationStatus): void;
}

export function ApplicantCard({ application, pendingStatus, onDecide }: ApplicantCardProps) {
  const [expanded, setExpanded] = useState(false);
  const { student, matchScore } = application;
  const actions = COMPANY_TRANSITIONS[application.status];

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{student?.name ?? 'Unknown student'}</p>
          <p className="text-sm text-slate-500">
            {student ? `${labelize(student.qualification)} · ${student.fieldOfStudy} · CGPA ${student.cgpa.toFixed(2)}` : '—'}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <StatusBadge status={application.status} />
            <span>Applied {formatDate(application.appliedAt)}</span>
            {application.allocationRoundId && (
              <Badge tone="blue">
                <Sparkles className="mr-1 h-3 w-3" />
                Allocated by round
              </Badge>
            )}
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-slate-500">Match</p>
          <p className="text-xl font-semibold tabular-nums text-slate-900">{matchScore ? percent(matchScore.overallScore) : '—'}</p>
        </div>
      </div>

      {application.coverLetter && (
        <blockquote className="mt-3 whitespace-pre-line border-l-2 border-slate-200 pl-3 text-sm text-slate-600">
          {application.coverLetter}
        </blockquote>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {student && (
          <Button variant="ghost" size="sm" onClick={() => setExpanded(!expanded)}>
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            Profile
          </Button>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {actions.map((status) => (
            <Button
              key={status}
              size="sm"
              variant={status === 'ACCEPTED' ? 'primary' : 'secondary'}
              loading={pendingStatus === status}
              disabled={pendingStatus !== null}
              onClick={() => onDecide(status)}
            >
              {ACTION_LABELS[status]}
            </Button>
          ))}
        </div>
      </div>

      {expanded && student && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <StudentSummary student={student} />
        </div>
      )}
    </article>
  );
}
