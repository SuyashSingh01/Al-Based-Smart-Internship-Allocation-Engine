/**
 * Capacity-constrained assignment of students to internship seats.
 *
 * Objective, in priority order:
 *   1. place as many students as possible;
 *   2. meet group minimums (reservation quotas) as far as possible;
 *   3. maximise the total match score.
 *
 * Goals 1 and 2 never conflict: students who can all be seated together can
 * always be extended to a maximum placement (seatable sets form a matroid).
 * So quotas change *who* is placed, never *how many*.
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
 * Group minimums: a student in a reserved group g leaves through g's exit node
 * instead of going straight to the sink. With n members and a minimum of L,
 * the first n − L exits are free and each one beyond that costs SHORTFALL
 * (also larger than any score difference). So every exit beyond n − L means
 * one placement short of the minimum, and the solver avoids it whenever seats allow.
 *
 *   student(g) ──(1, UNPLACED)──► exit_g ──(n − L, 0)──────────► sink
 *                                       └──(L, SHORTFALL)───────► sink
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

/**
 * Minimum placements per group (reservation quotas). Groups must not overlap:
 * each student belongs to at most one. Minimums are soft: met whenever enough
 * of the group's students can be placed, never by leaving anyone else unplaced.
 */
export interface GroupMinimums {
  /** Group of each student. Students not listed belong to no reserved group. */
  groupOf: ReadonlyMap<string, string>;
  /** Minimum number of placements wanted per group. */
  minimum: ReadonlyMap<string, number>;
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
  groups?: GroupMinimums,
): AllocationSolution {
  const usable = normalisePairs(pairs, seats);
  if (!usable.length) return { assignments: new Map(), totalScore: 0 };

  const network = buildNetwork(usable, seats, groups);
  // Add students one at a time along cheapest augmenting paths.
  const search = new ShortestPathSearch(network.graph);
  for (let u = 0; u < network.studentCount; u++) search.augment(u, network.sink);

  return readSolution(network);
}

// ----------------------------------------------------------------------------
// Building and reading the network
// ----------------------------------------------------------------------------

interface FlowNetwork {
  graph: ResidualGraph;
  sink: number;
  /** Students are nodes 0 … studentCount − 1. */
  studentCount: number;
  pairEdges: Array<{ edge: number; pair: CandidatePair }>;
}

/** Pairs whose internship has seats and whose score is a number, best score per pair, in a stable order. */
function normalisePairs(pairs: readonly CandidatePair[], seats: ReadonlyMap<string, number>): CandidatePair[] {
  const best = new Map<string, CandidatePair>();
  for (const p of pairs) {
    if ((seats.get(p.internshipId) ?? 0) <= 0 || !Number.isFinite(p.score)) continue;
    const key = `${p.studentId}\u0000${p.internshipId}`;
    const prev = best.get(key);
    if (!prev || p.score > prev.score) best.set(key, p);
  }
  return [...best.values()].sort(
    (a, b) => cmp(a.studentId, b.studentId) || b.score - a.score || cmp(a.internshipId, b.internshipId),
  );
}

/**
 * The network from the header. Node layout:
 * [students] [internships] [sink] [one exit node per reserved group].
 */
function buildNetwork(
  usable: CandidatePair[],
  seats: ReadonlyMap<string, number>,
  groups?: GroupMinimums,
): FlowNetwork {
  const studentIds = unique(usable.map((p) => p.studentId));
  const internshipIds = unique(usable.map((p) => p.internshipId));
  const studentCount = studentIds.length;
  const studentIndex = indexBy(studentIds, 0);
  const internshipIndex = indexBy(internshipIds, studentCount);
  const sink = studentCount + internshipIds.length;
  const exits = groupExits(studentIds, groups, sink + 1);

  // Any real assignment costs at most SCALE per student, so both of these beat
  // any possible gain in total score. Placements and quotas never trade off
  // against each other (see the header), so they can share a magnitude.
  const unplacedCost = studentCount * SCORE_SCALE + 1;
  const shortfallCost = studentCount * SCORE_SCALE + 1;

  const graph = new ResidualGraph(sink + 1 + exits.length);
  const pairEdges = usable.map((pair) => ({
    pair,
    edge: graph.addEdge(studentIndex.get(pair.studentId)!, internshipIndex.get(pair.internshipId)!, 1, matchCost(pair.score)),
  }));
  for (const [id, node] of internshipIndex) graph.addEdge(node, sink, seats.get(id)!, 0);
  studentIds.forEach((id, u) => {
    const exit = exits.find((x) => x.studentIds.has(id));
    graph.addEdge(u, exit?.node ?? sink, 1, unplacedCost);
  });
  for (const { node, studentIds: members, target } of exits) {
    if (members.size > target) graph.addEdge(node, sink, members.size - target, 0);
    if (target > 0) graph.addEdge(node, sink, target, shortfallCost);
  }
  return { graph, sink, studentCount, pairEdges };
}

interface GroupExit {
  node: number;
  studentIds: Set<string>;
  /** The group's minimum, capped at its number of students here. */
  target: number;
}

/** One exit node per reserved group (minimum > 0) that has students in this problem. */
function groupExits(studentIds: string[], groups: GroupMinimums | undefined, firstNode: number): GroupExit[] {
  if (!groups) return [];
  const byGroup = new Map<string, Set<string>>();
  for (const id of studentIds) {
    const group = groups.groupOf.get(id);
    if (group === undefined || (groups.minimum.get(group) ?? 0) <= 0) continue;
    byGroup.set(group, (byGroup.get(group) ?? new Set()).add(id));
  }
  return [...byGroup.keys()].sort(cmp).map((group, i) => {
    const members = byGroup.get(group)!;
    return { node: firstNode + i, studentIds: members, target: Math.min(members.size, Math.floor(groups.minimum.get(group)!)) };
  });
}

/** Cost of a placement: 0 for a perfect match, SCALE for a zero score. */
function matchCost(score: number): number {
  return SCORE_SCALE - Math.round(Math.min(1, Math.max(0, score)) * SCORE_SCALE);
}

function readSolution({ graph, pairEdges }: FlowNetwork): AllocationSolution {
  const assignments = new Map<string, string>();
  let totalScore = 0;
  for (const { edge, pair } of pairEdges) {
    if (graph.flowOn(edge) > 0) {
      assignments.set(pair.studentId, pair.internshipId);
      totalScore += pair.score;
    }
  }
  return { assignments, totalScore };
}

function indexBy(ids: string[], offset: number): Map<string, number> {
  return new Map(ids.map((id, i) => [id, offset + i]));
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
