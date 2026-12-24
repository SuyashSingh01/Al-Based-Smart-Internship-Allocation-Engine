import { AllocationResolver } from './allocation.resolver';
import { AllocationService } from './allocation.service';
import { UserRole } from '../../enums/auth/user-role';
import { requiresAuth, rolesOf } from '../../common/testing/metadata';
import { adminP } from '../../common/testing/principals';

describe('AllocationResolver (authorization contract)', () => {
  it.each([
    ['startAllocationRound', [UserRole.ADMIN]],
    ['publishAllocationRound', [UserRole.ADMIN]],
    ['cancelAllocationRound', [UserRole.ADMIN]],
    ['allocationRounds', [UserRole.ADMIN]],
    ['allocationRound', [UserRole.ADMIN]],
    ['allocationResults', [UserRole.ADMIN]],
    ['myAllocations', [UserRole.STUDENT]],
  ])('%s is restricted to %j', (method, roles) => {
    expect(requiresAuth(AllocationResolver, method)).toBe(true);
    expect(rolesOf(AllocationResolver, method)).toEqual(roles);
  });

  it('records which admin published the round', async () => {
    const service = { publishRound: jest.fn().mockResolvedValue({}) };
    const resolver = new AllocationResolver(service as unknown as AllocationService);
    await resolver.publishAllocationRound(adminP, 'round-1');
    expect(service.publishRound).toHaveBeenCalledWith(adminP, 'round-1');
  });
});
