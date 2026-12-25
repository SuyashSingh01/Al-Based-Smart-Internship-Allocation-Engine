import { BadRequestException, ConflictException } from '@nestjs/common';
import { Queue, UnrecoverableError } from 'bullmq';
import { DataSource, Repository } from 'typeorm';
import { AllocationService } from './allocation.service';
import { AllocationQueries } from './allocation.queries';
import { AllocationPolicyService } from './allocation-policy.service';
import { AllocationRound, AllocationRoundStatus } from './entities/allocation-round.entity';
import { Allocation, AllocationStatus } from './entities/allocation.entity';
import { AllocationJobData } from './allocation.constants';
import { MAX_ALLOCATION_STUDENTS, StartAllocationRoundInput } from './dto/allocation-round.input';
import { StudentsService } from '../students/students.service';
import { InternshipsService } from '../internships/internships.service';
import { MatchingService, RankedStudent } from '../matching/matching.service';
import { ApplicationsService } from '../applications/applications.service';
import { MlMatchResult } from '../matching/ml-client.service';
import { Student } from '../students/entities/student.entity';
import { Internship } from '../internships/entities/internship.entity';
import { DistrictType, SocialCategory } from '../../enums/student.enums';
import { adminP, studentP } from '../../common/testing/principals';

const student = (id: string, over: Partial<Student> = {}) =>
  ({ id, socialCategory: SocialCategory.GENERAL, districtType: DistrictType.URBAN, ...over }) as Student;
const internship = (id: string, capacity = 1, over: Partial<Internship> = {}) =>
  ({ id, capacity, filledPositions: 0, isActive: true, ...over }) as Internship;
const ml = (studentId: string, matches: Array<[string, number]>): MlMatchResult => ({
  student_id: studentId,
  student_name: studentId,
  total_matches: matches.length,
  matches: matches.map(([internship_id, overall_score]) => ({
    student_id: studentId,
    internship_id,
    overall_score,
    skill_score: 0, qualification_score: 0, location_score: 0, sector_score: 0, diversity_score: 0,
  })),
});
const input = (over: Partial<StartAllocationRoundInput> = {}): StartAllocationRoundInput => ({
  name: '  Summer 2027  ',
  diversityBoost: true,
  minScoreThreshold: 0.3,
  preferencesPerStudent: 5,
  ...over,
});

