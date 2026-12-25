import type { Internship } from './types';

/** `POSTGRADUATE` → `Postgraduate`, `SOCIAL_CATEGORY` → `Social category`. */
export function labelize(value: string | null | undefined): string {
  if (!value) return '—';
  const words = value.toLowerCase().split('_').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A 0–1 score or rate as a whole percentage. */
export function percent(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

export function decimal(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined) return '—';
  return value.toFixed(digits);
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' });
const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatDate(iso: string | null | undefined): string {
  return iso ? dateFormatter.format(new Date(iso)) : '—';
}

export function formatDateTime(iso: string | null | undefined): string {
  return iso ? dateTimeFormatter.format(new Date(iso)) : '—';
}

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatStipend(stipend: number | null | undefined): string {
  return stipend ? `${rupees.format(stipend)}/month` : 'Unpaid';
}

export function seatsLeft(internship: Pick<Internship, 'capacity' | 'filledPositions'>): number {
  return Math.max(0, internship.capacity - internship.filledPositions);
}

/** Comma-separated text ↔ string list, for list fields edited as one input. */
export function splitList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function joinList(items: string[] | null | undefined): string {
  return (items ?? []).join(', ');
}
