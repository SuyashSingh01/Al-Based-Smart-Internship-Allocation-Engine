import { Field, Float, InputType } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Max,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PolicyDimension } from '../../../common/fairness/student-groups';

@InputType()
export class ReservationInput {
  @Field()
  @IsString()
  group: string;

  @Field(() => Float)
  @IsNumber()
  @IsPositive()
  @Max(1)
  share: number;
}

@InputType()
export class CreateAllocationPolicyInput {
  @Field()
  @IsString()
  @Length(3, 120)
  name: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @Field(() => PolicyDimension)
  @IsEnum(PolicyDimension)
  dimension: PolicyDimension;

  /** Which groups get reserved placements, and how much. Checked against the dimension by the service. */
  @Field(() => [ReservationInput])
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => ReservationInput)
  reservations: ReservationInput[];
}
