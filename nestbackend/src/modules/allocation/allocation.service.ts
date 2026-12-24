import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, UnrecoverableError } from 'bullmq';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { randomUUID } from 'crypto';

import { AllocationRound, AllocationRoundStatus, AllocationSummary } from './entities/allocation-round.entity';
import { Allocation, AllocationStatus } from './entities/allocation.entity';
import {
  MAX_ALLOCATION_INTERNSHIPS,
  MAX_ALLOCATION_STUDENTS,
  StartAllocationRoundInput,
} from './dto/allocation-round.input';
import { ALLOCATION_QUEUE, AllocationJobData, RUN_ALLOCATION_JOB } from './allocation.constants';
import { AllocationQueries } from './allocation.queries';
import { solveAllocation } from './solver/allocation-solver';
import { StudentsService } from '../students/students.service';
import { InternshipsService } from '../internships/internships.service';
import { Internship } from '../internships/entities/internship.entity';
import { Student } from '../students/entities/student.entity';
import { MatchingService, RankedStudent } from '../matching/matching.service';
import { ApplicationsService } from '../applications/applications.service';
import { AuthenticatedPrincipal } from '../../common/auth/principal';
import { DistrictType, SocialCategory } from '../../enums/student.enums';

const { PENDING, RUNNING, COMPLETED, PUBLISHED, FAILED, CANCELLED } = AllocationRoundStatus;

export type AllocationProgress = (processed: number, failed: number, total: number) => Promise<void>;

/**
 * Allocation rounds: assign seats across a whole cohort at once.
 *
 *  1. `startRound` (admin) snapshots the students and internships, saves a
 *     PENDING round and queues it.
 *  2. `runRound` (worker) ranks every student with the ML service, then solves
 *     the seat assignment globally (see solver/allocation-solver.ts) and
 *     stores one provisional result per student. Round → COMPLETED.
 *  3. `publishRound` (admin) re-checks seats and turns each allocation into a
 *     MATCHED application, which the company then accepts or rejects.
 */
@Injectable()
export class AllocationService {
  private readonly logger = new Logger(AllocationService.name);

  constructor(
    @InjectRepository(AllocationRound) private readonly rounds: Repository<AllocationRound>,
    @InjectRepository(Allocation) private readonly allocations: Repository<Allocation>,
    private readonly dataSource: DataSource,
    private readonly queries: AllocationQueries,
    private readonly studentsService: StudentsService,
    private readonly internshipsService: InternshipsService,
    private readonly matchingService: MatchingService,
    private readonly applicationsService: ApplicationsService,
    @InjectQueue(ALLOCATION_QUEUE) private readonly queue: Queue<AllocationJobData>,
  ) {}

  // ------------------------------------------------------------------
  // Start
  // ------------------------------------------------------------------

  async startRound(principal: AuthenticatedPrincipal, input: StartAllocationRoundInput): Promise<AllocationRound> {
    // One round at a time: two rounds running together would hand out the same seats.
    if (await this.rounds.count({ where: { status: In([PENDING, RUNNING]) } })) {
      throw new ConflictException('Another allocation round is pending or running. Wait for it to finish or cancel it.');
    }

    const studentIds = await this.resolveStudents(input.studentIds);
    const internshipIds = await this.resolveInternships(input.internshipIds);
    const correlationId = randomUUID();

    const round = await this.rounds.save(
      this.rounds.create({
        name: input.name.trim(),
        status: PENDING,
        diversityBoost: input.diversityBoost,
        minScoreThreshold: input.minScoreThreshold,
        preferencesPerStudent: input.preferencesPerStudent,
        studentIds,
        internshipIds,
        totalStudents: studentIds.length,
        totalInternships: internshipIds.length,
        correlationId,
        createdBy: principal.id,
      }),
    );

    // BullMQ jobId = round id, so queueing the same round twice is a no-op.
    await this.queue.add(RUN_ALLOCATION_JOB, { roundId: round.id, correlationId }, { jobId: round.id });
    this.logger.log(
      `[${correlationId}] Queued allocation round ${round.id}: ${studentIds.length} students, ${internshipIds.length} internships`,
    );
    return round;
  }

