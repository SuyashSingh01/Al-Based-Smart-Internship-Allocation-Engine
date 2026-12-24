import { Allocation, AllocationStatus } from './entities/allocation.entity';
import { QuotaOutcome } from './entities/allocation-round.entity';
import { FairnessGroup, FairnessReport } from './dto/fairness-report.output';
import { SOLVER_ALLOCATED } from './round-results';
import { groupOf, PolicyDimension } from '../../common/fairness/student-groups';
import { average, ratio, roundTo } from '../../common/utils/math';

/** A group whose selection rate is below this fraction of the best-off group's is flagged (EEOC four-fifths rule). */
export const FOUR_FIFTHS = 0.8;

/** Groups smaller than this are reported but never flagged: too few students to judge. */
export const MIN_GROUP_SIZE = 5;

/** Rows from before group snapshots existed. */
const UNKNOWN_GROUP = 'UNKNOWN';

export type FairnessRow = Pick<
  Allocation,
  'status' | 'score' | 'preferenceRank' | 'candidateCount' | 'socialCategory' | 'districtType'
>;

/** Build the fairness report for a round from its result rows. Pure: no I/O. */
export function buildFairnessReport(roundId: string, rows: readonly FairnessRow[], quotas?: QuotaOutcome[]): FairnessReport {
  const allocated = rows.filter(isAllocated).length;
  const bySocialCategory = groupStats(rows, PolicyDimension.SOCIAL_CATEGORY, allocated);
  const byDistrictType = groupStats(rows, PolicyDimension.DISTRICT_TYPE, allocated);

  return {
    roundId,
    considered: rows.length,
    allocated,
    bySocialCategory,
    byDistrictType,
    quotas,
    flags: [
      ...impactFlags('Social category', bySocialCategory),
      ...impactFlags('District type', byDistrictType),
      ...quotaFlags(quotas),
    ],
  };
}

// ----------------------------------------------------------------------------

function isAllocated(row: FairnessRow): boolean {
  return SOLVER_ALLOCATED.includes(row.status);
}

function groupStats(rows: readonly FairnessRow[], dimension: PolicyDimension, totalAllocated: number): FairnessGroup[] {
  const byGroup = new Map<string, FairnessRow[]>();
  for (const row of rows) {
    const group = groupOf(row, dimension) ?? UNKNOWN_GROUP;
    const members = byGroup.get(group) ?? [];
    members.push(row);
    byGroup.set(group, members);
  }

  const groups = [...byGroup].map(([group, members]) => describeGroup(group, members, rows.length, totalAllocated));
  const reference = referenceRate(groups);
  return groups
    .map((g) => ({ ...g, impactRatio: roundTo(g.selectionRate !== undefined && reference ? g.selectionRate / reference : undefined, 4) }))
    .sort((a, b) => b.considered - a.considered || a.group.localeCompare(b.group));
}

function describeGroup(group: string, members: FairnessRow[], totalConsidered: number, totalAllocated: number): FairnessGroup {
  const allocated = members.filter(isAllocated);
  return {
    group,
    considered: members.length,
    withCandidates: members.filter((r) => r.candidateCount > 0).length,
    allocated: allocated.length,
    published: members.filter((r) => r.status === AllocationStatus.PUBLISHED).length,
    selectionRate: roundTo(ratio(allocated.length, members.length), 4),
    shareOfConsidered: roundTo(members.length / totalConsidered, 4),
    shareOfAllocated: roundTo(ratio(allocated.length, totalAllocated), 4),
    averageScore: roundTo(average(allocated.map((r) => r.score ?? 0)), 4),
    averagePreferenceRank: roundTo(average(allocated.map((r) => r.preferenceRank ?? 0)), 2),
  };
}

/** The best-off group's selection rate, preferring groups big enough to judge. */
function referenceRate(groups: FairnessGroup[]): number | undefined {
  const known = groups.filter((g) => g.group !== UNKNOWN_GROUP && g.selectionRate !== undefined);
  const judged = known.filter((g) => g.considered >= MIN_GROUP_SIZE);
  const rates = (judged.length ? judged : known).map((g) => g.selectionRate!);
  return rates.length ? Math.max(...rates) : undefined;
}

function impactFlags(label: string, groups: FairnessGroup[]): string[] {
  return groups
    .filter((g) => g.group !== UNKNOWN_GROUP && g.considered >= MIN_GROUP_SIZE)
    .filter((g) => g.impactRatio !== undefined && g.impactRatio < FOUR_FIFTHS)
    .map(
      (g) =>
        `${label} ${g.group}: selection rate ${percent(g.selectionRate)} is ${g.impactRatio!.toFixed(2)}× the best-off group's, ` +
        `below the four-fifths rule (${FOUR_FIFTHS})`,
    );
}

function quotaFlags(quotas: QuotaOutcome[] | undefined): string[] {
  return (quotas ?? [])
    .filter((q) => q.shortfall > 0)
    .map(
      (q) =>
        `Quota for ${q.group} is short by ${q.shortfall} (target ${q.target}, allocated ${q.allocated}): ` +
        `not enough eligible ${q.group} students could be placed`,
    );
}

function percent(rate: number | undefined): string {
  return rate === undefined ? 'n/a' : `${Math.round(rate * 1000) / 10}%`;
}
