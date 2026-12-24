import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Student } from '../students/entities/student.entity';
import { Application, ApplicationStatus } from '../applications/entities/application.entity';

/**
 * Who and what is free to allocate.
 *
 * A seat is *taken* by an ACCEPTED application (counted in
 * `Internship.filledPositions`) and *held* by an application that a published
 * round put in MATCHED and that nobody has decided on yet. Held seats are not
 * offered again, and a student holding one is not allocated again, until the
 * company accepts or rejects it or the student withdraws.
 */
@Injectable()
export class AllocationQueries {
  constructor(private readonly dataSource: DataSource) {}

  /** Students who are neither placed nor holding a seat, oldest profile first. */
  async findAllocatableStudentIds(limit: number, onlyIds?: string[]): Promise<string[]> {
    const qb = this.dataSource
      .getRepository(Student)
      .createQueryBuilder('s')
      .select('s.id', 'id')
      .where(
        `NOT EXISTS (
           SELECT 1 FROM applications a
            WHERE a."studentId" = s.id
              AND (a.status = :accepted OR (a.status = :matched AND a."allocationRoundId" IS NOT NULL)))`,
        { accepted: ApplicationStatus.ACCEPTED, matched: ApplicationStatus.MATCHED },
      )
      .orderBy('s.createdAt', 'ASC')
      .limit(limit);
    if (onlyIds) qb.andWhere('s.id IN (:...ids)', { ids: onlyIds });
    const rows = await qb.getRawMany<{ id: string }>();
    return rows.map((r) => r.id);
  }

  /** Seats held per internship by published allocations still awaiting a decision. */
  async heldSeats(
    internshipIds: string[],
    manager: EntityManager = this.dataSource.manager,
  ): Promise<Map<string, number>> {
    if (!internshipIds.length) return new Map();
    const rows = await manager
      .getRepository(Application)
      .createQueryBuilder('a')
      .select('a.internshipId', 'internshipId')
      .addSelect('COUNT(*)', 'count')
      .where('a.status = :matched', { matched: ApplicationStatus.MATCHED })
      .andWhere('a.allocationRoundId IS NOT NULL')
      .andWhere('a.internshipId IN (:...ids)', { ids: internshipIds })
      .groupBy('a.internshipId')
      .getRawMany<{ internshipId: string; count: string }>();
    return new Map(rows.map((r) => [r.internshipId, Number(r.count)]));
  }
}
