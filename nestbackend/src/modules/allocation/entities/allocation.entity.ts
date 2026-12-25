import { Field, Float, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Student } from '../../students/entities/student.entity';
import { Internship } from '../../internships/entities/internship.entity';
import { AllocationRound } from './allocation-round.entity';
import { DistrictType, SocialCategory } from '../../../enums/student.enums';

/**
 * ALLOCATED / UNALLOCATED are written when a run completes. Publishing turns
 * each ALLOCATED row into PUBLISHED (an application now exists) or SKIPPED
 * (something changed since the run; see `reason`).
 */
export enum AllocationStatus {
  ALLOCATED = 'ALLOCATED',
  UNALLOCATED = 'UNALLOCATED',
  PUBLISHED = 'PUBLISHED',
  SKIPPED = 'SKIPPED',
}

registerEnumType(AllocationStatus, { name: 'AllocationStatus' });

/** One student's result in one allocation round. */
@ObjectType()
@Entity('allocations')
@Index(['roundId', 'studentId'], { unique: true })
@Index(['roundId', 'status'])
@Index(['studentId'])
export class Allocation {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column()
  roundId: string;

  @ManyToOne(() => AllocationRound, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'roundId' })
  round?: AllocationRound;

  @Field()
  @Column()
  studentId: string;

  @Field(() => Student, { nullable: true })
  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student?: Student;

  /** Null when the student was not allocated. */
  @Field({ nullable: true })
  @Column({ nullable: true })
  internshipId?: string;

  @Field(() => Internship, { nullable: true })
  @ManyToOne(() => Internship, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'internshipId' })
  internship?: Internship;

  @Field(() => AllocationStatus)
  @Column({ type: 'enum', enum: AllocationStatus })
  status: AllocationStatus;

  /** Match score of the allocated pair. */
  @Field(() => Float, { nullable: true })
  @Column({ type: 'float', nullable: true })
  score?: number;

  /** Position of the allocated internship in the student's ranked list (1 = top). */
  @Field(() => Int, { nullable: true })
  @Column({ type: 'int', nullable: true })
  preferenceRank?: number;

  // Snapshot of the student's groups when the round ran, so fairness reports
  // stay correct even if the profile changes later.
  @Field(() => SocialCategory, { nullable: true })
  @Column({ type: 'enum', enum: SocialCategory, nullable: true })
  socialCategory?: SocialCategory;

  @Field(() => DistrictType, { nullable: true })
  @Column({ type: 'enum', enum: DistrictType, nullable: true })
  districtType?: DistrictType;

  /** How many eligible internships the student was ranked against. */
  @Field(() => Int)
  @Column({ type: 'int', default: 0 })
  candidateCount: number;

  /** Why the student was not allocated, or why the allocation was skipped at publish. */
  @Field({ nullable: true })
  @Column({ type: 'text', nullable: true })
  reason?: string;

  /** The application created or matched when the round was published. */
  @Field({ nullable: true })
  @Column({ nullable: true })
  applicationId?: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;
}
