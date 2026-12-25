import { Field, Float, Int, ObjectType } from '@nestjs/graphql';
import { QuotaOutcome } from '../entities/allocation-round.entity';

/** How one student group fared in a round. */
@ObjectType()
export class FairnessGroup {
  @Field()
  group: string;

  @Field(() => Int)
  considered: number;

  @Field(() => Int, { description: 'Students with at least one eligible internship.' })
  withCandidates: number;

  @Field(() => Int, { description: 'Students the solver gave a seat (before any publish-time skips).' })
  allocated: number;

  @Field(() => Int)
  published: number;

  @Field(() => Float, { nullable: true, description: 'allocated ÷ considered.' })
  selectionRate?: number;

  @Field(() => Float, {
    nullable: true,
    description: 'Selection rate ÷ the best-off group’s rate (1 = parity). Below 0.8 fails the four-fifths rule.',
  })
  impactRatio?: number;

  @Field(() => Float)
  shareOfConsidered: number;

  @Field(() => Float, { nullable: true })
  shareOfAllocated?: number;

  @Field(() => Float, { nullable: true })
  averageScore?: number;

  @Field(() => Float, { nullable: true })
  averagePreferenceRank?: number;
}

/** Who got seats in a round, broken down by social category and district type. */
@ObjectType()
export class FairnessReport {
  @Field()
  roundId: string;

  @Field(() => Int)
  considered: number;

  @Field(() => Int)
  allocated: number;

  @Field(() => [FairnessGroup])
  bySocialCategory: FairnessGroup[];

  @Field(() => [FairnessGroup])
  byDistrictType: FairnessGroup[];

  @Field(() => [QuotaOutcome], { nullable: true })
  quotas?: QuotaOutcome[];

  @Field(() => [String], { description: 'Plain-language warnings: groups failing the four-fifths rule, and unmet quotas.' })
  flags: string[];
}
