'use client';

import Link from 'next/link';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { percent } from '@/lib/format';
import type { MatchScore } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { InternshipAvailability, InternshipMeta } from '@/components/internships/InternshipCard';
import { FactorBreakdown } from './FactorBreakdown';

/** Ring colour tracks the score so the strongest matches stand out at a glance. */
function scoreRing(score: number): string {
  if (score >= 0.75) return 'border-emerald-500 text-emerald-700';
  if (score >= 0.5) return 'border-brand-500 text-brand-700';
  return 'border-amber-400 text-amber-700';
}

export function MatchScoreRing({ score }: { score: number }) {
  return (
    <div
      className={`flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-4 bg-white ${scoreRing(score)}`}
      title="Overall match score"
    >
      <span className="text-sm font-bold tabular-nums">{percent(score)}</span>
    </div>
  );
}

export function MatchCard({ match, rank }: { match: MatchScore; rank: number }) {
  const [expanded, setExpanded] = useState(rank === 1);
  const internship = match.internship;

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex gap-4">
        <MatchScoreRing score={match.overallScore} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400">#{rank} match</p>
              {internship ? (
                <Link href={`/internships/${internship.id}`} className="font-semibold text-slate-900 hover:text-brand-700">
                  {internship.title}
                </Link>
              ) : (
                <span className="font-semibold text-slate-900">Internship unavailable</span>
              )}
              {internship && <p className="text-sm text-slate-500">{internship.companyName}</p>}
            </div>
            <div className="flex items-center gap-2">
              {match.applicationId ? <Badge tone="green">Applied</Badge> : internship && <InternshipAvailability internship={internship} />}
            </div>
          </div>
          {internship && (
            <div className="mt-2">
              <InternshipMeta internship={internship} />
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setExpanded(!expanded)}>
              {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              Why this match
            </Button>
            {internship && !match.applicationId && (
              <ButtonLink href={`/internships/${internship.id}#apply`} size="sm">
                View and apply
              </ButtonLink>
            )}
          </div>
          {expanded && (
            <div className="mt-3 rounded-lg bg-slate-50 p-4">
              <FactorBreakdown match={match} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
