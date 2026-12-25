'use client';

import { Checkbox, Input } from '@/components/ui/form';
import { SearchInput } from '@/components/ui/search-input';

export interface InternshipFilterValues {
  search: string;
  sector: string;
  location: string;
  onlyWithCapacity: boolean;
}

export const EMPTY_INTERNSHIP_FILTERS: InternshipFilterValues = {
  search: '',
  sector: '',
  location: '',
  onlyWithCapacity: false,
};

interface InternshipFiltersProps {
  values: InternshipFilterValues;
  onChange<K extends keyof InternshipFilterValues>(key: K, value: InternshipFilterValues[K]): void;
}

export function InternshipFilters({ values, onChange }: InternshipFiltersProps) {
  return (
    <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[2fr_1fr_1fr_auto] md:items-center">
      <SearchInput
        label="Search internships"
        placeholder="Search by title, company or description"
        value={values.search}
        onValueChange={(value) => onChange('search', value)}
      />
      <Input
        aria-label="Sector"
        placeholder="Sector (exact), e.g. Technology"
        value={values.sector}
        onChange={(e) => onChange('sector', e.target.value)}
      />
      <Input
        aria-label="Location"
        placeholder="Location (exact), e.g. Bengaluru"
        value={values.location}
        onChange={(e) => onChange('location', e.target.value)}
      />
      <Checkbox
        label="Only with free seats"
        checked={values.onlyWithCapacity}
        onCheckedChange={(checked) => onChange('onlyWithCapacity', checked)}
      />
    </div>
  );
}

/** Filter values as query variables; empty strings are left out. */
export function filterVariables(values: InternshipFilterValues) {
  return {
    search: values.search.trim() || undefined,
    sector: values.sector.trim() || undefined,
    location: values.location.trim() || undefined,
    onlyWithCapacity: values.onlyWithCapacity,
  };
}
