'use client';

import { useRouter } from 'next/navigation';
import { START_ALLOCATION_ROUND, ALLOCATION_ROUNDS } from '@/lib/graphql/operations/allocation';
import { useAction } from '@/lib/hooks/useAction';
import { useFormState } from '@/lib/hooks/useFormState';
import type { AllocationPolicy, AllocationRound } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, FormGrid, Input, SelectBase } from '@/components/ui/form';

const NO_POLICY = '';

/**
 * Start an allocation round over everyone waiting and every open internship.
 * The backend allows one pending or running round at a time.
 */
export function RoundForm({ policies }: { policies: AllocationPolicy[] }) {
  const router = useRouter();
  const { values, set } = useFormState({
    name: '',
    policyId: NO_POLICY,
    minScoreThreshold: '0.3',
    preferencesPerStudent: '20',
    diversityBoost: true,
  });
  const [start, { loading }] = useAction<{ startAllocationRound: AllocationRound }>(START_ALLOCATION_ROUND, {
    success: 'Round started',
    refetchQueries: [ALLOCATION_ROUNDS],
  });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const input = {
      name: values.name.trim(),
      policyId: values.policyId || undefined,
      minScoreThreshold: Number(values.minScoreThreshold),
      preferencesPerStudent: Number(values.preferencesPerStudent),
      diversityBoost: values.diversityBoost,
    };
    const result = await start({ input });
    if (result) router.push(`/admin/allocation/${result.startAllocationRound.id}`);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormGrid>
        <Field label="Round name" required>
          {(id) => <Input id={id} required value={values.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Round 1 — January" />}
        </Field>
        <Field label="Reservation policy" hint="Optional. Without one, the solver ignores quotas.">
          {(id) => (
            <SelectBase id={id} value={values.policyId} onChange={(e) => set('policyId', e.target.value)}>
              <option value={NO_POLICY}>No policy</option>
              {policies.map((policy) => (
                <option key={policy.id} value={policy.id}>
                  {policy.name}
                </option>
              ))}
            </SelectBase>
          )}
        </Field>
        <Field label="Minimum score" hint="0 to 1. Pairs below it are never allocated.">
          {(id) => (
            <Input id={id} type="number" min={0} max={1} step={0.05} value={values.minScoreThreshold} onChange={(e) => set('minScoreThreshold', e.target.value)} />
          )}
        </Field>
        <Field label="Preferences per student" hint="How many top-ranked internships the solver may use.">
          {(id) => (
            <Input id={id} type="number" min={1} max={50} value={values.preferencesPerStudent} onChange={(e) => set('preferencesPerStudent', e.target.value)} />
          )}
        </Field>
      </FormGrid>
      <Checkbox
        label="Diversity boost"
        hint="Small ranking boost for under-represented groups."
        checked={values.diversityBoost}
        onCheckedChange={(checked) => set('diversityBoost', checked)}
      />
      <div className="flex justify-end">
        <Button type="submit" loading={loading}>
          Start round
        </Button>
      </div>
    </form>
  );
}
