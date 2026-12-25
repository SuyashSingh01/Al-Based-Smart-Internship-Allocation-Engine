import { Field, Float, ID, InputType, Int } from '@nestjs/graphql';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

/** Upper bounds that keep one round's ranking and solve within a single job. */
export const MAX_ALLOCATION_STUDENTS = 5000;
export const MAX_ALLOCATION_INTERNSHIPS = 1000;

@InputType()
export class StartAllocationRoundInput {
  @Field()
  @IsString()
  @Length(3, 120)
  name: string;

  /**
   * Students to allocate. Omit to include every student who is not already
   * placed (no ACCEPTED application) and not holding an allocation from an
   * earlier published round. Those students are also dropped from an explicit list.
   */
  @Field(() => [ID], { nullable: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_ALLOCATION_STUDENTS)
  @IsUUID('all', { each: true })
  studentIds?: string[];

  /** Internship pool. Omit to use every active internship with free seats. */
  @Field(() => [ID], { nullable: true })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_ALLOCATION_INTERNSHIPS)
  @IsUUID('all', { each: true })
  internshipIds?: string[];

  @Field(() => Boolean, { defaultValue: true })
  @IsBoolean()
  diversityBoost: boolean;

  /** Pairs scoring below this (0..1) are never allocated. */
  @Field(() => Float, { defaultValue: 0.3 })
  @IsNumber()
  @Min(0)
  @Max(1)
  minScoreThreshold: number;

  /** Reservation policy (quotas) to apply. Omit for none. */
  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  policyId?: string;

  /** How many of each student's top-ranked internships the solver may choose from. */
  @Field(() => Int, { defaultValue: 20 })
  @IsInt()
  @Min(1)
  @Max(50)
  preferencesPerStudent: number;
}
