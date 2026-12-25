'use client';

import { useQuery } from '@apollo/client';
import { Sparkles } from 'lucide-react';
import { MY_MATCHES, RUN_SINGLE_MATCH } from '@/lib/graphql/operations/students';
import { formatDateTime } from '@/lib/format';
import { useAction } from '@/lib/hooks/useAction';
import type { MatchScore } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { PageHeader } from '@/components/ui/layout';
import { RequireStudentProfile } from '@/components/layout/ProfileGates';
import { MatchCard } from '@/components/matching/MatchCard';

const MAX_MATCHES = 20;

function Recommendations() {
  const { data, loading, error } = useQuery<{ myMatches: MatchScore[] }>(MY_MATCHES, { variables: { take: MAX_MATCHES } });
  const [runMatch, { loading: matching }] = useAction<{ runSingleMatch: { totalMatches: number } }>(RUN_SINGLE_MATCH, {
    success: (d) => `Found ${d.runSingleMatch.totalMatches} matching internships`,
    refetchQueries: [MY_MATCHES],
  });

  const matches = data?.myMatches ?? [];
  const lastRun = matches[0]?.createdAt;
  const findMatches = () => runMatch({ input: { maxMatches: MAX_MATCHES } });

  return (
    <>
      <PageHeader
        title="Your recommendations"
        description={
          lastRun
            ? `Ranked by the AI against every open internship. Last updated ${formatDateTime(lastRun)}.`
            : 'Ranked by the AI against every open internship with free seats.'
        }
        actions={
          <Button onClick={findMatches} loading={matching}>
            <Sparkles className="h-4 w-4" />
            {matches.length ? 'Refresh matches' : 'Find my matches'}
          </Button>
        }
      />
      <QueryState loading={loading} error={error} hasData={!!data}>
        {matches.length ? (
          <div className="space-y-4">
            {matches.map((match, index) => (
              <MatchCard key={match.id} match={match} rank={index + 1} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Sparkles className="h-8 w-8" />}
            title="No recommendations yet"
            description="Run the matcher to rank open internships by how well they fit your skills, education, location and interests."
            action={
              <Button onClick={findMatches} loading={matching}>
                Find my matches
              </Button>
            }
          />
        )}
      </QueryState>
    </>
  );
}

export default function StudentHomePage() {
  return <RequireStudentProfile>{() => <Recommendations />}</RequireStudentProfile>;
}
