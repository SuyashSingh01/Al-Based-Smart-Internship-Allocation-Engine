import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { labelize, percent } from '@/lib/format';
import type { FairnessGroup, FairnessReport } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { Table, TBody, Td, Th } from '@/components/ui/table';
import { QuotaTable } from './QuotaTable';

/** Below this impact ratio a group fails the four-fifths rule. */
const FOUR_FIFTHS = 0.8;

function ImpactRatio({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return <span className="text-slate-400">—</span>;
  const failing = value < FOUR_FIFTHS;
  return (
    <span className={failing ? 'font-semibold text-red-600' : 'text-slate-700'}>
      {value.toFixed(2)}
      {failing && ' ⚠'}
    </span>
  );
}

function GroupTable({ title, groups }: { title: string; groups: FairnessGroup[] }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">{title}</h3>
      <Table>
        <thead>
          <tr>
            <Th>Group</Th>
            <Th>Considered</Th>
            <Th>Eligible</Th>
            <Th>Placed</Th>
            <Th>Selection rate</Th>
            <Th>Impact ratio</Th>
            <Th>Avg score</Th>
            <Th>Share of placed</Th>
          </tr>
        </thead>
        <TBody>
          {groups.map((group) => (
            <tr key={group.group}>
              <Td className="font-medium text-slate-900">{labelize(group.group)}</Td>
              <Td className="tabular-nums">{group.considered}</Td>
              <Td className="tabular-nums">{group.withCandidates}</Td>
              <Td className="tabular-nums">{group.allocated}</Td>
              <Td className="tabular-nums">{percent(group.selectionRate)}</Td>
              <Td className="tabular-nums">
                <ImpactRatio value={group.impactRatio} />
              </Td>
              <Td className="tabular-nums">{percent(group.averageScore)}</Td>
              <Td className="tabular-nums">
                {percent(group.shareOfAllocated)} <span className="text-xs text-slate-400">vs {percent(group.shareOfConsidered)} of pool</span>
              </Td>
            </tr>
          ))}
        </TBody>
      </Table>
    </div>
  );
}

export function FairnessReportView({ report }: { report: FairnessReport }) {
  return (
    <Card
      title="Fairness report"
      description="Selection rate per group, and its ratio to the best-off group. Ratios under 0.8 fail the four-fifths rule."
    >
      <div className="space-y-6">
        {report.flags.length ? (
          <ul className="space-y-2">
            {report.flags.map((flag) => (
              <li key={flag} className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {flag}
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex items-center gap-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            No group fails the four-fifths rule and every quota is met.
          </p>
        )}
        <GroupTable title="By social category" groups={report.bySocialCategory} />
        <GroupTable title="By district type" groups={report.byDistrictType} />
        {!!report.quotas?.length && (
          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">Quotas</h3>
            <QuotaTable quotas={report.quotas} />
          </div>
        )}
      </div>
    </Card>
  );
}
