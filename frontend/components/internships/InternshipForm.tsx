'use client';

import { QUALIFICATION_LEVELS } from '@/lib/constants';
import { joinList, splitList } from '@/lib/format';
import { useFormState } from '@/lib/hooks/useFormState';
import type { Internship, QualificationLevel } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from '@/components/ui/form';

/** Fields the company edits. List fields are edited as comma-separated text. */
interface InternshipFormValues {
  title: string;
  description: string;
  sector: string;
  location: string;
  durationMonths: string;
  stipend: string;
  capacity: string;
  minCgpa: string;
  preferredQualification: QualificationLevel;
  requiredSkills: string;
  preferredSkills: string;
  preferredFields: string;
  requiredLanguages: string;
  isActive: boolean;
}

/** The payload shared by CreateInternshipInput and UpdateInternshipInput. */
export interface InternshipInput {
  title: string;
  description: string;
  sector: string;
  location: string;
  durationMonths: number;
  stipend: number | null;
  capacity: number;
  minCgpa: number;
  preferredQualification: QualificationLevel;
  requiredSkills: string[];
  preferredSkills: string[];
  preferredFields: string[];
  requiredLanguages: string[];
  isActive: boolean;
}

function toFormValues(internship?: Internship): InternshipFormValues {
  return {
    title: internship?.title ?? '',
    description: internship?.description ?? '',
    sector: internship?.sector ?? '',
    location: internship?.location ?? '',
    durationMonths: String(internship?.durationMonths ?? 3),
    stipend: internship?.stipend ? String(internship.stipend) : '',
    capacity: String(internship?.capacity ?? 1),
    minCgpa: String(internship?.minCgpa ?? 0),
    preferredQualification: internship?.preferredQualification ?? 'UNDERGRADUATE',
    requiredSkills: joinList(internship?.requiredSkills),
    preferredSkills: joinList(internship?.preferredSkills),
    preferredFields: joinList(internship?.preferredFields),
    requiredLanguages: joinList(internship?.requiredLanguages),
    isActive: internship?.isActive ?? true,
  };
}

function toInput(values: InternshipFormValues): InternshipInput {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    sector: values.sector.trim(),
    location: values.location.trim(),
    durationMonths: Number(values.durationMonths),
    stipend: values.stipend ? Number(values.stipend) : null,
    capacity: Number(values.capacity),
    minCgpa: Number(values.minCgpa),
    preferredQualification: values.preferredQualification,
    requiredSkills: splitList(values.requiredSkills),
    preferredSkills: splitList(values.preferredSkills),
    preferredFields: splitList(values.preferredFields),
    requiredLanguages: splitList(values.requiredLanguages),
    isActive: values.isActive,
  };
}

interface InternshipFormProps {
  internship?: Internship;
  submitLabel: string;
  submitting: boolean;
  onSubmit(input: InternshipInput): void;
}

export function InternshipForm({ internship, submitLabel, submitting, onSubmit }: InternshipFormProps) {
  const { values, set } = useFormState(() => toFormValues(internship));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit(toInput(values));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card title="Listing">
        <div className="space-y-4">
          <Field label="Title" required>
            {(id) => <Input id={id} required value={values.title} onChange={(e) => set('title', e.target.value)} />}
          </Field>
          <Field label="Description" required>
            {(id) => (
              <Textarea id={id} required rows={5} value={values.description} onChange={(e) => set('description', e.target.value)} />
            )}
          </Field>
          <FormGrid>
            <Field label="Sector" required hint="Students filter by exact sector, e.g. Technology">
              {(id) => <Input id={id} required value={values.sector} onChange={(e) => set('sector', e.target.value)} />}
            </Field>
            <Field label="Location" required hint="City, e.g. Bengaluru">
              {(id) => <Input id={id} required value={values.location} onChange={(e) => set('location', e.target.value)} />}
            </Field>
            <Field label="Duration (months)" required hint="1 to 12">
              {(id) => (
                <Input id={id} type="number" min={1} max={12} required value={values.durationMonths} onChange={(e) => set('durationMonths', e.target.value)} />
              )}
            </Field>
            <Field label="Monthly stipend (₹)" hint="Leave empty for unpaid">
              {(id) => <Input id={id} type="number" min={0} value={values.stipend} onChange={(e) => set('stipend', e.target.value)} />}
            </Field>
            <Field label="Seats" required hint={internship ? `Can't go below the ${internship.filledPositions} already filled` : undefined}>
              {(id) => (
                <Input
                  id={id}
                  type="number"
                  min={Math.max(1, internship?.filledPositions ?? 1)}
                  required
                  value={values.capacity}
                  onChange={(e) => set('capacity', e.target.value)}
                />
              )}
            </Field>
          </FormGrid>
          {internship && (
            <Checkbox
              label="Accepting applications"
              hint="Closed listings drop out of search, matching and allocation."
              checked={values.isActive}
              onCheckedChange={(checked) => set('isActive', checked)}
            />
          )}
        </div>
      </Card>

      <Card title="Who it's for" description="Used by the AI matching engine to rank and filter students.">
        <div className="space-y-4">
          <FormGrid>
            <Field label="Preferred qualification" required>
              {(id) => (
                <Select
                  id={id}
                  options={QUALIFICATION_LEVELS}
                  value={values.preferredQualification}
                  onValueChange={(v) => v && set('preferredQualification', v)}
                />
              )}
            </Field>
            <Field label="Minimum CGPA" hint="0 to 10. Students below it are not matched.">
              {(id) => (
                <Input id={id} type="number" min={0} max={10} step={0.1} value={values.minCgpa} onChange={(e) => set('minCgpa', e.target.value)} />
              )}
            </Field>
          </FormGrid>
          <Field label="Required skills" required hint="Comma-separated, e.g. Python, SQL">
            {(id) => <Input id={id} required value={values.requiredSkills} onChange={(e) => set('requiredSkills', e.target.value)} />}
          </Field>
          <Field label="Preferred skills" hint="Comma-separated">
            {(id) => <Input id={id} value={values.preferredSkills} onChange={(e) => set('preferredSkills', e.target.value)} />}
          </Field>
          <FormGrid>
            <Field label="Preferred fields of study" hint="Comma-separated, e.g. Computer Science">
              {(id) => <Input id={id} value={values.preferredFields} onChange={(e) => set('preferredFields', e.target.value)} />}
            </Field>
            <Field label="Required languages" hint="Students must speak all of them">
              {(id) => <Input id={id} value={values.requiredLanguages} onChange={(e) => set('requiredLanguages', e.target.value)} />}
            </Field>
          </FormGrid>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
