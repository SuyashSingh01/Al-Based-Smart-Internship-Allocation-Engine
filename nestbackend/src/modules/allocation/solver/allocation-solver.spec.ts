import { CandidatePair, solveAllocation } from './allocation-solver';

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

/** Try every assignment (each student: unplaced or one of their candidates). */
function bruteForce(pairs: CandidatePair[], cap: ReadonlyMap<string, number>) {
  const byStudent = new Map<string, CandidatePair[]>();
  for (const p of pairs) byStudent.set(p.studentId, [...(byStudent.get(p.studentId) ?? []), p]);
  const students = [...byStudent.keys()];
  const used = new Map<string, number>();
  let best = { placed: 0, total: 0 };

  const visit = (k: number, placed: number, total: number) => {
    if (k === students.length) {
      if (placed > best.placed || (placed === best.placed && total > best.total + 1e-12)) {
        best = { placed, total };
      }
      return;
    }
    visit(k + 1, placed, total);
    for (const p of byStudent.get(students[k])!) {
      const n = used.get(p.internshipId) ?? 0;
      if (n >= (cap.get(p.internshipId) ?? 0)) continue;
      used.set(p.internshipId, n + 1);
      visit(k + 1, placed + 1, total + p.score);
      used.set(p.internshipId, n);
    }
  };
  visit(0, 0, 0);
  return best;
}
