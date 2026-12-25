import { labelize, percent } from '@/lib/format';
import type { QuotaOutcome } from '@/lib/types';
import { Badge } from '@/components/ui/badge';
import { Table, TBody, Td, Th } from '@/components/ui/table';

/** How each reserved group did against its target. */
export function QuotaTable({ quotas }: { quotas: QuotaOutcome[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Group</Th>
          <Th>Reserved share</Th>
          <Th>Target</Th>
          <Th>Placed</Th>
          <Th>Outcome</Th>
        </tr>
      </thead>
      <TBody>
        {quotas.map((quota) => (
          <tr key={quota.group}>
            <Td className="font-medium text-slate-900">{labelize(quota.group)}</Td>
            <Td>{percent(quota.share, 1)}</Td>
            <Td className="tabular-nums">{quota.target}</Td>
            <Td className="tabular-nums">{quota.allocated}</Td>
            <Td>
              {quota.shortfall > 0 ? <Badge tone="red">{quota.shortfall} short</Badge> : <Badge tone="green">Met</Badge>}
            </Td>
          </tr>
        ))}
      </TBody>
    </Table>
  );
}