  // ------------------------------------------------------------------
  // Run (called by AllocationProcessor)
  // ------------------------------------------------------------------

  /**
   * Rank, solve and store results. Returns null if the round was cancelled
   * before or during the run. Throws to let BullMQ retry when every student
   * failed to rank (ML down); throws UnrecoverableError when retrying can't help.
   */
  async runRound(roundId: string, onProgress?: AllocationProgress): Promise<AllocationSummary | null> {
    // Claim the round. RUNNING is accepted too, so a job BullMQ re-delivers
    // after a worker crash can pick the round back up.
    const claim = await this.rounds.update(
      { id: roundId, status: In([PENDING, RUNNING]) },
      { status: RUNNING, startedAt: new Date(), processedStudents: 0, failedStudents: 0, error: null },
    );
    if (!claim.affected) {
      this.logger.log(`Allocation round ${roundId} is no longer pending; skipping`);
      return null;
    }

    const round = await this.rounds
      .createQueryBuilder('r')
      .addSelect(['r.studentIds', 'r.internshipIds'])
      .where('r.id = :id', { id: roundId })
      .getOneOrFail();

    const students = await this.studentsService.findByIds(round.studentIds);
    const internships = await this.internshipsService.findByIds(round.internshipIds);
    const seats = await this.freeSeats(internships);
    const pool = internships.filter((i) => seats.has(i.id));
    if (!pool.length) throw new UnrecoverableError('None of the internships in this round has a free seat any more');
    await onProgress?.(0, 0, students.length);

    const ranked = await this.matchingService.rankAndPersist(
      students,
      pool,
      {
        maxMatches: round.preferencesPerStudent,
        minScore: round.minScoreThreshold,
        diversityBoost: round.diversityBoost,
        correlationId: round.correlationId,
      },
      // Keep the students' other recommendations: this run only covers the round's pool.
      { prune: false },
      async (processed, failed) => {
        await this.rounds.update({ id: roundId, status: RUNNING }, { processedStudents: processed, failedStudents: failed });
        await onProgress?.(processed, failed, students.length);
      },
    );

    const failed = ranked.filter((r) => !r.result).length;
    if (ranked.length > 0 && failed === ranked.length) {
      throw new Error(`All ${failed} students failed to rank; first error: ${ranked[0]?.error}`);
    }

    const started = Date.now();
    const { assignments } = solveAllocation(
      ranked.flatMap(({ student, result }) =>
        (result?.matches ?? []).map((m) => ({ studentId: student.id, internshipId: m.internship_id, score: m.overall_score })),
      ),
      seats,
    );
    const solverMilliseconds = Date.now() - started;

    const rows = ranked.map((r) => toAllocationRow(roundId, r, assignments));
    const summary = summarise(ranked, rows, pool.length, seats, solverMilliseconds);

    const stored = await this.dataSource.transaction(async (mgr) => {
      const done = await mgr.update(
        AllocationRound,
        { id: roundId, status: RUNNING },
        { status: COMPLETED, summary, completedAt: new Date(), processedStudents: students.length, failedStudents: failed, error: null },
      );
      if (!done.affected) return false; // cancelled while running
      await mgr.delete(Allocation, { roundId });
      for (let i = 0; i < rows.length; i += 500) await mgr.insert(Allocation, rows.slice(i, i + 500));
      return true;
    });
    if (!stored) {
      this.logger.log(`Allocation round ${roundId} was cancelled while running; results discarded`);
      return null;
    }

    this.logger.log(
      `[${round.correlationId}] Allocation round ${roundId} completed: ${summary.allocatedStudents}/${students.length} allocated, ` +
        `${summary.seatsAvailable} seats, solver ${solverMilliseconds} ms`,
    );
    return summary;
  }

