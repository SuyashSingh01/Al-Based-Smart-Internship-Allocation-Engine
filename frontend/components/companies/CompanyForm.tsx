'use client';

import { useFormState } from '@/lib/hooks/useFormState';
import type { Company } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, FormGrid, Input, Textarea } from '@/components/ui/form';

export interface CompanyInput {
  name: string;
  sector: string | null;
  description: string | null;
  website: string | null;
  logoUrl: string | null;
  headquartersLocation: string | null;
}

type CompanyFormValues = Record<keyof CompanyInput, string>;

function toFormValues(company?: Company | null): CompanyFormValues {
  return {
    name: company?.name ?? '',
    sector: company?.sector ?? '',
    description: company?.description ?? '',
    website: company?.website ?? '',
    logoUrl: company?.logoUrl ?? '',
    headquartersLocation: company?.headquartersLocation ?? '',
  };
}

/** Optional fields left empty are sent as null. */
function toInput(values: CompanyFormValues): CompanyInput {
  const optional = (value: string) => value.trim() || null;
  return {
    name: values.name.trim(),
    sector: optional(values.sector),
    description: optional(values.description),
    website: optional(values.website),
    logoUrl: optional(values.logoUrl),
    headquartersLocation: optional(values.headquartersLocation),
  };
}

interface CompanyFormProps {
  company?: Company | null;
  submitLabel: string;
  submitting: boolean;
  onSubmit(input: CompanyInput): void;
}

export function CompanyForm({ company, submitLabel, submitting, onSubmit }: CompanyFormProps) {
  const { values, set } = useFormState(() => toFormValues(company));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit(toInput(values));
  };

  return (
    <form onSubmit={handleSubmit}>
      <Card title="Company profile" description="Shown on your listings and in the company directory.">
        <div className="space-y-4">
          <FormGrid>
            <Field label="Company name" required>
              {(id) => <Input id={id} required value={values.name} onChange={(e) => set('name', e.target.value)} />}
            </Field>
            <Field label="Sector">
              {(id) => <Input id={id} value={values.sector} onChange={(e) => set('sector', e.target.value)} />}
            </Field>
            <Field label="Headquarters">
              {(id) => <Input id={id} value={values.headquartersLocation} onChange={(e) => set('headquartersLocation', e.target.value)} />}
            </Field>
            <Field label="Website">
              {(id) => <Input id={id} type="url" placeholder="https://" value={values.website} onChange={(e) => set('website', e.target.value)} />}
            </Field>
          </FormGrid>
          <Field label="Logo URL">
            {(id) => <Input id={id} type="url" placeholder="https://" value={values.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} />}
          </Field>
          <Field label="About">
            {(id) => <Textarea id={id} rows={4} value={values.description} onChange={(e) => set('description', e.target.value)} />}
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={submitting}>
              {submitLabel}
            </Button>
          </div>
        </div>
      </Card>
    </form>
  );
}
