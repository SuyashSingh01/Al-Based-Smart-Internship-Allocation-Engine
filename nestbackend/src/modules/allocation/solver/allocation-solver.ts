/**
 * Capacity-constrained assignment of students to internship seats.
 *
 * Objective, in priority order:
 *   1. place as many students as possible;
 *   2. among assignments that do, maximise the total match score.
 *
 * Only candidate pairs are allowed (the ML service's eligible, above-threshold,
 * top-K internships for each student), so maximising placements never puts a
 * student into an internship they were not matched to.
 *
 * ## Method
 *
 * Exact min-cost flow, solved Hungarian-style: students are added one at a
 * time, each along the cheapest augmenting path in the residual graph
 * (Dijkstra on reduced costs, stopped as soon as the sink is reached).
 *
 *   student ──(cap 1, cost SCALE − score)──► internship ──(cap seats, 0)──► sink
 *   student ──(cap 1, cost UNPLACED)──────────────────────────────────────► sink
 *
 * The direct student → sink edge is a private "unplaced" option whose cost is
 * larger than any possible difference in total score. That makes every
 * student routable (so the incremental method stays exact), and it lets a
 * later, better-scoring student bump an earlier one to "unplaced" when only
 * one of them can have the seat. Minimum total cost therefore means: fewest
 * unplaced students first, then highest total score.
 *
 * Each search only explores nodes cheaper than the path it finds, so a student
 * whose top choice still has a free seat costs O(K). The worst case is a
 * saturated pool, where unplaced students explore their connected component.
 */

/** One allowed (student, internship) pairing and its match score in [0, 1]. */
export interface CandidatePair {
  studentId: string;
  internshipId: string;
  score: number;
}

export interface AllocationSolution {
  /** studentId → internshipId for every placed student. */
  assignments: Map<string, string>;
  /** Sum of the scores of all placements. */
  totalScore: number;
}

/** Scores are compared at 4-decimal resolution, the precision the ML service returns. */
const SCORE_SCALE = 10_000;

export function solveAllocation(
  pairs: readonly CandidatePair[],
  seats: ReadonlyMap<string, number>,
): AllocationSolution {
  // ---- Normalise input: keep usable pairs, best score per pair, stable order ----
  const best = new Map<string, CandidatePair>();
  for (const p of pairs) {
    if ((seats.get(p.internshipId) ?? 0) <= 0 || !Number.isFinite(p.score)) continue;
    const key = `${p.studentId}\u0000${p.internshipId}`;
    const prev = best.get(key);
    if (!prev || p.score > prev.score) best.set(key, p);
  }
  const usable = [...best.values()].sort(
    (a, b) => cmp(a.studentId, b.studentId) || b.score - a.score || cmp(a.internshipId, b.internshipId),
  );

  const studentIds = unique(usable.map((p) => p.studentId));
  const internshipIds = unique(usable.map((p) => p.internshipId));
  if (!studentIds.length) return { assignments: new Map(), totalScore: 0 };

  const S = studentIds.length;
  const studentIndex = new Map(studentIds.map((id, i) => [id, i]));
  const internshipIndex = new Map(internshipIds.map((id, i) => [id, S + i]));
  const sink = S + internshipIds.length;

  // Any real assignment costs at most SCALE per student, so this beats any
  // possible gain in total score: one more placement always wins.
  const UNPLACED_COST = S * SCORE_SCALE + 1;

  const g = new ResidualGraph(sink + 1);
  const pairEdges: Array<{ edge: number; pair: CandidatePair }> = [];
  for (const p of usable) {
    const u = studentIndex.get(p.studentId)!;
    const v = internshipIndex.get(p.internshipId)!;
    const score = Math.min(1, Math.max(0, p.score));
    pairEdges.push({ edge: g.addEdge(u, v, 1, SCORE_SCALE - Math.round(score * SCORE_SCALE)), pair: p });
  }
  for (const [id, v] of internshipIndex) g.addEdge(v, sink, seats.get(id)!, 0);
  for (let u = 0; u < S; u++) g.addEdge(u, sink, 1, UNPLACED_COST);

  // ---- Add students one at a time along cheapest augmenting paths ----
  const search = new ShortestPathSearch(g);
  for (let u = 0; u < S; u++) search.augment(u, sink);

  const assignments = new Map<string, string>();
  let totalScore = 0;
  for (const { edge, pair } of pairEdges) {
    if (g.flowOn(edge) > 0) {
      assignments.set(pair.studentId, pair.internshipId);
      totalScore += pair.score;
    }
  }
  return { assignments, totalScore };
}

