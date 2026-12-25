import { labelize } from '@/lib/format';
import type { CountByKey } from '@/lib/types';

/** Past this many rows the smallest categories fold into "Other". */
const MAX_ROWS = 8;

function foldTail(rows: CountByKey[]): CountByKey[] {
  if (rows.length <= MAX_ROWS) return rows;
  const head = rows.slice(0, MAX_ROWS - 1);
  const other = rows.slice(MAX_ROWS - 1).reduce((sum, row) => sum + row.count, 0);
  return [...head, { key: 'Other', count: other }];
}

interface BarListProps {
  rows: CountByKey[];
  /** Keep the given order (e.g. a pipeline) instead of sorting by size. */
  keepOrder?: boolean;
  /** Show keys as-is instead of turning ENUM_VALUES into labels. */
  rawLabels?: boolean;
  emptyLabel?: string;
}

/**
 * A single-series horizontal bar chart. One hue (identity is the row label,
 * never colour); values stay in text ink; the whole row is the hover target.
 */
export function BarList({ rows, keepOrder, rawLabels, emptyLabel = 'No data yet' }: BarListProps) {
  const ordered = foldTail(keepOrder ? rows : [...rows].sort((a, b) => b.count - a.count));
  const total = ordered.reduce((sum, row) => sum + row.count, 0);
  const max = Math.max(1, ...ordered.map((row) => row.count));

  if (!total) return <p className="py-6 text-center text-sm text-slate-500">{emptyLabel}</p>;

  return (
    <ul className="space-y-0.5" role="list">
      {ordered.map((row) => {
        const label = rawLabels || row.key === 'Other' ? row.key : labelize(row.key);
        const share = Math.round((row.count / total) * 100);
        return (
          <li
            key={row.key}
            className="group relative grid grid-cols-[minmax(6rem,9rem)_1fr_3rem] items-center gap-3 rounded-md px-2 py-1.5 hover:bg-slate-50"
          >
            <span className="truncate text-sm text-slate-700" title={label}>
              {label}
            </span>
            <span className="h-2.5 w-full" aria-hidden>
              <span
                className="block h-full rounded-r bg-brand-500 group-hover:bg-brand-600"
                style={{ width: `${Math.max(row.count ? 1 : 0, (row.count / max) * 100)}%` }}
              />
            </span>
            <span className="text-right text-sm tabular-nums text-slate-900">{row.count}</span>
            <span
              role="tooltip"
              className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-xs text-white shadow group-hover:block"
            >
              {label}: {row.count} ({share}%)
            </span>
          </li>
        );
      })}
    </ul>
  );
}
