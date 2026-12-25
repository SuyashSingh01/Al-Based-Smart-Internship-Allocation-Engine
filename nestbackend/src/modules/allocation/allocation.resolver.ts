import { UseGuards } from '@nestjs/common';
import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedPrincipal } from '../../common/auth/principal';
import { UserRole } from '../../enums/auth/user-role';
import { AllocationService } from './allocation.service';
import { AllocationRound } from './entities/allocation-round.entity';
import { Allocation, AllocationStatus } from './entities/allocation.entity';
import { StartAllocationRoundInput } from './dto/allocation-round.input';
import { FairnessReport } from './dto/fairness-report.output';

@Resolver(() => AllocationRound)
@UseGuards(GqlAuthGuard, RolesGuard)
export class AllocationResolver {
  constructor(private readonly allocation: AllocationService) {}

  /** Snapshot students and internships and queue the run. Returns the PENDING round. */
  @Mutation(() => AllocationRound)
  @Roles(UserRole.ADMIN)
  startAllocationRound(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Args('input') input: StartAllocationRoundInput,
  ): Promise<AllocationRound> {
    return this.allocation.startRound(user, input);
  }

  /** Turn a COMPLETED round's allocations into MATCHED applications. */
  @Mutation(() => AllocationRound)
  @Roles(UserRole.ADMIN)
  publishAllocationRound(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AllocationRound> {
    return this.allocation.publishRound(user, id);
  }

  @Mutation(() => AllocationRound)
  @Roles(UserRole.ADMIN)
  cancelAllocationRound(@Args('id', { type: () => ID }) id: string): Promise<AllocationRound> {
    return this.allocation.cancelRound(id);
  }

  @Query(() => [AllocationRound])
  @Roles(UserRole.ADMIN)
  allocationRounds(
    @Args('take', { type: () => Int, nullable: true, defaultValue: 20 }) take: number,
  ): Promise<AllocationRound[]> {
    return this.allocation.listRounds(take);
  }

  @Query(() => AllocationRound)
  @Roles(UserRole.ADMIN)
  allocationRound(@Args('id', { type: () => ID }) id: string): Promise<AllocationRound> {
    return this.allocation.findRound(id);
  }

  /** Per-student results of a round, best score first. */
  @Query(() => [Allocation])
  @Roles(UserRole.ADMIN)
  allocationResults(
    @Args('roundId', { type: () => ID }) roundId: string,
    @Args('status', { type: () => AllocationStatus, nullable: true }) status?: AllocationStatus,
    @Args('skip', { type: () => Int, nullable: true, defaultValue: 0 }) skip?: number,
    @Args('take', { type: () => Int, nullable: true, defaultValue: 100 }) take?: number,
  ): Promise<Allocation[]> {
    return this.allocation.results(roundId, { status, skip, take });
  }

  /** Selection rates by social category and district type, impact ratios, and unmet quotas. */
  @Query(() => FairnessReport)
  @Roles(UserRole.ADMIN)
  allocationFairness(@Args('roundId', { type: () => ID }) roundId: string): Promise<FairnessReport> {
    return this.allocation.fairnessReport(roundId);
  }

  /** The caller's published allocations. */
  @Query(() => [Allocation])
  @Roles(UserRole.STUDENT)
  myAllocations(@CurrentUser() user: AuthenticatedPrincipal): Promise<Allocation[]> {
    return this.allocation.myAllocations(user);
  }
}
