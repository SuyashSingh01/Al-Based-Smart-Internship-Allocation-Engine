'use client';

import { useState } from 'react';
import { POLICY_GROUPS } from '@/lib/constants';
import { CREATE_ALLOCATION_POLICY, ALLOCATION_POLICIES } from '@/lib/graphql/operations/allocation';
import { labelize } from '@/lib/format';
import { useAction } from '@/lib/hooks/useAction';
import type { PolicyDimension } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { ErrorAlert } from '@/components/ui/feedback';
import { Field, FormGrid, Input, Select } from '@/components/ui/form';

const DIMENSIONS = Object.keys(POLICY_GROUPS) as PolicyDimension[];

/** Percent text per group, e.g. { SC: '15' }. Empty means no reservation. */
type ShareInputs = Record<string, string>;

function reservationsFrom(shares: ShareInputs) {
  return Object.entries(shares)
    .filter(([, pct]) => pct.trim() !== '' && Number(pct) > 0)
    .map(([group, pct]) => ({ group, share: Number(pct) / 100 }));
}

/** Create a reservation (quota) policy. Policies are immutable once created. */
export function PolicyForm({ onCreated }: { onCreated?(): void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [dimension, setDimension] = useState<PolicyDimension>('SOCIAL_CATEGORY');
  const [shares, setShares] = useState<ShareInputs>({});
  const [create, { loading }] = useAction(CREATE_ALLOCATION_POLICY, {
    success: 'Policy created',
    refetchQueries: [ALLOCATION_POLICIES],
  });

  const reservations = reservationsFrom(shares);
  const total = reservations.reduce((sum, r) => sum + r.share, 0);
  const validationError =
    total > 1 ? 'Shares add up to more than 100%.' : reservations.length === 0 ? 'Reserve a share for at least one group.' : null;

  const changeDimension = (next: PolicyDimension) => {
    setDimension(next);
    setShares({});
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validationError) return;
    const input = { name: name.trim(), description: description.trim() || undefined, dimension, reservations };
    if (await create({ input })) {
      setName('');
      setDescription('');
      setShares({});
      onCreated?.();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Name" required>
          {(id) => <Input id={id} required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 2027 cohort quotas" />}
        </Field>
        <Field label="Reserve by" required>
          {(id) => <Select id={id} options={DIMENSIONS} value={dimension} onValueChange={(v) => v && changeDimension(v)} />}
        </Field>
      </FormGrid>
      <Field label="Description">
        {(id) => <Input id={id} value={description} onChange={(e) => setDescription(e.target.value)} />}
      </Field>
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Minimum share of placements (%)</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {POLICY_GROUPS[dimension].map((group) => (
            <Field key={group} label={labelize(group)}>
              {(id) => (
                <Input
                  id={id}
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  placeholder="0"
                  value={shares[group] ?? ''}
                  onChange={(e) => setShares({ ...shares, [group]: e.target.value })}
                />
              )}
            </Field>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Reserved total: {(total * 100).toFixed(1)}%. A quota changes who is placed, never how many.
        </p>
      </div>
      {validationError && reservations.length > 0 && <ErrorAlert error={validationError} />}
      <div className="flex justify-end">
        <Button type="submit" loading={loading} disabled={!!validationError}>
          Create policy
        </Button>
      </div>
    </form>
  );
}
