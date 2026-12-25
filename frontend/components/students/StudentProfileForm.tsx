'use client';

import { DISTRICT_TYPES, QUALIFICATION_LEVELS, SOCIAL_CATEGORIES } from '@/lib/constants';
import { joinList, splitList } from '@/lib/format';
import { useFormState } from '@/lib/hooks/useFormState';
import type { DistrictType, QualificationLevel, SocialCategory, Student } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, FormGrid, Input, Select } from '@/components/ui/form';

interface StudentFormValues {
  name: string;
  email: string;
  phone: string;
  qualification: QualificationLevel;
  fieldOfStudy: string;
  cgpa: string;
  skills: string;
  certifications: string;
  languages: string;
  locationPreference: string;
  sectorInterests: string;
  pastInternships: string;
  resumeUrl: string;
  socialCategory: SocialCategory;
  districtType: DistrictType;
}

/** The payload shared by CreateStudentInput and UpdateStudentInput. */
export interface StudentInput {
  name: string;
  email: string;
  phone: string | null;
  qualification: QualificationLevel;
  fieldOfStudy: string;
  cgpa: number;
  skills: string[];
  certifications: string[];
  languages: string[];
  locationPreference: string[];
  sectorInterests: string[];
  pastInternships: number;
  resumeUrl: string | null;
  socialCategory: SocialCategory;
  districtType: DistrictType;
}

function toFormValues(student: Student | null | undefined, defaults: { name: string; email: string }): StudentFormValues {
  return {
    name: student?.name ?? defaults.name,
    email: student?.email ?? defaults.email,
    phone: student?.phone ?? '',
    qualification: student?.qualification ?? 'UNDERGRADUATE',
    fieldOfStudy: student?.fieldOfStudy ?? '',
    cgpa: student ? String(student.cgpa) : '',
    skills: joinList(student?.skills),
    certifications: joinList(student?.certifications),
    languages: joinList(student?.languages),
    locationPreference: joinList(student?.locationPreference),
    sectorInterests: joinList(student?.sectorInterests),
    pastInternships: String(student?.pastInternships ?? 0),
    resumeUrl: student?.resumeUrl ?? '',
    socialCategory: student?.socialCategory ?? 'GENERAL',
    districtType: student?.districtType ?? 'URBAN',
  };
}

function toInput(values: StudentFormValues): StudentInput {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    phone: values.phone.trim() || null,
    qualification: values.qualification,
    fieldOfStudy: values.fieldOfStudy.trim(),
    cgpa: Number(values.cgpa),
    skills: splitList(values.skills),
    certifications: splitList(values.certifications),
    languages: splitList(values.languages),
    locationPreference: splitList(values.locationPreference),
    sectorInterests: splitList(values.sectorInterests),
    pastInternships: Number(values.pastInternships),
    resumeUrl: values.resumeUrl.trim() || null,
    socialCategory: values.socialCategory,
    districtType: values.districtType,
  };
}

interface StudentProfileFormProps {
  student?: Student | null;
  /** Prefill for a new profile, usually the signed-in user's name and email. */
  defaults: { name: string; email: string };
  submitLabel: string;
  submitting: boolean;
  onSubmit(input: StudentInput): void;
}

export function StudentProfileForm({ student, defaults, submitLabel, submitting, onSubmit }: StudentProfileFormProps) {
  const { values, set } = useFormState(() => toFormValues(student, defaults));

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    onSubmit(toInput(values));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card title="About you">
        <FormGrid>
          <Field label="Full name" required>
            {(id) => <Input id={id} required value={values.name} onChange={(e) => set('name', e.target.value)} />}
          </Field>
          <Field label="Email" required>
            {(id) => <Input id={id} type="email" required value={values.email} onChange={(e) => set('email', e.target.value)} />}
          </Field>
          <Field label="Phone">
            {(id) => <Input id={id} type="tel" value={values.phone} onChange={(e) => set('phone', e.target.value)} />}
          </Field>
          <Field label="Résumé URL">
            {(id) => <Input id={id} type="url" placeholder="https://" value={values.resumeUrl} onChange={(e) => set('resumeUrl', e.target.value)} />}
          </Field>
        </FormGrid>
      </Card>

      <Card title="Education and skills">
        <div className="space-y-4">
          <FormGrid>
            <Field label="Qualification" required>
              {(id) => (
                <Select id={id} options={QUALIFICATION_LEVELS} value={values.qualification} onValueChange={(v) => v && set('qualification', v)} />
              )}
            </Field>
            <Field label="Field of study" required>
              {(id) => <Input id={id} required value={values.fieldOfStudy} onChange={(e) => set('fieldOfStudy', e.target.value)} />}
            </Field>
            <Field label="CGPA" required hint="0 to 10">
              {(id) => (
                <Input id={id} type="number" min={0} max={10} step={0.01} required value={values.cgpa} onChange={(e) => set('cgpa', e.target.value)} />
              )}
            </Field>
            <Field label="Past internships">
              {(id) => (
                <Input id={id} type="number" min={0} value={values.pastInternships} onChange={(e) => set('pastInternships', e.target.value)} />
              )}
            </Field>
          </FormGrid>
          <Field label="Skills" required hint="Comma-separated, e.g. Python, React, Data analysis">
            {(id) => <Input id={id} required value={values.skills} onChange={(e) => set('skills', e.target.value)} />}
          </Field>
          <FormGrid>
            <Field label="Certifications" hint="Comma-separated">
              {(id) => <Input id={id} value={values.certifications} onChange={(e) => set('certifications', e.target.value)} />}
            </Field>
            <Field label="Languages" hint="Comma-separated, e.g. English, Hindi">
              {(id) => <Input id={id} value={values.languages} onChange={(e) => set('languages', e.target.value)} />}
            </Field>
          </FormGrid>
        </div>
      </Card>

      <Card title="Preferences">
        <FormGrid>
          <Field label="Preferred locations" required hint="Comma-separated cities">
            {(id) => <Input id={id} required value={values.locationPreference} onChange={(e) => set('locationPreference', e.target.value)} />}
          </Field>
          <Field label="Sector interests" required hint="Comma-separated, e.g. Technology, Finance">
            {(id) => <Input id={id} required value={values.sectorInterests} onChange={(e) => set('sectorInterests', e.target.value)} />}
          </Field>
        </FormGrid>
      </Card>

      <Card
        title="Background"
        description="Used only for the scheme's affirmative-action rules: a small boost in matching and reserved seats in allocation."
      >
        <FormGrid>
          <Field label="Social category">
            {(id) => (
              <Select id={id} options={SOCIAL_CATEGORIES} value={values.socialCategory} onValueChange={(v) => v && set('socialCategory', v)} />
            )}
          </Field>
          <Field label="District type">
            {(id) => <Select id={id} options={DISTRICT_TYPES} value={values.districtType} onValueChange={(v) => v && set('districtType', v)} />}
          </Field>
        </FormGrid>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
