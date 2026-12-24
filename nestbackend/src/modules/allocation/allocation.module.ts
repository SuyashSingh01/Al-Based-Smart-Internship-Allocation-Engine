import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';

import { AllocationRound } from './entities/allocation-round.entity';
import { Allocation } from './entities/allocation.entity';
import { AllocationPolicy } from './entities/allocation-policy.entity';
import { AllocationService } from './allocation.service';
import { AllocationQueries } from './allocation.queries';
import { AllocationResolver } from './allocation.resolver';
import { AllocationPolicyService } from './allocation-policy.service';
import { AllocationPolicyResolver } from './allocation-policy.resolver';
import { AllocationProcessor } from './allocation.processor';
import { ALLOCATION_QUEUE } from './allocation.constants';
import { StudentsModule } from '../students/students.module';
import { InternshipsModule } from '../internships/internships.module';
import { ApplicationsModule } from '../applications/applications.module';
import { MatchingModule } from '../matching/matching.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([AllocationRound, Allocation, AllocationPolicy]),
    BullModule.registerQueue({
      name: ALLOCATION_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { age: 7 * 86400, count: 200 },
        removeOnFail: { age: 30 * 86400 },
      },
    }),
    StudentsModule,
    InternshipsModule,
    ApplicationsModule,
    MatchingModule, // ranking + the /matching socket for progress
  ],
  providers: [
    AllocationService,
    AllocationQueries,
    AllocationResolver,
    AllocationProcessor,
    AllocationPolicyService,
    AllocationPolicyResolver,
  ],
})
export class AllocationModule {}
