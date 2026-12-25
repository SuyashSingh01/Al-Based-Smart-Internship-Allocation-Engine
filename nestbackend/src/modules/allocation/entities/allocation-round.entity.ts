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
import { AllocationPolicy } from './allocation-policy.entity';

/**
 * Lifecycle of an allocation round:
 *
 *   PENDING ──► RUNNING ──► COMPLETED ──► PUBLISHED
 *                  │            │
 *                  └──► FAILED  │
 *   PENDING / RUNNING / COMPLETED / FAILED ──► CANCELLED
 *
 * COMPLETED results are provisional: nothing is visible to students or
 * companies until an admin publishes the round. PUBLISHED and CANCELLED are final.
 */
export enum AllocationRoundStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  PUBLISHED = 'PUBLISHED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

registerEnumType(AllocationRoundStatus, { name: 'AllocationRoundStatus' });

/** How one reserved group fared against its quota in a run. */
@ObjectType()
export class QuotaOutcome {
  @Field()
  group: string;

  @Field(() => Float)
  share: number;

  @Field(() => Int, { description: 'Minimum placements wanted: floor(share × the most placements the round could make).' })
  target: number;

  @Field(() => Int)
  allocated: number;

  @Field(() => Int, { description: 'Placements short of the target; > 0 only when too few of the group could be placed.' })
  shortfall: number;
}

/** Outcome of a completed run. Stored as JSON on the round. */
@ObjectType()
export class AllocationSummary {
  @Field(() => Int, { description: 'Students ranked in this run.' })
  studentsConsidered: number;

  @Field(() => Int)
  allocatedStudents: number;

  @Field(() => Int)
  unallocatedStudents: number;

  @Field(() => Int, { description: 'Students the ML service failed to rank.' })
  failedStudents: number;

  @Field(() => Int, { description: 'Students with no eligible internship above the minimum score.' })
  studentsWithoutCandidates: number;

  @Field(() => Int, { description: 'Internships that still had free seats when the run started.' })
  internshipsInPool: number;

  @Field(() => Int)
  seatsAvailable: number;

  @Field(() => Int)
  seatsAllocated: number;

  @Field(() => Float, { nullable: true })
  averageScore?: number;

  @Field(() => Float, { nullable: true, description: '1 = the student’s highest-ranked internship.' })
  averagePreferenceRank?: number;

  @Field(() => Int)
  firstPreferenceCount: number;

  @Field(() => Int, { description: 'SC/ST/OBC students or students from rural/aspirational districts.' })
  underrepresentedStudents: number;

  @Field(() => Int)
  underrepresentedAllocated: number;

  @Field(() => Int)
  solverMilliseconds: number;

  @Field(() => [QuotaOutcome], { nullable: true, description: 'Set when the round ran with a reservation policy.' })
  quotas?: QuotaOutcome[];
}

@ObjectType()
@Entity('allocation_rounds')
@Index(['status'])
export class AllocationRound {
  @Field(() => ID)
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Field()
  @Column()
  name: string;

  @Field(() => AllocationRoundStatus)
  @Column({ type: 'enum', enum: AllocationRoundStatus, default: AllocationRoundStatus.PENDING })
  status: AllocationRoundStatus;

  // ---- Options, fixed when the round is created ----

  @Field()
  @Column({ default: true })
  diversityBoost: boolean;

  @Field(() => Float, { description: 'Pairs scoring below this are never allocated.' })
  @Column({ type: 'float' })
  minScoreThreshold: number;

  @Field(() => Int, { description: 'How many of each student’s top-ranked internships the solver may use.' })
  @Column({ type: 'int' })
  preferencesPerStudent: number;

  /** Reservation policy the round runs with; none means no quotas. */
  @Field({ nullable: true })
  @Column({ type: 'uuid', nullable: true })
  policyId?: string;

  @Field(() => AllocationPolicy, { nullable: true })
  @ManyToOne(() => AllocationPolicy, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'policyId' })
  policy?: AllocationPolicy;

  // ---- Snapshot of who and what is in the round (not exposed: can be thousands of ids) ----

  @Column({ type: 'uuid', array: true, select: false })
  studentIds: string[];

  @Column({ type: 'uuid', array: true, select: false })
  internshipIds: string[];

  @Field(() => Int)
  @Column({ type: 'int' })
  totalStudents: number;

  @Field(() => Int)
  @Column({ type: 'int' })
  totalInternships: number;

  // ---- Progress and results ----

  @Field(() => Int)
  @Column({ type: 'int', default: 0 })
  processedStudents: number;

  @Field(() => Int)
  @Column({ type: 'int', default: 0 })
  failedStudents: number;

  @Field(() => AllocationSummary, { nullable: true })
  @Column({ type: 'jsonb', nullable: true })
  summary?: AllocationSummary | null;

  @Field(() => Int, { description: 'Allocations turned into applications when the round was published.' })
  @Column({ type: 'int', default: 0 })
  publishedCount: number;

  @Field(() => Int, { description: 'Allocations that could not be published; see each allocation’s reason.' })
  @Column({ type: 'int', default: 0 })
  skippedCount: number;

  @Field(() => String, { nullable: true })
  @Column({ type: 'text', nullable: true })
  error?: string | null;

  @Field({ nullable: true })
  @Column({ nullable: true })
  correlationId?: string;

  /** User id of the admin who started the round. */
  @Field()
  @Column()
  createdBy: string;

  @Field({ nullable: true })
  @Column({ nullable: true })
  publishedBy?: string;

  @Field()
  @CreateDateColumn()
  createdAt: Date;

  @Field()
  @UpdateDateColumn()
  updatedAt: Date;

  @Field({ nullable: true })
  @Column({ type: 'timestamp', nullable: true })
  startedAt?: Date;

  @Field({ nullable: true })
  @Column({ type: 'timestamp', nullable: true })
  completedAt?: Date;

  @Field({ nullable: true })
  @Column({ type: 'timestamp', nullable: true })
  publishedAt?: Date;
}