  /** Record a failed attempt. Never overwrites a round that was cancelled or finished meanwhile. */
  async markAttemptFailed(roundId: string, message: string, final: boolean): Promise<void> {
    await this.rounds.update(
      { id: roundId, status: In([PENDING, RUNNING]) },
      { status: final ? FAILED : PENDING, error: message },
    );
  }

  // ------------------------------------------------------------------
  // Cancel / publish
  // ------------------------------------------------------------------

  async cancelRound(id: string): Promise<AllocationRound> {
    const result = await this.rounds.update(
      { id, status: In([PENDING, RUNNING, COMPLETED, FAILED]) },
      { status: CANCELLED },
    );
    if (!result.affected) {
      const round = await this.findRound(id);
      throw new BadRequestException(`A ${round.status} round cannot be cancelled`);
    }
    try {
      await this.queue.remove(id);
    } catch {
      // Already running or gone. The worker re-checks the status before writing.
    }
    return this.findRound(id);
  }

  /**
   * Turn a COMPLETED round's allocations into MATCHED applications. Seats are
   * re-checked first: if an internship has closed or filled up since the run,
   * its lowest-scoring allocations are skipped (each with a reason).
   */
  async publishRound(principal: AuthenticatedPrincipal, id: string): Promise<AllocationRound> {
    const round = await this.dataSource.transaction(async (mgr) => {
      const locked = await mgr.findOne(AllocationRound, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!locked) throw new NotFoundException(`Allocation round ${id} not found`);
      if (locked.status !== COMPLETED) {
        throw new BadRequestException(`Only a COMPLETED round can be published; this one is ${locked.status}`);
      }

      const allocated = await mgr.find(Allocation, {
        where: { roundId: id, status: AllocationStatus.ALLOCATED },
        order: { score: 'DESC', studentId: 'ASC' },
      });
      const { publishable, skipped } = await this.recheckSeats(allocated, mgr);

      const outcomes = await this.applicationsService.applyAllocations(
        mgr,
        id,
        publishable.map((a) => ({ studentId: a.studentId, internshipId: a.internshipId! })),
      );
      const publishedIds: string[] = [];
      for (const a of publishable) {
        const outcome = outcomes.get(a.studentId);
        if (outcome && 'applicationId' in outcome) publishedIds.push(a.id);
        else skipped.set(a.id, outcome?.skipReason ?? 'Could not be published');
      }

      if (publishedIds.length) {
        await mgr.query(
          `UPDATE allocations al
              SET status = $3, "applicationId" = a.id, "updatedAt" = now()
             FROM applications a
            WHERE al.id = ANY($1::uuid[]) AND al."roundId" = $2
              AND a."studentId" = al."studentId" AND a."internshipId" = al."internshipId"`,
          [publishedIds, id, AllocationStatus.PUBLISHED],
        );
      }
      for (const [reason, ids] of groupByReason(skipped)) {
        await mgr.update(Allocation, { id: In(ids) }, { status: AllocationStatus.SKIPPED, reason });
      }

      await mgr.update(AllocationRound, id, {
        status: PUBLISHED,
        publishedAt: new Date(),
        publishedBy: principal.id,
        publishedCount: publishedIds.length,
        skippedCount: skipped.size,
      });
      return mgr.findOneOrFail(AllocationRound, { where: { id } });
    });

    this.logger.log(`Allocation round ${id} published: ${round.publishedCount} applications, ${round.skippedCount} skipped`);
    return round;
  }

  // ------------------------------------------------------------------
  // Reads
  // ------------------------------------------------------------------

  listRounds(take = 20): Promise<AllocationRound[]> {
    return this.rounds.find({ order: { createdAt: 'DESC' }, take: Math.min(take, 100) });
  }

  async findRound(id: string): Promise<AllocationRound> {
    const round = await this.rounds.findOne({ where: { id } });
    if (!round) throw new NotFoundException(`Allocation round ${id} not found`);
    return round;
  }

