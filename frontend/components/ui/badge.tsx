import { cn } from '@/lib/cn';
import { labelize } from '@/lib/format';

export type Tone = 'gray' | 'blue' | 'indigo' | 'green' | 'yellow' | 'red';

const TONES: Record<Tone, string> = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  indigo: 'bg-brand-50 text-brand-700 ring-brand-100',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  yellow: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
};

export function Badge({ tone = 'gray', className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * One tone per status across every status enum in the API (applications,
 * jobs, rounds, allocations). Shared values mean the same thing everywhere.
 */
const STATUS_TONES: Record<string, Tone> = {
  PENDING: 'yellow',
  PROCESSING: 'blue',
  RUNNING: 'blue',
  MATCHED: 'indigo',
  ALLOCATED: 'indigo',
  ACCEPTED: 'green',
  COMPLETED: 'green',
  PUBLISHED: 'green',
  REJECTED: 'red',
  FAILED: 'red',
  UNALLOCATED: 'gray',
  SKIPPED: 'gray',
  WITHDRAWN: 'gray',
  CANCELLED: 'gray',
};

/** Shown to students and companies: MATCHED means shortlisted or allocated. */
const STATUS_LABELS: Record<string, string> = {
  MATCHED: 'Shortlisted',
};

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONES[status] ?? 'gray'}>{STATUS_LABELS[status] ?? labelize(status)}</Badge>;
}
