import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AllocationPolicy, Reservation } from './entities/allocation-policy.entity';
import { CreateAllocationPolicyInput } from './dto/allocation-policy.input';
import { DIMENSION_GROUPS, PolicyDimension } from '../../common/fairness/student-groups';
import { AuthenticatedPrincipal } from '../../common/auth/principal';

/** Reservation policies: create and read. There is no update; a change is a new policy. */
@Injectable()
export class AllocationPolicyService {
  constructor(@InjectRepository(AllocationPolicy) private readonly policies: Repository<AllocationPolicy>) {}

  async create(principal: AuthenticatedPrincipal, input: CreateAllocationPolicyInput): Promise<AllocationPolicy> {
    const problems = reservationProblems(input.dimension, input.reservations);
    if (problems.length) throw new BadRequestException(problems.join('; '));

    return this.policies.save(
      this.policies.create({
        name: input.name.trim(),
        description: input.description?.trim() || undefined,
        dimension: input.dimension,
        reservations: input.reservations.map(({ group, share }) => ({ group, share })),
        createdBy: principal.id,
      }),
    );
  }

  list(take = 50): Promise<AllocationPolicy[]> {
    return this.policies.find({ order: { createdAt: 'DESC' }, take: Math.min(take, 200) });
  }

  async findOne(id: string): Promise<AllocationPolicy> {
    const policy = await this.policies.findOne({ where: { id } });
    if (!policy) throw new NotFoundException(`Allocation policy ${id} not found`);
    return policy;
  }
}

/** Everything wrong with a set of reservations for a dimension (empty when valid). */
export function reservationProblems(dimension: PolicyDimension, reservations: readonly Reservation[]): string[] {
  const { open, reservable } = DIMENSION_GROUPS[dimension];
  const problems: string[] = [];

  const seen = new Set<string>();
  for (const { group } of reservations) {
    if (seen.has(group)) problems.push(`${group} is listed more than once`);
    seen.add(group);
    if (group === open) problems.push(`${group} is the open group and cannot be reserved`);
    else if (!reservable.includes(group)) {
      problems.push(`${group} is not a group of ${dimension}; use one of ${reservable.join(', ')}`);
    }
  }

  const total = reservations.reduce((sum, r) => sum + r.share, 0);
  if (total > 1 + 1e-9) problems.push(`Reserved shares add up to ${Math.round(total * 1000) / 10}%, more than 100%`);
  return problems;
}