  async results(
    roundId: string,
    opts: { status?: AllocationStatus; skip?: number; take?: number } = {},
  ): Promise<Allocation[]> {
    await this.findRound(roundId);
    return this.allocations.find({
      where: { roundId, ...(opts.status ? { status: opts.status } : {}) },
      relations: ['student', 'internship'],
      order: { score: { direction: 'DESC', nulls: 'LAST' }, studentId: 'ASC' },
      skip: opts.skip ?? 0,
      take: Math.min(opts.take ?? 100, 500),
    });
  }

  /** A student's published allocations, newest first. Provisional results stay hidden. */
  async myAllocations(principal: AuthenticatedPrincipal): Promise<Allocation[]> {
    const own = await this.studentsService.requireOwnProfile(principal);
    return this.allocations.find({
      where: { studentId: own.id, status: AllocationStatus.PUBLISHED },
      relations: ['internship'],
      order: { createdAt: 'DESC' },
    });
  }

  // ------------------------------------------------------------------
  // Internals
  // ------------------------------------------------------------------

  private async resolveStudents(requested?: string[]): Promise<string[]> {
    if (requested?.length) {
      const unique = [...new Set(requested)];
      const found = await this.studentsService.findByIds(unique);
      if (found.length !== unique.length) {
        throw new BadRequestException(`${unique.length - found.length} of the selected students do not exist`);
      }
      const ids = await this.queries.findAllocatableStudentIds(unique.length, unique);
      if (!ids.length) {
        throw new BadRequestException('Every selected student is already placed or holds an allocation from an earlier round');
      }
      return ids;
    }

    const ids = await this.queries.findAllocatableStudentIds(MAX_ALLOCATION_STUDENTS + 1);
    if (!ids.length) throw new BadRequestException('No students are waiting for allocation');
    if (ids.length > MAX_ALLOCATION_STUDENTS) {
      // Never silently drop students from a round: make the admin split it.
      throw new BadRequestException(
        `More than ${MAX_ALLOCATION_STUDENTS} students are waiting for allocation. Pass studentIds to split them into smaller rounds.`,
      );
    }
    return ids;
  }

  private async resolveInternships(requested?: string[]): Promise<string[]> {
    let internships: Internship[];
    if (requested?.length) {
      const unique = [...new Set(requested)];
      internships = await this.internshipsService.findByIds(unique);
      if (internships.length !== unique.length) {
        throw new BadRequestException(`${unique.length - internships.length} of the selected internships do not exist`);
      }
    } else {
      internships = await this.internshipsService.findEligibleForMatching(MAX_ALLOCATION_INTERNSHIPS + 1);
      if (internships.length > MAX_ALLOCATION_INTERNSHIPS) {
        throw new BadRequestException(
          `More than ${MAX_ALLOCATION_INTERNSHIPS} internships are open. Pass internshipIds to split them into smaller rounds.`,
        );
      }
    }
    const seats = await this.freeSeats(internships);
    if (!seats.size) throw new BadRequestException('None of the internships has a free seat');
    return [...seats.keys()];
  }

  /** Free seats per open internship: capacity − accepted − held. Only internships with free seats are included. */
  private async freeSeats(internships: Internship[], manager?: EntityManager): Promise<Map<string, number>> {
    const held = await this.queries.heldSeats(
      internships.map((i) => i.id),
      manager,
    );
    const seats = new Map<string, number>();
    for (const i of internships) {
      const free = i.isActive ? i.capacity - i.filledPositions - (held.get(i.id) ?? 0) : 0;
      if (free > 0) seats.set(i.id, free);
    }
    return seats;
  }