// ----------------------------------------------------------------------------
// Internals
// ----------------------------------------------------------------------------

/** Adjacency-list residual graph. Edge `e` and its reverse are `e` and `e ^ 1`. */
class ResidualGraph {
  readonly head: Int32Array;
  readonly to: number[] = [];
  readonly next: number[] = [];
  readonly cap: number[] = [];
  readonly cost: number[] = [];

  constructor(readonly size: number) {
    this.head = new Int32Array(size).fill(-1);
  }

  addEdge(u: number, v: number, capacity: number, cost: number): number {
    const id = this.to.length;
    this.push(u, v, capacity, cost);
    this.push(v, u, 0, -cost);
    return id;
  }

  flowOn(edge: number): number {
    return this.cap[edge ^ 1];
  }

  private push(u: number, v: number, capacity: number, cost: number): void {
    this.to.push(v);
    this.cap.push(capacity);
    this.cost.push(cost);
    this.next.push(this.head[u]);
    this.head[u] = this.to.length - 1;
  }
}

/**
 * Dijkstra on reduced costs with node potentials (Johnson), stopped early at
 * the target. Potentials start at 0, which is feasible because every original
 * cost is non-negative. Per-search state is reset only for nodes the search
 * touched, so a short search stays cheap.
 */
class ShortestPathSearch {
  private readonly potential: Float64Array;
  private readonly dist: Float64Array;
  private readonly via: Int32Array;
  private readonly settled: Uint8Array;
  private readonly heap = new MinHeap();
  private touched: number[] = [];
  private settledOrder: number[] = [];

  constructor(private readonly g: ResidualGraph) {
    this.potential = new Float64Array(g.size);
    this.dist = new Float64Array(g.size).fill(Infinity);
    this.via = new Int32Array(g.size).fill(-1);
    this.settled = new Uint8Array(g.size);
  }

  /** Push one unit of flow from `source` to `target` along the cheapest path. */
  augment(source: number, target: number): boolean {
    const { g, potential, dist, via, settled, heap } = this;
    this.reach(source, 0, -1);

    let targetDist = Infinity;
    while (heap.size > 0) {
      const [d, u] = heap.pop();
      if (settled[u] || d > dist[u]) continue;
      settled[u] = 1;
      this.settledOrder.push(u);
      if (u === target) {
        targetDist = d;
        break;
      }
      for (let e = g.head[u]; e !== -1; e = g.next[e]) {
        if (g.cap[e] <= 0) continue;
        const v = g.to[e];
        if (settled[v]) continue;
        const nd = d + g.cost[e] + potential[u] - potential[v];
        if (nd < dist[v]) this.reach(v, nd, e);
      }
    }

    const found = targetDist !== Infinity;
    if (found) {
      // Keep reduced costs non-negative: shift settled nodes by (dist − targetDist).
      for (const u of this.settledOrder) potential[u] += dist[u] - targetDist;
      for (let v = target; v !== source; v = g.to[via[v] ^ 1]) {
        g.cap[via[v]] -= 1;
        g.cap[via[v] ^ 1] += 1;
      }
    }

    for (const u of this.touched) {
      dist[u] = Infinity;
      via[u] = -1;
      settled[u] = 0;
    }
    this.touched = [];
    this.settledOrder = [];
    heap.clear();
    return found;
  }

  private reach(v: number, d: number, edge: number): void {
    if (this.dist[v] === Infinity) this.touched.push(v);
    this.dist[v] = d;
    this.via[v] = edge;
    this.heap.push(d, v);
  }
}

/** Binary min-heap of (priority, node) with lazy deletion. */
class MinHeap {
  private keys: number[] = [];
  private vals: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  clear(): void {
    this.keys.length = 0;
    this.vals.length = 0;
  }

  push(key: number, val: number): void {
    const { keys, vals } = this;
    let i = keys.length;
    keys.push(key);
    vals.push(val);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (keys[parent] <= key) break;
      keys[i] = keys[parent];
      vals[i] = vals[parent];
      i = parent;
    }
    keys[i] = key;
    vals[i] = val;
  }

  pop(): [number, number] {
    const { keys, vals } = this;
    const top: [number, number] = [keys[0], vals[0]];
    const lastKey = keys.pop()!;
    const lastVal = vals.pop()!;
    const n = keys.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const c = r < n && keys[r] < keys[l] ? r : l;
        if (keys[c] >= lastKey) break;
        keys[i] = keys[c];
        vals[i] = vals[c];
        i = c;
      }
      keys[i] = lastKey;
      vals[i] = lastVal;
    }
    return top;
  }
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)].sort(cmp);
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
