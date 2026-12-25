import { CandidatePair, GroupMinimums, solveAllocation } from './allocation-solver';

const pair = (studentId: string, internshipId: string, score: number): CandidatePair => ({
  studentId,
  internshipId,
  score,
});
const seats = (entries: Record<string, number>) => new Map(Object.entries(entries));

describe('solveAllocation', () => {
  it('gives a contested seat to the higher-scoring student', () => {
    const { assignments } = solveAllocation([pair('a', 'X', 0.4), pair('b', 'X', 0.9)], seats({ X: 1 }));
    expect([...assignments]).toEqual([['b', 'X']]);
  });

  it('lets a later student bump an earlier, weaker one (order does not matter)', () => {
    // "a" is processed first and takes X; "b" scores higher and only fits X.
    const { assignments, totalScore } = solveAllocation(
      [pair('a', 'X', 0.1), pair('b', 'X', 0.9)],
      seats({ X: 1 }),
    );
    expect(assignments.get('b')).toBe('X');
    expect(assignments.has('a')).toBe(false);
    expect(totalScore).toBeCloseTo(0.9);
  });

  it('prefers placing more students over a higher total score', () => {
    // Max score alone would give a→X (0.9) and leave b unplaced.
    const { assignments } = solveAllocation(
      [pair('a', 'X', 0.9), pair('a', 'Y', 0.4), pair('b', 'X', 0.5)],
      seats({ X: 1, Y: 1 }),
    );
    expect(Object.fromEntries(assignments)).toEqual({ a: 'Y', b: 'X' });
  });

  it('respects internship capacity', () => {
    const { assignments } = solveAllocation(
      [pair('a', 'X', 0.9), pair('b', 'X', 0.8), pair('c', 'X', 0.7)],
      seats({ X: 2 }),
    );
    expect(Object.fromEntries(assignments)).toEqual({ a: 'X', b: 'X' });
  });

  it('ignores internships with no seats and unknown internships', () => {
    const { assignments } = solveAllocation(
      [pair('a', 'FULL', 0.99), pair('a', 'GHOST', 0.98), pair('a', 'Y', 0.5)],
      seats({ FULL: 0, Y: 1 }),
    );
    expect(Object.fromEntries(assignments)).toEqual({ a: 'Y' });
  });

  it('keeps the best score when a pair is listed twice', () => {
    const { totalScore } = solveAllocation([pair('a', 'X', 0.2), pair('a', 'X', 0.7)], seats({ X: 1 }));
    expect(totalScore).toBeCloseTo(0.7);
  });

  it('handles empty input', () => {
    expect(solveAllocation([], seats({ X: 3 }))).toEqual({ assignments: new Map(), totalScore: 0 });
  });

  it('returns the same assignment regardless of input order', () => {
    const rng = mulberry32(7);
    const instance = randomInstance(rng, 30, 8, 5);
    const a = solveAllocation(instance.pairs, instance.seats);
    const b = solveAllocation(shuffle([...instance.pairs], rng), instance.seats);
    expect([...b.assignments].sort()).toEqual([...a.assignments].sort());
  });

  it('matches exhaustive search on random small instances', () => {
    const rng = mulberry32(42);
    for (let trial = 0; trial < 300; trial++) {
      const students = 1 + Math.floor(rng() * 6);
      const internships = 1 + Math.floor(rng() * 4);
      const { pairs, seats: cap } = randomInstance(rng, students, internships, 3);

      const got = solveAllocation(pairs, cap);
      const want = bruteForce(pairs, cap);

      // The solution must be feasible…
      const used = new Map<string, number>();
      for (const [s, i] of got.assignments) {
        expect(pairs.some((p) => p.studentId === s && p.internshipId === i)).toBe(true);
        used.set(i, (used.get(i) ?? 0) + 1);
      }
      for (const [i, n] of used) expect(n).toBeLessThanOrEqual(cap.get(i)!);

      // …and optimal: same number placed, same total score.
      expect(got.assignments.size).toBe(want.placed);
      expect(got.totalScore).toBeCloseTo(want.total, 9);
    }
  });

  describe('group minimums (quotas)', () => {
    const quota = (groupOf: Record<string, string>, minimum: Record<string, number>): GroupMinimums => ({
      groupOf: new Map(Object.entries(groupOf)),
      minimum: new Map(Object.entries(minimum)),
    });

    it('gives a reserved seat to the group even over a higher score', () => {
      const pairs = [pair('a', 'X', 0.9), pair('b', 'X', 0.6)];
      expect(solveAllocation(pairs, seats({ X: 1 })).assignments.get('a')).toBe('X');
      const withQuota = solveAllocation(pairs, seats({ X: 1 }), quota({ b: 'SC' }, { SC: 1 }));
      expect(Object.fromEntries(withQuota.assignments)).toEqual({ b: 'X' });
    });

    it('only uses the quota up to the minimum, then goes back to score order', () => {
      const pairs = [pair('a', 'X', 0.9), pair('b', 'X', 0.6), pair('c', 'X', 0.5), pair('d', 'X', 0.8)];
      const { assignments } = solveAllocation(pairs, seats({ X: 2 }), quota({ b: 'SC', c: 'SC' }, { SC: 1 }));
      // One SC seat (b, the better SC student), the other seat by score (a).
      expect([...assignments.keys()].sort()).toEqual(['a', 'b']);
    });

    it('never leaves a seat empty to protect a quota it cannot meet', () => {
      const pairs = [pair('a', 'X', 0.9), pair('b', 'FULL', 0.9)];
      const { assignments } = solveAllocation(pairs, seats({ X: 1, FULL: 0 }), quota({ b: 'SC' }, { SC: 1 }));
      expect(Object.fromEntries(assignments)).toEqual({ a: 'X' });
    });

    it('never places fewer students because of a quota', () => {
      // Seating the SC student on X would strand c, whose only option is X; Y keeps both placed.
      const pairs = [pair('b', 'X', 0.4), pair('b', 'Y', 0.35), pair('c', 'X', 0.9), pair('a', 'Y', 0.8)];
      const { assignments } = solveAllocation(pairs, seats({ X: 1, Y: 1 }), quota({ b: 'SC' }, { SC: 1 }));
      expect(assignments.size).toBe(2);
      expect(assignments.get('b')).toBe('Y'); // quota met without losing a placement
      expect(assignments.get('c')).toBe('X');
    });

    it('matches exhaustive search: most placed, then smallest shortfall, then best score', () => {
      const rng = mulberry32(2027);
      for (let trial = 0; trial < 300; trial++) {
        const students = 1 + Math.floor(rng() * 6);
        const internships = 1 + Math.floor(rng() * 4);
        const { pairs, seats: cap } = randomInstance(rng, students, internships, 3);
        const groupOf: Record<string, string> = {};
        for (let s = 0; s < students; s++) {
          const r = rng();
          if (r < 0.35) groupOf[`s${s}`] = 'A';
          else if (r < 0.6) groupOf[`s${s}`] = 'B';
        }
        const groups = quota(groupOf, { A: Math.floor(rng() * 4), B: Math.floor(rng() * 3) });

        const got = solveAllocation(pairs, cap, groups);
        const want = bruteForce(pairs, cap, groups);

        expect(got.assignments.size).toBe(want.placed);
        expect(shortfall(got.assignments, pairs, groups)).toBe(want.shortfall);
        expect(got.totalScore).toBeCloseTo(want.total, 9);
      }
    });
  });
});

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