describe('AllocationService', () => {
  const rounds = {
    count: jest.fn(),
    create: jest.fn((x: Partial<AllocationRound>) => x),
    save: jest.fn((x: Partial<AllocationRound>) => Promise.resolve({ id: 'round-1', ...x } as AllocationRound)),
    update: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const allocations = { find: jest.fn() };
  const mgr = {
    update: jest.fn<Promise<{ affected: number }>, [unknown, unknown, Record<string, unknown>]>(),
    delete: jest.fn(),
    insert: jest.fn<Promise<unknown>, [unknown, Array<Partial<Allocation>>]>(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneOrFail: jest.fn(),
    query: jest.fn(),
  };
  const dataSource = { transaction: jest.fn((cb: (m: typeof mgr) => unknown) => cb(mgr)) };
  const queries = { findAllocatableStudentIds: jest.fn(), heldSeats: jest.fn() };
  const policies = { findOne: jest.fn() };
  const students = { findByIds: jest.fn(), requireOwnProfile: jest.fn() };
  const internships = { findByIds: jest.fn(), findEligibleForMatching: jest.fn() };
  const matching = {
    rankAndPersist: jest.fn<Promise<RankedStudent[]>, Parameters<MatchingService['rankAndPersist']>>(),
  };
  const applications = { applyAllocations: jest.fn() };
  const queue = { add: jest.fn<Promise<unknown>, [string, AllocationJobData, { jobId: string }]>(), remove: jest.fn() };
  let service: AllocationService;

  beforeEach(() => {
    jest.clearAllMocks();
    rounds.count.mockResolvedValue(0);
    queries.heldSeats.mockResolvedValue(new Map());
    service = new AllocationService(
      rounds as unknown as Repository<AllocationRound>,
      allocations as unknown as Repository<Allocation>,
      dataSource as unknown as DataSource,
      queries as unknown as AllocationQueries,
      policies as unknown as AllocationPolicyService,
      students as unknown as StudentsService,
      internships as unknown as InternshipsService,
      matching as unknown as MatchingService,
      applications as unknown as ApplicationsService,
      queue as unknown as Queue<AllocationJobData>,
    );
  });

  // --------------------------------------------------------------------------
  describe('startRound', () => {
    beforeEach(() => {
      queries.findAllocatableStudentIds.mockResolvedValue(['s1', 's2']);
      internships.findEligibleForMatching.mockResolvedValue([internship('i1', 2), internship('i2', 1)]);
    });

    it('snapshots the pool, saves a PENDING round and queues only its id', async () => {
      const round = await service.startRound(adminP, input());

      expect(round).toMatchObject({
        name: 'Summer 2027',
        status: AllocationRoundStatus.PENDING,
        studentIds: ['s1', 's2'],
        internshipIds: ['i1', 'i2'],
        totalStudents: 2,
        totalInternships: 2,
        createdBy: adminP.id,
      });
      const [, payload, opts] = queue.add.mock.calls[0];
      expect(payload).toEqual({ roundId: 'round-1', correlationId: round.correlationId });
      expect(opts).toEqual({ jobId: 'round-1' });
    });

    it('refuses to start while another round is pending or running', async () => {
      rounds.count.mockResolvedValue(1);
      await expect(service.startRound(adminP, input())).rejects.toBeInstanceOf(ConflictException);
      expect(queue.add).not.toHaveBeenCalled();
    });

    it('leaves out internships whose free seats are all held by earlier rounds', async () => {
      queries.heldSeats.mockResolvedValue(new Map([['i2', 1]]));
      const round = await service.startRound(adminP, input());
      expect(round.internshipIds).toEqual(['i1']);
    });

    it('refuses when no internship has a free seat', async () => {
      internships.findEligibleForMatching.mockResolvedValue([internship('i1', 1, { filledPositions: 1 })]);
      await expect(service.startRound(adminP, input())).rejects.toThrow('None of the internships has a free seat');
    });

    it('never silently drops students: too many waiting means split the round', async () => {
      queries.findAllocatableStudentIds.mockResolvedValue(
        Array.from({ length: MAX_ALLOCATION_STUDENTS + 1 }, (_, i) => `s${i}`),
      );
      await expect(service.startRound(adminP, input())).rejects.toThrow('Pass studentIds');
    });

    it('rejects unknown students in an explicit list', async () => {
      students.findByIds.mockResolvedValue([student('s1')]);
      await expect(service.startRound(adminP, input({ studentIds: ['s1', 'missing'] }))).rejects.toThrow(
        '1 of the selected students do not exist',
      );
    });

    it('drops already-placed students from an explicit list', async () => {
      students.findByIds.mockResolvedValue([student('s1'), student('s2')]);
      queries.findAllocatableStudentIds.mockResolvedValue(['s2']);
      const round = await service.startRound(adminP, input({ studentIds: ['s1', 's2'] }));
      expect(queries.findAllocatableStudentIds).toHaveBeenCalledWith(2, ['s1', 's2']);
      expect(round.studentIds).toEqual(['s2']);
    });
  });

  // --------------------------------------------------------------------------
  describe('runRound', () => {
    const roundRow = {
      id: 'round-1',
      studentIds: ['s1', 's2', 's3', 's4'],
      internshipIds: ['X', 'Y'],
      preferencesPerStudent: 5,
      minScoreThreshold: 0.3,
      diversityBoost: true,
      correlationId: 'corr',
    };
    let ranked: RankedStudent[];

    beforeEach(() => {
      rounds.update.mockResolvedValue({ affected: 1 });
      rounds.createQueryBuilder.mockReturnValue({
        addSelect: () => ({
          leftJoinAndSelect: () => ({ where: () => ({ getOneOrFail: () => Promise.resolve(roundRow) }) }),
        }),
      });
      students.findByIds.mockResolvedValue([student('s1'), student('s2', { socialCategory: SocialCategory.SC }), student('s3'), student('s4')]);
      internships.findByIds.mockResolvedValue([internship('X'), internship('Y')]);
      ranked = [
        { student: student('s1'), result: ml('s1', [['X', 0.9], ['Y', 0.5]]) },
        { student: student('s2', { socialCategory: SocialCategory.SC }), result: ml('s2', [['X', 0.8]]) },
        { student: student('s3'), error: 'ML timeout' },
        { student: student('s4'), result: ml('s4', []) },
      ];
      matching.rankAndPersist.mockImplementation(async (...[, , , , onDone]) => {
        await onDone?.(4, 1);
        return ranked;
      });
      mgr.update.mockResolvedValue({ affected: 1 });
    });

    it('ranks against the open pool with the round options, without pruning other scores', async () => {
      await service.runRound('round-1');
      const [, pool, options, persist] = matching.rankAndPersist.mock.calls[0];
      expect(pool.map((i: Internship) => i.id)).toEqual(['X', 'Y']);
      expect(options).toEqual({ maxMatches: 5, minScore: 0.3, diversityBoost: true, correlationId: 'corr' });
      expect(persist).toEqual({ prune: false });
    });

    it('places as many students as possible and explains everyone who is not placed', async () => {
      await service.runRound('round-1');

      const rows = mgr.insert.mock.calls[0][1];
      const byStudent = new Map(rows.map((r) => [r.studentId, r]));
      // s1 gives up X (its first choice) so s2, whose only option is X, is also placed.
      expect(byStudent.get('s1')).toMatchObject({ status: AllocationStatus.ALLOCATED, internshipId: 'Y', score: 0.5, preferenceRank: 2 });
      expect(byStudent.get('s2')).toMatchObject({ status: AllocationStatus.ALLOCATED, internshipId: 'X', score: 0.8, preferenceRank: 1 });
      expect(byStudent.get('s3')).toMatchObject({ status: AllocationStatus.UNALLOCATED, reason: 'Ranking failed: ML timeout' });
      expect(byStudent.get('s4')).toMatchObject({ status: AllocationStatus.UNALLOCATED });
      expect(byStudent.get('s4')?.reason).toContain('No eligible internship');
      expect(mgr.delete).toHaveBeenCalledWith(Allocation, { roundId: 'round-1' }); // retry-safe
    });

    it('stores a summary and completes the round only if it is still running', async () => {
      const summary = await service.runRound('round-1');

      expect(summary).toMatchObject({
        studentsConsidered: 4,
        allocatedStudents: 2,
        unallocatedStudents: 2,
        failedStudents: 1,
        studentsWithoutCandidates: 1,
        seatsAvailable: 2,
        averageScore: 0.65,
        averagePreferenceRank: 1.5,
        firstPreferenceCount: 1,
        underrepresentedStudents: 1,
        underrepresentedAllocated: 1,
      });
      expect(mgr.update).toHaveBeenCalledWith(
        AllocationRound,
        { id: 'round-1', status: AllocationRoundStatus.RUNNING },
        expect.objectContaining({ status: AllocationRoundStatus.COMPLETED, summary }),
      );
    });

    it('subtracts held seats from capacity', async () => {
      internships.findByIds.mockResolvedValue([internship('X', 2), internship('Y', 1)]);
      queries.heldSeats.mockResolvedValue(new Map([['X', 1], ['Y', 1]]));
      ranked = [
        { student: student('s1'), result: ml('s1', [['X', 0.9]]) },
        { student: student('s2'), result: ml('s2', [['X', 0.8]]) },
      ];
      const summary = await service.runRound('round-1');
      expect(matching.rankAndPersist.mock.calls[0][1].map((i: Internship) => i.id)).toEqual(['X']);
      expect(summary).toMatchObject({ seatsAvailable: 1, allocatedStudents: 1 });
    });

    it('skips a round that is no longer pending', async () => {
      rounds.update.mockResolvedValueOnce({ affected: 0 });
      expect(await service.runRound('round-1')).toBeNull();
      expect(matching.rankAndPersist).not.toHaveBeenCalled();
    });

    it('discards results if the round was cancelled while running', async () => {
      mgr.update.mockResolvedValue({ affected: 0 });
      expect(await service.runRound('round-1')).toBeNull();
      expect(mgr.insert).not.toHaveBeenCalled();
    });

    it('throws (so BullMQ retries) when every student failed to rank', async () => {
      ranked = [
        { student: student('s1'), error: 'ML down' },
        { student: student('s2'), error: 'ML down' },
      ];
      await expect(service.runRound('round-1')).rejects.toThrow('All 2 students failed to rank');
    });

    it('fails without retrying when no internship has a seat any more', async () => {
      internships.findByIds.mockResolvedValue([internship('X', 1, { isActive: false })]);
      await expect(service.runRound('round-1')).rejects.toBeInstanceOf(UnrecoverableError);
    });
  });

  // --------------------------------------------------------------------------
  describe('cancelRound', () => {
    it('cancels and removes the queued job', async () => {
      rounds.update.mockResolvedValue({ affected: 1 });
      rounds.findOne.mockResolvedValue({ id: 'round-1', status: AllocationRoundStatus.CANCELLED });
      await service.cancelRound('round-1');
      expect(queue.remove).toHaveBeenCalledWith('round-1');
    });

    it('refuses to cancel a published round', async () => {
      rounds.update.mockResolvedValue({ affected: 0 });
      rounds.findOne.mockResolvedValue({ id: 'round-1', status: AllocationRoundStatus.PUBLISHED });
      await expect(service.cancelRound('round-1')).rejects.toThrow('A PUBLISHED round cannot be cancelled');
    });
  });

  // --------------------------------------------------------------------------
  describe('publishRound', () => {
    const alloc = (id: string, studentId: string, internshipId: string | undefined, score: number) =>
      ({ id, roundId: 'round-1', studentId, internshipId, score, status: AllocationStatus.ALLOCATED }) as Allocation;

    beforeEach(() => {
      mgr.findOne.mockResolvedValue({ id: 'round-1', status: AllocationRoundStatus.COMPLETED });
      mgr.findOneOrFail.mockResolvedValue({ id: 'round-1', status: AllocationRoundStatus.PUBLISHED });
    });

    it('only publishes COMPLETED rounds', async () => {
      mgr.findOne.mockResolvedValue({ id: 'round-1', status: AllocationRoundStatus.RUNNING });
      await expect(service.publishRound(adminP, 'round-1')).rejects.toBeInstanceOf(BadRequestException);
      expect(applications.applyAllocations).not.toHaveBeenCalled();
    });

    it('re-checks seats, publishes what still fits and skips the rest with reasons', async () => {
      mgr.find
        .mockResolvedValueOnce([
          alloc('a1', 's1', 'X', 0.9),
          alloc('a2', 's2', 'X', 0.7), // X has one free seat left now: lower score loses it
          alloc('a3', 's3', 'Y', 0.6), // Y closed since the run
          alloc('a4', 's4', undefined, 0.5), // internship deleted since the run
        ])
        .mockResolvedValueOnce([
          internship('X', 2, { filledPositions: 1 }),
          internship('Y', 1, { isActive: false }),
        ]);
      applications.applyAllocations.mockResolvedValue(new Map([['s1', { applicationId: 'app-1' }]]));

      await service.publishRound(adminP, 'round-1');

      expect(applications.applyAllocations).toHaveBeenCalledWith(mgr, 'round-1', [{ studentId: 's1', internshipId: 'X' }]);
      expect(mgr.query).toHaveBeenCalledWith(expect.stringContaining('UPDATE allocations'), [
        ['a1'],
        'round-1',
        AllocationStatus.PUBLISHED,
      ]);
      const skipUpdates = mgr.update.mock.calls.filter(([entity]) => entity === Allocation);
      const reasons = skipUpdates.map(([, , patch]) => patch.reason);
      expect(reasons).toEqual(
        expect.arrayContaining([
          expect.stringContaining('filled up'),
          expect.stringContaining('closed'),
          expect.stringContaining('removed'),
        ]),
      );
      expect(mgr.update).toHaveBeenCalledWith(
        AllocationRound,
        'round-1',
        expect.objectContaining({
          status: AllocationRoundStatus.PUBLISHED,
          publishedBy: adminP.id,
          publishedCount: 1,
          skippedCount: 3,
        }),
      );
    });

    it('records skips reported by the applications service', async () => {
      mgr.find.mockResolvedValueOnce([alloc('a1', 's1', 'X', 0.9)]).mockResolvedValueOnce([internship('X')]);
      applications.applyAllocations.mockResolvedValue(
        new Map([['s1', { skipReason: 'Student accepted another internship after the round ran' }]]),
      );
      await service.publishRound(adminP, 'round-1');
      expect(mgr.query).not.toHaveBeenCalled();
      expect(mgr.update).toHaveBeenCalledWith(
        AllocationRound,
        'round-1',
        expect.objectContaining({ publishedCount: 0, skippedCount: 1 }),
      );
    });
  });

  // --------------------------------------------------------------------------
  it('students only see their own published allocations', async () => {
    students.requireOwnProfile.mockResolvedValue({ id: 'own' });
    allocations.find.mockResolvedValue([]);
    await service.myAllocations(studentP);
    expect(allocations.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { studentId: 'own', status: AllocationStatus.PUBLISHED } }),
    );
  });
});
