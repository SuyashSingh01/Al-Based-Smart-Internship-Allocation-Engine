interface JobProgressProps {
  processed: number;
  failed: number;
  total: number;
}

/** Progress of a background run (batch matching or an allocation round). */
export function JobProgress({ processed, failed, total }: JobProgressProps) {
  const pct = total ? Math.round((processed / total) * 100) : 0;
  return (
    <div className="min-w-[10rem] space-y-1">
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs tabular-nums text-slate-500">
        {processed}/{total} students{failed > 0 && <span className="text-red-600"> · {failed} failed</span>}
      </p>
    </div>
  );
}
