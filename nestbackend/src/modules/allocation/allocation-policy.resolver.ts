import { UseGuards } from '@nestjs/common';
import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedPrincipal } from '../../common/auth/principal';
import { UserRole } from '../../enums/auth/user-role';
import { AllocationPolicyService } from './allocation-policy.service';
import { AllocationPolicy } from './entities/allocation-policy.entity';
import { CreateAllocationPolicyInput } from './dto/allocation-policy.input';

/** Reservation policies are an admin concern end to end. */
@Resolver(() => AllocationPolicy)
@UseGuards(GqlAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AllocationPolicyResolver {
  constructor(private readonly policies: AllocationPolicyService) {}

  @Mutation(() => AllocationPolicy)
  createAllocationPolicy(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Args('input') input: CreateAllocationPolicyInput,
  ): Promise<AllocationPolicy> {
    return this.policies.create(user, input);
  }

  @Query(() => [AllocationPolicy])
  allocationPolicies(
    @Args('take', { type: () => Int, nullable: true, defaultValue: 50 }) take: number,
  ): Promise<AllocationPolicy[]> {
    return this.policies.list(take);
  }

  @Query(() => AllocationPolicy)
  allocationPolicy(@Args('id', { type: () => ID }) id: string): Promise<AllocationPolicy> {
    return this.policies.findOne(id);
  }
}
