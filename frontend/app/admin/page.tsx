'use client';

import { useQuery } from '@apollo/client';
import { Activity, Briefcase, Building2, GraduationCap, Sparkles, Users } from 'lucide-react';
import { ML_HEALTH, PLATFORM_STATS } from '@/lib/graphql/operations/admin';
import { APPLICATION_STATUSES } from '@/lib/constants';
import { percent } from '@/lib/format';
import type { CountByKey, PlatformStats } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { QueryState } from '@/components/ui/feedback';
import { PageHeader, StatCard, StatGrid } from '@/components/ui/layout';
import { BarList } from '@/components/admin/BarList';

/** Every status in pipeline order, with zero for statuses that have no applications. */
function inPipelineOrder(rows: CountByKey[]): CountByKey[] {
  const counts = new Map(rows.map((row) => [row.key, row.count]));
  return APPLICATION_STATUSES.map((key) => ({ key, count: counts.get(key) ?? 0 }));
}

function MlHealthBadge() {
  const { data, loading, error } = useQuery<{ checkMLServiceHealth: boolean }>(ML_HEALTH, { fetchPolicy: 'network-only' });
  if (loading) return <Badge>Checking ML service…</Badge>;
  const healthy = !error && data?.checkMLServiceHealth;
  return (
    <Badge tone={healthy ? 'green' : 'red'}>
      <Activity className="mr-1 h-3 w-3" />
      ML service {healthy ? 'online' : 'unreachable'}
    </Badge>
  );
}

export default function AdminOverviewPage() {
  const { data, loading, error } = useQuery<{ platformStats: PlatformStats }>(PLATFORM_STATS);
  const stats = data?.platformStats;

  return (
    <>
      <PageHeader title="Platform overview" description="Live numbers across the scheme. Cached for 30 seconds." actions={<MlHealthBadge />} />
      <QueryState loading={loading} error={error} hasData={!!stats}>
        {stats && (
          <div className="space-y-6">
            <StatGrid>
              <StatCard label="Students" value={stats.students} icon={<GraduationCap className="h-4 w-4" />} hint={`${stats.users} user accounts`} />
              <StatCard label="Companies" value={stats.companies} icon={<Building2 className="h-4 w-4" />} />
              <StatCard
                label="Internships"
                value={stats.internships}
                icon={<Briefcase className="h-4 w-4" />}
                hint={`${stats.activeInternships} open`}
              />
              <StatCard
                label="Seats filled"
                value={`${stats.filledSeats} / ${stats.totalSeats}`}
                icon={<Users className="h-4 w-4" />}
                hint={stats.totalSeats ? `${percent(stats.filledSeats / stats.totalSeats)} of capacity` : undefined}
              />
              <StatCard label="Applications" value={stats.applications} />
              <StatCard label="Matches generated" value={stats.matchScores} icon={<Sparkles className="h-4 w-4" />} />
              <StatCard label="Average match score" value={percent(stats.avgMatchScore)} />
              <StatCard
                label="Under-represented matched"
                value={stats.underrepresentedStudentsMatched}
                hint="SC/ST/OBC or rural/aspirational students with at least one match"
              />
            </StatGrid>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card title="Applications by status">
                <BarList rows={inPipelineOrder(stats.applicationsByStatus)} keepOrder emptyLabel="No applications yet" />
              </Card>
              <Card title="Internships by sector">
                <BarList rows={stats.internshipsBySector} rawLabels emptyLabel="No internships yet" />
              </Card>
            </div>
          </div>
        )}
      </QueryState>
    </>
  );
}
