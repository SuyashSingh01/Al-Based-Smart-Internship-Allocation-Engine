import { AllocationPolicy } from './entities/allocation-policy.entity';
import { QuotaOutcome } from './entities/allocation-round.entity';
import { GroupMinimums } from './solver/allocation-solver';
import { GroupAttributes, groupOf } from '../../common/fairness/student-groups';
import { countBy } from '../../common/utils/math';

/**
 * Turn a reservation policy into the solver's group minimums.
 *
 * Each reserved group's target is floor(share × capacity), where capacity is
 * the most placements the round can make: min(seats available, students with
 * at least one eligible internship). Example: 15% of 200 placements → 30.
 */
export function quotaMinimums(
  policy: AllocationPolicy,
  students: ReadonlyArray<{ id: string } & GroupAttributes>,
  capacity: number,
): GroupMinimums {
  const groupOfStudent = new Map<string, string>();
  for (const student of students) {
    const group = groupOf(student, policy.dimension);
    if (group !== undefined) groupOfStudent.set(student.id, group);
  }
  // The epsilon stops float error turning e.g. 0.29 × 100 = 28.999… into 28.
  const minimum = new Map(policy.reservations.map((r) => [r.group, Math.floor(r.share * capacity + 1e-9)]));
  return { groupOf: groupOfStudent, minimum };
}

/** How each reserved group did against its target. */
export function quotaOutcomes(
  policy: AllocationPolicy,
  minimums: GroupMinimums,
  assignments: ReadonlyMap<string, string>,
): QuotaOutcome[] {
  const placedStudents = [...assignments.keys()].filter((id) => minimums.groupOf.has(id));
  const allocated = countBy(placedStudents, (id) => minimums.groupOf.get(id)!);

  return policy.reservations.map(({ group, share }) => {
    const target = minimums.minimum.get(group) ?? 0;
    const placed = allocated.get(group) ?? 0;
    return { group, share, target, allocated: placed, shortfall: Math.max(0, target - placed) };
  });
}
