import { Field, Float, ID, ObjectType } from '@nestjs/graphql';
import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { PolicyDimension } from '../../../common/fairness/student-groups';

@ObjectType()
export class Reservation {
  @Field({ description: 'A group of the policy dimension, e.g. SC or RURAL.' })
  group: string;

  @Field(() => Float, { description: 'Minimum share of the round’s placements reserved for the group (0–1).' })
  share: number;
}

/**
 * A reservation (quota) policy for allocation rounds. Policies are never
 * edited: to change one, create a new one. So a round's results can always be
 * explained by the exact policy it ran with.
 */
@ObjectType()
@Entity('allocation_policies')
export class AllocationPolicy {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column()
  name: string;

  @Field({ nullable: true })
  @Column({ type: 'text', nullable: true })
  description?: string;

  @Field(() => PolicyDimension, { description: 'The student attribute seats are reserved by.' })
  @Column({ type: 'enum', enum: PolicyDimension })
  dimension: PolicyDimension;

  @Field(() => [Reservation])
  @Column({ type: 'jsonb' })
  reservations: Reservation[];

  @Field()
  @Column()
  createdBy: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;
}