  /** Split allocations (best score first) into those that still fit and those to skip, with reasons. */
  private async recheckSeats(allocated: Allocation[], mgr: EntityManager) {
    const ids = [...new Set(allocated.map((a) => a.internshipId).filter((x): x is string => !!x))];
    const internships = ids.length ? await mgr.find(Internship, { where: { id: In(ids) } }) : [];
    const byId = new Map(internships.map((i) => [i.id, i]));
    const seats = await this.freeSeats(internships, mgr);

    const used = new Map<string, number>();
    const publishable: Allocation[] = [];
    const skipped = new Map<string, string>();
    for (const a of allocated) {
      const internship = a.internshipId ? byId.get(a.internshipId) : undefined;
      if (!internship) {
        skipped.set(a.id, 'The internship was removed after the round ran');
      } else if (!internship.isActive) {
        skipped.set(a.id, 'The internship closed after the round ran');
      } else if ((used.get(internship.id) ?? 0) >= (seats.get(internship.id) ?? 0)) {
        skipped.set(a.id, 'The internship’s seats filled up after the round ran');
      } else {
        used.set(internship.id, (used.get(internship.id) ?? 0) + 1);
        publishable.push(a);
      }
    }
    return { publishable, skipped };
  }
}

// ----------------------------------------------------------------------------
// Pure helpers
// ----------------------------------------------------------------------------

function toAllocationRow(
  roundId: string,
  { student, result, error }: RankedStudent,
  assignments: ReadonlyMap<string, string>,
): Partial<Allocation> {
  const matches = result?.matches ?? [];
  const base = { roundId, studentId: student.id, candidateCount: matches.length };
  if (!result) return { ...base, status: AllocationStatus.UNALLOCATED, reason: `Ranking failed: ${error}` };
  if (!matches.length) {
    return { ...base, status: AllocationStatus.UNALLOCATED, reason: 'No eligible internship scored above the minimum score' };
  }
  const internshipId = assignments.get(student.id);
  const rank = matches.findIndex((m) => m.internship_id === internshipId);
  if (!internshipId || rank < 0) {
    return {
      ...base,
      status: AllocationStatus.UNALLOCATED,
      reason: `The seats in all ${matches.length} of the student’s eligible internships went to other students`,
    };
  }
  return {
    ...base,
    status: AllocationStatus.ALLOCATED,
    internshipId,
    score: matches[rank].overall_score,
    preferenceRank: rank + 1,
  };
}

/** Same definition as the platform stats: SC/ST/OBC, or a rural/aspirational district. */
function isUnderrepresented(s: Student): boolean {
  return (
    [SocialCategory.SC, SocialCategory.ST, SocialCategory.OBC].includes(s.socialCategory) ||
    [DistrictType.RURAL, DistrictType.ASPIRATIONAL].includes(s.districtType)
  );
}

function summarise(
  ranked: RankedStudent[],
  rows: Array<Partial<Allocation>>,
  internshipsInPool: number,
  seats: ReadonlyMap<string, number>,
  solverMilliseconds: number,
): AllocationSummary {
  const allocated = rows.filter((r) => r.status === AllocationStatus.ALLOCATED);
  const allocatedIds = new Set(allocated.map((r) => r.studentId));
  const under = ranked.filter((r) => isUnderrepresented(r.student));
  const n = allocated.length;
  const round = (x: number, digits: number) => Math.round(x * 10 ** digits) / 10 ** digits;

  return {
    studentsConsidered: ranked.length,
    allocatedStudents: n,
    unallocatedStudents: ranked.length - n,
    failedStudents: ranked.filter((r) => !r.result).length,
    studentsWithoutCandidates: ranked.filter((r) => r.result && !r.result.matches.length).length,
    internshipsInPool,
    seatsAvailable: [...seats.values()].reduce((a, b) => a + b, 0),
    seatsAllocated: n,
    averageScore: n ? round(allocated.reduce((a, r) => a + (r.score ?? 0), 0) / n, 4) : undefined,
    averagePreferenceRank: n ? round(allocated.reduce((a, r) => a + (r.preferenceRank ?? 0), 0) / n, 2) : undefined,
    firstPreferenceCount: allocated.filter((r) => r.preferenceRank === 1).length,
    underrepresentedStudents: under.length,
    underrepresentedAllocated: under.filter((r) => allocatedIds.has(r.student.id)).length,
    solverMilliseconds,
  };
}

function groupByReason(skipped: ReadonlyMap<string, string>): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const [id, reason] of skipped) groups.set(reason, [...(groups.get(reason) ?? []), id]);
  return groups;
}