/** Deterministic PRNG so failures are reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Scores are multiples of 0.05 so ties (the tricky case) happen often. */
function randomInstance(rng: () => number, students: number, internships: number, maxSeats: number) {
  const pairs: CandidatePair[] = [];
  const cap = new Map<string, number>();
  for (let i = 0; i < internships; i++) cap.set(`i${i}`, Math.floor(rng() * (maxSeats + 1)));
  for (let s = 0; s < students; s++) {
    for (let i = 0; i < internships; i++) {
      if (rng() < 0.6) pairs.push(pair(`s${s}`, `i${i}`, Math.round(rng() * 20) / 20));
    }
  }
  return { pairs, seats: cap };
}

/**
 * Placements a group is short of its minimum. Counted over the students that
 * appear in `pairs`; any constant offset versus the solver's own count cancels
 * out when comparing optima.
 */
function shortfall(assignments: ReadonlyMap<string, string>, pairs: CandidatePair[], groups?: GroupMinimums): number {
  if (!groups) return 0;
  const students = new Set(pairs.map((p) => p.studentId));
  let total = 0;
  for (const [group, min] of groups.minimum) {
    const members = [...students].filter((s) => groups.groupOf.get(s) === group);
    const placed = members.filter((s) => assignments.has(s)).length;
    total += Math.max(0, Math.min(min, members.length) - placed);
  }
  return total;
}

/** Try every assignment (each student: unplaced or one of their candidates); rank lexicographically. */
function bruteForce(pairs: CandidatePair[], cap: ReadonlyMap<string, number>, groups?: GroupMinimums) {
  const byStudent = new Map<string, CandidatePair[]>();
  for (const p of pairs) byStudent.set(p.studentId, [...(byStudent.get(p.studentId) ?? []), p]);
  const students = [...byStudent.keys()];
  const used = new Map<string, number>();
  const chosen = new Map<string, string>();
  let best = { placed: 0, shortfall: Infinity, total: 0 };

  const better = (c: typeof best) =>
    c.placed !== best.placed
      ? c.placed > best.placed
      : c.shortfall !== best.shortfall
        ? c.shortfall < best.shortfall
        : c.total > best.total + 1e-12;

  const visit = (k: number, total: number) => {
    if (k === students.length) {
      const candidate = { placed: chosen.size, shortfall: shortfall(chosen, pairs, groups), total };
      if (better(candidate)) best = candidate;
      return;
    }
    visit(k + 1, total);
    for (const p of byStudent.get(students[k])!) {
      const n = used.get(p.internshipId) ?? 0;
      if (n >= (cap.get(p.internshipId) ?? 0)) continue;
      used.set(p.internshipId, n + 1);
      chosen.set(p.studentId, p.internshipId);
      visit(k + 1, total + p.score);
      chosen.delete(p.studentId);
      used.set(p.internshipId, n);
    }
  };
  visit(0, 0);
  return best;
}
