'use client';

import { useQuery } from '@apollo/client';
import { Sparkles } from 'lucide-react';
import { MATCHING_JOBS, START_BATCH_MATCH } from '@/lib/graphql/operations/admin';
import { formatDateTime } from '@/lib/format';
import { useAction } from '@/lib/hooks/useAction';
import { useFormState } from '@/lib/hooks/useFormState';
import { usePollWhile } from '@/lib/hooks/usePollWhile';
import type { JobStatus, MatchingJob } from '@/lib/types';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState, QueryState } from '@/components/ui/feedback';
import { Checkbox, Field, FormGrid, Input } from '@/components/ui/form';
import { PageHeader } from '@/components/ui/layout';
import { Table, TBody, Td, Th } from '@/components/ui/table';
import { JobProgress } from '@/components/matching/JobProgress';

const ACTIVE_STATUSES: JobStatus[] = ['PENDING', 'PROCESSING'];

function BatchMatchForm() {
  const { values, set } = useFormState({ maxMatchesPerStudent: '10', minScoreThreshold: '0.3', diversityBoost: true });
  const [start, { loading }] = useAction(START_BATCH_MATCH, {
    success: 'Batch match queued',
    refetchQueries: [MATCHING_JOBS],
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void start({
      input: {
        maxMatchesPerStudent: Number(values.maxMatchesPerStudent),
        minScoreThreshold: Number(values.minScoreThreshold),
        diversityBoost: values.diversityBoost,
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Matches per student" hint="1 to 50">
          {(id) => (
            <Input id={id} type="number" min={1} max={50} value={values.maxMatchesPerStudent} onChange={(e) => set('maxMatchesPerStudent', e.target.value)} />
          )}
        </Field>
        <Field label="Minimum score" hint="0 to 1">
          {(id) => (
            <Input id={id} type="number" min={0} max={1} step={0.05} value={values.minScoreThreshold} onChange={(e) => set('minScoreThreshold', e.target.value)} />
          )}
        </Field>
      </FormGrid>
      <Checkbox
        label="Diversity boost"
        hint="Small ranking boost for under-represented groups."
        checked={values.diversityBoost}
        onCheckedChange={(checked) => set('diversityBoost', checked)}
      />
      <Button type="submit" loading={loading}>
        <Sparkles className="h-4 w-4" />
        Match all students
      </Button>
    </form>
  );
}

function JobOutcome({ job }: { job: MatchingJob }) {
  if (job.status === 'FAILED') return <span className="text-xs text-red-600">{job.error ?? 'Failed'}</span>;
  if (job.status !== 'COMPLETED' || !job.result) return <span className="text-slate-400">—</span>;
  return <span className="text-sm">{job.result.totalMatchesGenerated ?? 0} matches</span>;
}

export default function BatchMatchingPage() {
  const jobsQuery = useQuery<{ matchingJobs: MatchingJob[] }>(MATCHING_JOBS, { variables: { take: 20 } });
  const jobs = jobsQuery.data?.matchingJobs ?? [];
  usePollWhile(jobsQuery, jobs.some((job) => ACTIVE_STATUSES.includes(job.status)));

  return (
    <>
      <PageHeader
        title="Batch matching"
        description="Rank every student (up to 1,000) against open internships in the background, and save their recommendations."
      />
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <Card title="New batch" description="Students see the results as their recommendations.">
          <BatchMatchForm />
        </Card>
        <div>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Recent jobs</h2>
          <QueryState loading={jobsQuery.loading} error={jobsQuery.error} hasData={!!jobsQuery.data}>
            {jobs.length ? (
              <Table>
                <thead>
                  <tr>
                    <Th>Started</Th>
                    <Th>Status</Th>
                    <Th>Progress</Th>
                    <Th>Result</Th>
                  </tr>
                </thead>
                <TBody>
                  {jobs.map((job) => (
                    <tr key={job.id}>
                      <Td>{formatDateTime(job.createdAt)}</Td>
                      <Td>
                        <StatusBadge status={job.status} />
                      </Td>
                      <Td>
                        <JobProgress processed={job.processedStudents} failed={job.failedStudents} total={job.totalStudents} />
                      </Td>
                      <Td>
                        <JobOutcome job={job} />
                      </Td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState title="No batch jobs yet" />
            )}
          </QueryState>
        </div>
      </div>
    </>
  );
}
