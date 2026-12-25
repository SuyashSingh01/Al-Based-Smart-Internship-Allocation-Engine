# Smart Internship Allocation Engine — System Design Guide

> Personal presentation notes, kept out of git (listed in `.gitignore`).
> Everything here describes the code as it is. Parts that aren't built yet are marked **🔜 planned**, so you never claim something the code doesn't do.

**Status markers:** ✅ built · 🟡 partly built · 🔜 planned

---

## Contents

0. [How to use this guide](#0-how-to-use-this-guide)
1. [The pitch](#1-the-pitch)
2. [The problem](#2-the-problem)
3. [Requirements](#3-requirements)
4. [Back-of-the-envelope estimates](#4-back-of-the-envelope-estimates)
5. [High-level architecture](#5-high-level-architecture)
6. [Components: what, why, trade-offs](#6-components-what-why-trade-offs)
7. [Data model](#7-data-model)
8. [Key flows, step by step](#8-key-flows-step-by-step)
9. [Deep dive: the allocation algorithm](#9-deep-dive-the-allocation-algorithm)
10. [Correctness guarantees](#10-correctness-guarantees)
11. [Failure handling](#11-failure-handling)
12. [Scaling plan](#12-scaling-plan)
13. [Security model](#13-security-model)
14. [Decision log](#14-decision-log)
15. [What's not built yet](#15-whats-not-built-yet)
16. [Amazon Leadership Principles: stories from this project](#16-amazon-leadership-principles-stories-from-this-project)
17. [Likely questions and answers](#17-likely-questions-and-answers)
18. [Glossary](#18-glossary)
19. [Numbers cheat sheet](#19-numbers-cheat-sheet)

---

## 0. How to use this guide

| Interview moment | Use |
|---|---|
| "Tell me about a project" (2 min) | §1 pitch |
| "Walk me through the design" (whiteboard) | §2 → §3 → §4 → §5 → §6, in that order. That is the standard system design order: requirements, estimates, high-level design, components. |
| "Go deeper on X" | §8 flows, §9 algorithm, §10 correctness, §11 failures |
| "How would it scale?" | §4 and §12 |
| "What would you do differently / next?" | §14 and §15 |
| Behavioural (Leadership Principles) | §16 |
| Rapid-fire questions | §17 and §19 |

**Tip:** draw the diagram in §5 first, then explain each box by its *purpose*. Interviewers care more about *why* a box exists than about which framework it uses.

---

## 1. The pitch

### 30 seconds

> "I built the backend for an internship allocation platform modelled on India's PM Internship Scheme. Students, companies and admins use one GraphQL API. A Python ML service ranks internships for each student with semantic skill matching and eight scoring factors, including a fairness boost for under-represented students. On top of that, an allocation engine assigns real seats across the whole cohort at once. It uses an exact min-cost-flow solver that places as many students as possible, then maximises match quality. It solves 5,000 students in under a second. Long jobs run on a Redis queue with retries, and the ML calls are protected by a circuit breaker."

### 2 minutes

Add three things to the 30-second version:

1. **The hard part.** Ranking is easy. *Allocation* is hard: seats are limited, many students want the same internships, and a greedy "best score first" approach leaves students unplaced who could have been placed. (Have the example from §9.1 ready.)
2. **The architecture.** The NestJS API is the system of record (Postgres). The ML service is stateless and scales on its own. BullMQ workers run long jobs. A WebSocket pushes live progress. Each piece exists for a reason (§6).
3. **Engineering rigour.**
   - The solver was checked against brute-force search on 300 random cases.
   - 133 backend unit tests and 14 ML tests.
   - A 29-check end-to-end run on real Postgres and Redis.
   - Every state change is safe under retries and concurrency (§10).

---

## 2. The problem

**Context.** The PM Internship Scheme connects young people with internships at large companies. The government's public target is about 1 crore (10 million) internships over five years. *Check the current figure before quoting it.*

**What the system must do:** take thousands of student profiles and internship listings and produce a fair, explainable, capacity-respecting assignment of students to seats.

**Why it's hard:**

| Challenge | What it means |
|---|---|
| **Matching quality** | "Python" and "Django developer" are related even though the words differ. Plain keyword matching misses this. |
| **Limited capacity** | An internship has *N* seats. Ten students may want the same one. |
| **Global trade-offs** | Giving one student their first choice can leave another student with nothing. You have to optimise over everyone at once, not student by student. |
| **Fairness** | Policy says students from SC/ST/OBC categories and from rural or aspirational districts should get a fair chance. |
| **Explainability** | Students and auditors must see *why* someone got (or didn't get) a seat. |
| **Correctness under concurrency** | Two recruiters accepting the last seat at the same moment must not overfill it. |
| **Scale** | National scale means millions of students and long-running jobs. |

---

## 3. Requirements

### Functional

| Role | Can do | Status |
|---|---|---|
| Guest | Browse and search internships and companies; register; log in (email, Google, Meta) | ✅ |
| Student | Manage profile; get AI-ranked recommendations with explanations; apply; withdraw; see their allocation | ✅ |
| Company | Manage company profile; post, edit and close internships; review applicants with match scores; accept or reject | ✅ |
| Admin | Run batch matching; run, review, publish or cancel allocation rounds; platform statistics; user management | ✅ |
| Student | Accept or decline an offer before a deadline | 🔜 planned (A2) |
| All | Email, SMS and in-app notifications | 🔜 planned (A4) |

### Non-functional

| Quality | Target | How it's met |
|---|---|---|
| **Correctness** | No internship ever overfilled; no duplicate applications | Row locks in transactions; unique database constraints (§10) |
| **Fairness** | Under-represented students are not disadvantaged, and this can be shown | Diversity factor in scoring; **reservation quotas** inside the solver ✅; a **fairness report** per round (selection rates, four-fifths rule) ✅ |
| **Explainability** | Every score and every unplaced student has a reason | Per-factor explanations; a reason on every allocation row |
| **Availability** | An ML outage must not take down the API | Circuit breaker, retries, timeouts; ML failures only affect matching |
| **Responsiveness** | API calls return quickly even when work is heavy | Heavy work goes to a queue; the API returns a job ID immediately |
| **Security** | Least privilege; no leaked internals | Role checks + ownership checks, short-lived tokens, rate limits, error masking |
| **Observability** | Trace a request across services | Request IDs, a correlation ID passed to the ML service, OpenTelemetry, audit log |
| **Scalability** | Grow from thousands to millions | Stateless API and ML service; queue-based workers; partitioned rounds (§12) |

**Consistency vs availability (CAP).** For seats, the system chooses **consistency**: it would rather reject an "accept" than overfill an internship. For read-heavy, non-critical data (dashboard stats), it chooses **availability and speed**: those are cached for 30 seconds and may be slightly stale.

---

## 4. Back-of-the-envelope estimates

> These are **assumptions to show reasoning**, not measurements, except where marked *measured*.

**Scale assumptions (one cycle)**
- About 2 million students. This comes from 1 crore over 5 years ≈ 20 lakh a year.
- About 100,000 internships with 250,000 seats.
- About 20 candidate internships per student (K = 20).

**Storage**
- Match scores: 2M students × 20 = 40M rows. At about 0.5 KB each (including the explanation JSON) that is **about 20 GB** per cycle. That's fine for Postgres, especially if partitioned by cycle.
- Allocations: 2M rows × about 200 B ≈ **0.4 GB**.
- Applications: a few million rows; small.

**Ranking cost (the real bottleneck)**
- Assume one ML ranking call takes 150 ms (*assumed; measure the real service*).
- 2M students × 0.15 s = **300,000 CPU-seconds** in total.
- One worker running 4 calls in parallel would take about **21 hours**. Too slow.
- 100 ML pods running in parallel bring it down to about **50 minutes**.
- Conclusion: scaling means scaling the ML service horizontally and batching requests (§12).

**Solver cost (*measured*)**

| Instance | Time |
|---|---|
| 5,000 students × 20 candidates, plenty of seats | 52 ms |
| 5,000 students × 20 candidates, scarce seats and popular internships | 267 ms |
| 5,000 students × 50 candidates, scarce seats | 632 ms |

National scale means splitting rounds by state or sector, which is natural because internships are tied to a location (§12).

**API traffic**
- Peak is around application deadlines.
- Assume 2M students × 5 requests in the final 48 hours ≈ 10M requests / 172,800 s ≈ **60 requests per second on average**, perhaps **10× at peak (about 600 rps)**.
- The API is stateless, so add replicas behind a load balancer.

---

## 5. High-level architecture

```
                         ┌──────────────────────────────┐
                         │  Clients (web / mobile /     │
                         │  admin tools / partner APIs) │
                         └──────────────┬───────────────┘
                     HTTPS (GraphQL, REST) │  WebSocket (live progress)
                                           ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     NestJS API  (stateless, N replicas)                │
│                                                                        │
│  Edge:  rate limiting · input validation · auth guard · audit log      │
│                                                                        │
│  Modules:  Auth │ Users │ Students │ Companies │ Internships │         │
│            Applications │ Matching │ Allocation │ Stats │ Health       │
│                                                                        │
│  In-process BullMQ workers:  batch-matching · allocation-rounds        │
│  Socket.IO gateway (/matching):  job / round progress                  │
└──────┬───────────────────────┬──────────────────────────┬──────────────┘
       │ SQL (TypeORM)         │ Redis protocol           │ HTTP + API key
       ▼                       ▼                          ▼  (timeout, retry,
┌──────────────┐     ┌────────────────────────┐   ┌─────────────────────┐  circuit
│ PostgreSQL   │     │ Redis                  │   │ ML service (FastAPI)│  breaker)
│ system of    │     │ db0: BullMQ job queues │   │ stateless, N pods   │
│ record       │     │ db1: cache + refresh-  │   │ embeddings + ranker │
│              │     │      token store       │   │ (sentence-transf.,  │
└──────────────┘     └────────────────────────┘   │  scikit-learn)      │
                                                  └─────────────────────┘
       Traces from the API ──► OpenTelemetry collector (OTLP/HTTP)
```

**One-line purpose of each box**

| Box | Purpose |
|---|---|
| **NestJS API** | The front door and the brain. It decides who can do what, owns all business rules, and is the only thing that writes to the database. |
| **PostgreSQL** | The source of truth. Relational data, transactions, constraints and row locks keep seats correct. |
| **Redis** | Fast shared memory: job queues, a cache, and the refresh-token store. |
| **BullMQ workers** | Run long jobs (batch matching, allocation rounds) in the background, with retries. |
| **Socket.IO gateway** | Pushes live progress to admins instead of making them refresh. |
| **ML service** | Turns profiles into scores. Separate because ML lives in Python and scales differently. |
| **OpenTelemetry** | Follows one request across services so you can find slow or failing steps. |

---

## 6. Components: what, why, trade-offs

Each component uses the same template: **What**, then **Why (purpose)**, then **How**, then **Trade-off / alternative**.

### 6.1 API layer: NestJS + GraphQL ✅

- **What:** one GraphQL endpoint (`/graphql`) for all business operations, plus a few REST endpoints.
- **Why GraphQL:**
  - Three roles need very different data shapes. GraphQL lets each client ask for exactly the fields it needs, in one round trip.
  - The schema is typed and generated from code (`schema.gql`), so clients and server can't drift apart.
- **Why some REST remains:** OAuth 2.0 token endpoints, JWKS and health checks are *standards that expect REST*. Load balancers and identity libraries speak REST, not GraphQL.
- **Why NestJS:** modules, dependency injection and decorators keep a large codebase organised. Every feature is a module with its own resolver, service and entities.
- **Trade-off:** GraphQL makes HTTP caching harder (everything is a POST) and needs protection against expensive queries. Mitigated by rate limits and capped page sizes (for example `take ≤ 200`).

### 6.2 Authentication ✅

- **What:** email and password plus Google and Meta sign-in. Sessions use JWT access tokens (15 minutes) and refresh tokens (14 days).
- **Why JWT access tokens:** they are *stateless*. Any API replica checks the signature with no database lookup. That's fast and scales horizontally.
- **Why RS256 (public/private keys) instead of a shared secret:** only the auth service holds the private key. Other services verify tokens with the *public* key, published at `/.well-known/jwks.json`, so no shared secret ever has to be copied around.
- **Why refresh tokens live in Redis:** stateless tokens can't be revoked, so access tokens are kept short. Refresh tokens are stored (hashed) so logout and revocation work.
- **Refresh token rotation with reuse detection:** every refresh issues a new refresh token and invalidates the old one. If an *old* token is ever used again, someone has probably stolen it, so the whole token family is revoked. (This is the pattern Auth0 popularised.)
- **Machine-to-machine:** the OAuth 2.0 `client_credentials` grant, plus introspection (RFC 7662) and revocation (RFC 7009).
- **Passwords:** bcrypt with 12 rounds, which is deliberately slow and so resists brute force.
- **Trade-off:** a stolen access token works until it expires (at most 15 minutes). That's accepted in exchange for no per-request database lookup.

### 6.3 Authorisation: two layers ✅

- **Layer 1, role checks (RBAC):** `@Roles(ADMIN)` decides *which operations* a role may call.
- **Layer 2, ownership checks:** decides *which records* a caller may touch. A company may edit internships, but only its own. A student may read applications, but only their own.
- **Why both:** role checks alone would let any company edit every company's internships. This class of bug is called IDOR (insecure direct object reference) and is one of the most common security bugs.
- **Server-side identity:** when a student applies, the student ID comes from their token, never from the request. A company's internship is always posted under its own company, whatever the client sends.

### 6.4 Domain modules ✅

| Module | Purpose | Notable design |
|---|---|---|
| Students | Profiles: skills, CGPA, preferences, category, district | One profile per user |
| Companies | Employer profiles | Owned by a company user |
| Internships | Listings with capacity | `capacity` and `filledPositions`; can't reduce capacity below the seats already filled |
| Applications | The student ↔ internship relationship | **Explicit state machine** (below) |

**The application state machine.** Only these moves are allowed; everything else is rejected.

```
PENDING ──► MATCHED ──► ACCEPTED ──► WITHDRAWN   (gives the seat back)
   │           ├──────► REJECTED
   │           └──────► WITHDRAWN
   └──► ACCEPTED / REJECTED / WITHDRAWN
```

- **Why a state machine:** without one, bugs like "rejected, then accepted again" or "withdrawn, then matched" creep in. Writing the allowed moves down as data (`APPLICATION_TRANSITIONS`) makes the rules visible and testable.

### 6.5 Matching orchestration ✅

- **What:** `MatchingService` decides *who* is ranked against *what*, calls the ML service, and stores the scores. It does no ML itself.
- **Two paths:**
  - **Single match (synchronous):** a student clicks "find matches" and gets results in one call.
  - **Batch match (asynchronous):** an admin ranks up to 1,000 students. The call returns a job ID immediately and the work runs in a queue (§6.8).
- **Why it stores scores:** recommendations can be read later without calling ML again, and when a student applies, the score is attached to the application so recruiters see *why* the candidate fits.

**The ML client's protection stack** (outermost first):

```
circuit breaker  →  retry with exponential backoff + jitter  →  10 s timeout per attempt
```

| Layer | Purpose |
|---|---|
| **Timeout** (10 s) | A slow ML service can't hang API workers forever. |
| **Retry** (2 extra attempts, about 0.5 s then 1 s, plus random jitter) | Rides out brief network blips. Jitter stops all clients retrying at the same instant (the "thundering herd"). Only network errors, 5xx and 429 are retried; a 4xx is a caller bug and fails at once. |
| **Circuit breaker** (opens after 5 consecutive failures, for 30 s) | When ML is clearly down, fail fast with 503 instead of making everyone wait for timeouts. After 30 s it lets one test call through ("half-open"). |

### 6.6 ML service (Python / FastAPI) ✅

- **Why a separate service:**
  1. ML libraries (PyTorch, sentence-transformers, scikit-learn) live in Python.
  2. ML is CPU or GPU heavy, so it should scale **independently** of the API.
  3. A crash or memory spike in ML can't take down login or applications.
  4. Models can be redeployed without redeploying the API.
- **Stateless:** it receives a student and an internship pool and returns scores. It stores nothing, so pods can be added or removed freely.

**The 4-stage ranking pipeline** (`POST /api/v1/matching/rank`)

1. **Eligibility filter (rules).** Drop internships the student can't take: CGPA below the minimum, qualification too low, no free seats, a required language missing. *Cheap and strict.*
2. **Semantic pre-ranking.** If more than 100 internships remain, turn profile and listing text into embeddings with the `all-MiniLM-L6-v2` model and keep the 100 closest. *Cuts the expensive work down to a fixed size.*
3. **Detailed scoring on 8 factors**, each between 0 and 1:

   | Factor | Weight |
   |---|---|
   | Skills (semantic similarity + overlap) | 30% |
   | Qualification and CGPA | 20% |
   | Location | 12% |
   | Sector | 12% |
   | Field of study | 10% |
   | Diversity | 8% |
   | Certifications | 5% |
   | Languages | 3% |

   A **trained ranker** (scikit-learn `HistGradientBoostingClassifier` on 11 features) replaces the weighted sum when it is loaded. *Honest note: it was trained on **synthetic** data, so it imitates the formula rather than learning from real outcomes. Fixing that is roadmap item C1.*
4. **Final ordering:** sort by score, with diversity as a small tie-breaker.

- **Diversity factor:** starts at 0.5. Add 0.2 for SC/ST/OBC, 0.2 for a rural or aspirational district, and 0.1 for a first internship. Capped at 1.0.
- **Explainability:** every match returns a plain-text reason for each factor, for example `"languages matched 1/2"` or `"district=RURAL, first-timer"`.
- **Performance:** an in-memory LRU cache keeps up to 5,000 embeddings each for skills and text, so popular skill sets and listings aren't re-encoded.
- **Why "filter, then pre-rank, then full score" (a funnel):** this is the standard design of large recommendation systems. Cheap steps cut the pool so the expensive step runs on a bounded number of items, whatever the total pool size.

### 6.7 Allocation engine ✅ (new)

- **What:** turns rankings into actual seat assignments for a whole cohort, in "rounds".
- **Why it's separate from matching:** matching answers "what fits this student?". Allocation answers "who gets which seat, given everyone?" That is a global optimisation problem (§9).
- **Lifecycle:**

```
PENDING ──► RUNNING ──► COMPLETED ──► PUBLISHED
               └──► FAILED
PENDING / RUNNING / COMPLETED / FAILED ──► CANCELLED
```

- **Human in the loop:** results are *provisional* (`COMPLETED`) until an admin reviews and publishes them. Policy decisions affecting students should be reviewable before they take effect.
- **Seat holds:** a published allocation becomes a `MATCHED` application, and while it's undecided it *holds* its seat. Later rounds won't hand that seat, or that student, out again.
- **Re-check at publish:** if an internship closed or filled up between the run and the publish, the lowest-scoring allocations to it are skipped, each with a reason. Better to skip with an explanation than to over-promise.
- **Guardrails:**
  - only one round can be pending or running at a time;
  - at most 5,000 students and 1,000 internships per round;
  - if more are waiting, the round is *refused* rather than silently dropping anyone.
- **Reservation quotas ✅.** A round can run with a *policy* that reserves a minimum share of placements for groups. Examples: SC 15%, ST 7.5%, OBC 27%, EWS 10% by social category; or RURAL and ASPIRATIONAL by district.
  - **Immutable:** policies can't be edited, only replaced, so a round can always be explained by the exact rules it used.
  - **Enforced inside the solver**, not bolted on afterwards (§9.8).
  - **The quota changes *who* is placed, never *how many*.** An unmet quota is reported, never forced by leaving a seat empty.
- **Fairness report ✅.** Per round, broken down by social category and district type: selection rate, share of placements, and impact ratio against the best-off group. It flags groups below the **four-fifths rule** (0.8) and unmet quotas.
  - **Snapshot:** each result row stores the student's groups *as they were at run time*, so later profile edits can't rewrite history.
- **One definition of "group":** `common/fairness/student-groups.ts` defines the groups, what can be reserved, and who counts as under-represented. Scoring stats, quotas and the report all import it, so the definitions can't drift apart.

### 6.8 Asynchronous processing: BullMQ on Redis ✅

- **Why a queue:** ranking 1,000 students can take minutes. Doing it inside an HTTP request would time out, and a crash would lose the work. With a queue:
  - the API responds immediately with a job or round ID (the "202 Accepted" pattern);
  - work survives restarts, because the job is in Redis;
  - failed jobs are **retried** with exponential backoff (3 attempts);
  - concurrency is **bounded** (backpressure), so the ML service isn't flooded.
- **Two sources of truth, on purpose:**
  - **BullMQ owns *execution*:** retries, locks, which worker runs what.
  - **A Postgres row** (`MatchingJob`, `AllocationRound`) owns *state* that clients query: status, progress, results.

  This means clients never depend on BullMQ's internal retention, and the history outlives the queue.
- **Idempotent enqueue:** the BullMQ job ID equals the database row ID, so queueing the same job twice is a no-op.
- **Stalled jobs:** if a worker crashes, BullMQ notices the expired lock and hands the job to another worker. The allocation worker is written so that picking up a half-done round is safe (§10).
- **Trade-off:** workers currently run *inside* the API process. That's simple and cheap, but heavy jobs compete with API requests for the same CPU. At scale, run workers as a separate deployment using the same code (§12).

### 6.9 Real-time progress: Socket.IO ✅

- **What:** a WebSocket namespace, `/matching`. An admin subscribes to a job or round ID and receives `jobUpdate` events (RUNNING with counts, then COMPLETED or FAILED).
- **Why:** polling every second wastes requests. Push is instant and cheap.
- **Security:** the access token is checked during the WebSocket handshake. Only admins may connect.
- **Scaling note:** with several API replicas, the replica running the job may not be the one holding the socket. Fix: the Socket.IO **Redis adapter**, which shares rooms across replicas through Redis pub/sub. 🔜

### 6.10 Data layer ✅

**PostgreSQL**, because the core data is relational (students ↔ applications ↔ internships ↔ companies) and *correctness* matters:
- transactions for multi-step changes (publish, seat accounting);
- **unique constraints**: one application per (student, internship); one result per (round, student);
- **row locks** (`SELECT … FOR UPDATE`) to serialise seat changes;
- JSONB for flexible data such as score explanations and round summaries;
- indexes on the columns queries filter by: application status, internship sector, location and active flag, (student, score) for top matches, (round, status) for results.

**Redis** plays three roles, kept in separate logical databases:
- `db0`: BullMQ queues;
- `db1`: cache and the refresh-token store.

**Why not NoSQL for the core data:** seat assignment needs multi-row transactions and constraints. Postgres gives those out of the box. A NoSQL store would push that complexity into application code.

### 6.11 Caching ✅

| What | Pattern | TTL | Why |
|---|---|---|---|
| User lookups | Cache-aside, invalidated on write | 5 min | Read on every login and refresh; rarely changes |
| Admin platform stats | Cache-aside | 30 s | Expensive aggregate SQL; dashboards poll; slight staleness is fine |
| Embeddings (ML service) | In-memory LRU, 5,000 entries | until evicted | Encoding text is the slowest step in scoring |

**Cache-aside, in one line:** read the cache; on a miss, load from the database and store the result. On writes, delete the cache entry.

### 6.12 Observability ✅

| Tool | Purpose |
|---|---|
| **Request ID** on every log line | Find all log lines for one API call |
| **Correlation ID** (`X-Correlation-ID`) passed from the API to the ML service | Follow one batch job or round across both services' logs |
| **Audit log** (one JSON line per call: who, what, outcome, duration) | Accountability. Arguments are deliberately *not* logged, because they can contain passwords and personal data. |
| **OpenTelemetry tracing** (auto-instrumented HTTP, Postgres, Redis) | See where time goes inside a request |
| **Health endpoints** | `/health/liveness`: the process is up; restart it if not. `/health/readiness`: Postgres and Redis are reachable; route traffic only if so. `/health`: full report including the ML service. |

**Why liveness and readiness are separate:** if the database goes down, you want traffic *stopped* (readiness fails), not the container *restarted in a loop* (liveness would fail too). Liveness never checks dependencies.

### 6.13 Delivery: Docker and CI ✅

- **Docker Compose** runs Postgres, Redis, the ML service and the API locally with one command.
- **GitHub Actions:**
  - lint, type check, build and unit tests for the backend;
  - tests for the ML service;
  - a CodeQL security scan;
  - a pull request quality gate (Conventional Commit titles, warnings on large diffs).
- **Seed script:** demo data and the only supported way to create the first admin. Admins can't self-register.

---

## 7. Data model

```
 User 1───0..1 Student            User 1───0..1 Company (owner)
                  │                                  │ 1
                  │ 1                                │
                  ▼ *                                ▼ *
            Application *──────────────1 Internship (capacity, filledPositions, isActive)
             │  status (state machine)              ▲ 1
             │  allocationRoundId?                  │
             │ 1                                    │ *
             ▼ 0..1                                 │
            MatchScore (student, internship) ───────┘   8 factor scores + explanation (JSONB)

 AllocationPolicy (immutable: dimension + reserved shares) 1───* AllocationRound
 AllocationRound 1───* Allocation (round, student → internship?, status, score, rank, reason,
                                   snapshot of socialCategory + districtType)
 MatchingJob (batch job state, progress, result JSONB)
```

**Key constraints and why**

| Constraint | Prevents |
|---|---|
| `applications (studentId, internshipId)` unique | Applying twice to the same internship |
| `match_scores (studentId, internshipId)` unique | Duplicate scores. Re-runs *update* rows in place (upsert). |
| `allocations (roundId, studentId)` unique | Two results for one student in one round |
| Foreign keys with `ON DELETE CASCADE` / `SET NULL` | Orphan rows. If an internship is deleted, past allocations keep their row with the internship set to null. |

---

## 8. Key flows, step by step

### 8.1 Login and an authenticated request

```
Client ── login(email, password) ──► API: bcrypt.compare
                                     ├─ sign access JWT (RS256, 15 min)
                                     └─ store hashed refresh token in Redis (14 days)
Client ◄── { accessToken, refreshToken }

Client ── query + "Authorization: Bearer <JWT>" ──► API
          guard: verify signature with public key (no DB lookup)
          → role check → ownership check → run resolver
```

### 8.2 A student gets recommendations (synchronous)

```
Student ── runSingleMatch ──► API ── load own profile (from token, not from input)
                                  ── load open internships (active, free seats)
                                  ── POST /rank ──► ML: filter → pre-rank → score → order
                                  ◄── top N matches + explanations
                                  ── upsert match_scores
Student ◄── ranked list with factor scores and reasons
```

### 8.3 Apply, then the company decides (concurrency-safe)

```
Student ── createApplication ──► checks: active? not full? not a duplicate (unique index)?
                                  link the existing match score → PENDING

Company ── updateApplicationStatus(ACCEPTED) ──►
          BEGIN
            SELECT internship ... FOR UPDATE   ◄── second recruiter waits here
            if filledPositions >= capacity → "Internship is full"
            filledPositions += 1
            application.status = ACCEPTED
          COMMIT
```

### 8.4 Batch matching (asynchronous)

```
Admin ── startBatchMatch ──► API: save MatchingJob(PENDING) ─► enqueue(jobId = row id)
Admin ◄── job (PENDING), returned immediately
                 Worker: PROCESSING → rank 4 students at a time
                         one student fails → recorded, others continue
                         every student fails → throw → BullMQ retries (3×, backoff)
                         progress → DB row + WebSocket "jobUpdate"
                         COMPLETED with a summary
```

### 8.5 Allocation round, end to end

```
1 Admin ── startAllocationRound ──►
    • refuse if another round is active
    • students = not placed AND not holding a seat     (or the admin's list)
    • internships = active AND free seats > 0          (free = capacity − accepted − held)
    • save round(PENDING) with the snapshot; enqueue(jobId = round id)

2 Worker:
    • claim: UPDATE … SET RUNNING WHERE status IN (PENDING, RUNNING)
             (0 rows → the round was cancelled → stop)
    • rank every student (top K above the minimum score)
    • solve the assignment (min-cost flow, §9)
    • one transaction: UPDATE round SET COMPLETED WHERE status = RUNNING
                       (0 rows → cancelled meanwhile → discard)
                       delete old rows; insert one row per student

3 Admin reviews allocationResults (allocated / unallocated + reason)

4 Admin ── publishAllocationRound ──► one transaction:
    • lock the round row; it must be COMPLETED
    • re-check seats now; skip what no longer fits (with a reason)
    • create or move applications to MATCHED, tagged with the round
    • link match scores; mark rows PUBLISHED or SKIPPED; round → PUBLISHED
```

---

## 9. Deep dive: the allocation algorithm

### 9.1 Why "best score first" (greedy) is wrong

Two students, two internships with 1 seat each:

| | Internship X | Internship Y |
|---|---|---|
| Student A | 0.9 | 0.4 |
| Student B | 0.5 | — (not eligible) |

- **Greedy:** A takes X (the highest score). B's only option is gone. **1 student placed.**
- **Optimal:** A takes Y, B takes X. **2 students placed.**

Greedy looks good locally and loses globally. For a scheme whose goal is giving internships to as many young people as possible, that's unacceptable.

### 9.2 The objective

In priority order:
1. **Place as many students as possible.**
2. Among those assignments, **maximise the total match score.**

Students can only be placed into their own top-K eligible internships above the minimum score. So maximising placements never forces someone into an internship they weren't matched to.

### 9.3 The model, in plain words

Think of water flowing through pipes:

```
           1 unit each            cost = 1 − score          seats
 SOURCE ───────────────► Student ─────────────────► Internship ─────► SINK
                            │                                          ▲
                            └──────── "unplaced" exit (very expensive) ┘
```

- Each student is a source of **one unit** of water: one seat at most.
- Each internship is a bucket holding **as many units as it has seats**.
- A pipe exists only for allowed (student, internship) pairs. Its *cost* is 1 − score, so better matches are cheaper.
- Each student also has an **"unplaced" exit** that costs more than any possible gain in total score.
- Goal: push all the water through at the **minimum total cost**.

**Why that gives the right answer:** the exit costs more than any possible difference in score, so the solver uses an exit only when there's truly no way to seat that student. Placements are therefore maximised first. Among assignments with that many placements, minimum total "1 − score" is the same as maximum total score. This problem is called **min-cost flow**, and it has exact algorithms.

### 9.4 How the solver works (Hungarian-style)

- **Add students one at a time.** For each new student, find the *cheapest way to fit them in*. The path may move earlier students: "B takes X, so A moves from X to Y". This is called an **augmenting path**.
- The cheapest path is found with **Dijkstra's algorithm**. **Node potentials** (Johnson's technique) keep edge costs non-negative even after moves create "negative" reverse edges.
- **Early stop:** each search stops as soon as it reaches the end. A student whose top choice has a free seat costs only O(K) work.
- **Exact:** because every student is always routable (through the exit), adding them one at a time still gives the global optimum.

Analogy: seating guests at a wedding. When a new guest arrives, you find the cheapest chain of "you move here, so they can sit there" swaps, instead of re-planning the whole room.

### 9.5 Performance and verification (measured)

| Instance | Time |
|---|---|
| 5,000 students × 20 candidates, plenty of seats | **52 ms** |
| 5,000 × 20, scarce seats | **254 ms** |
| 5,000 × 20, scarce seats, popular internships | **267 ms** |
| 5,000 × 50, scarce seats | **632 ms** |

- **Correctness:** on 300 random small instances, compared with exhaustive brute force, the solver matches both the number placed and the total score every time. Scores were rounded to multiples of 0.05 on purpose, to force ties, which are the tricky case.
- **Determinism:** the same input in a different order gives the same result. That matters for audits.

### 9.6 Alternatives considered

| Option | Why not (for now) |
|---|---|
| Greedy by score | Leaves placeable students unplaced (§9.1) |
| Hungarian algorithm on a full matrix (one column per seat) | O(n³) on a dense 5,000 × seats matrix: too much memory and time |
| Generic min-cost flow, augmenting from a global source each time | Correct, but its estimated cost at 5,000 students was far too high when scores take many distinct values. *I estimated that cost, chose the method below, then benchmarked it.* |
| LP / ILP solver (Google OR-Tools) | Heavy dependency, overkill without quotas. **The right tool once reservation quotas arrive (B1).** |
| Stable matching (Gale–Shapley) | Needs company preferences too. **Planned (B3)**, combined with quotas. |

### 9.7 Trade-off to mention

"Placements first" can give a high scorer their second choice so that someone else gets a seat at all. That's a *policy* choice, and it's documented as one. A different scheme might prefer "maximise total score only". Switching is a small change to the solver: lower the cost of the "unplaced" exit.

### 9.8 Quotas: the same solver, one extra node per group

**Goal:** "at least *L* placements for SC students", without hurting anything else more than necessary.

**Model.** Students of a reserved group don't exit straight to the sink. Their "unplaced" exits go through a group node:

```
 student (SC) ──(1, UNPLACED)──► SC-exit ──(n − L, cost 0)──────────► SINK
                                         └──(L, cost SHORTFALL)──────► SINK
```

- With *n* SC students and a target of *L*, the first *n − L* SC students left unplaced are free.
- Every one beyond that means the quota is short by one, and costs a large SHORTFALL penalty.
- So the solver places SC students *up to L* whenever seats allow, and no further than that. Quotas are minimums, not caps: SC students can still win open seats on merit.
- All costs stay non-negative and every student can still be routed, so the fast one-student-at-a-time method stays **exact**.

**Why quotas never reduce the number placed (the key insight).** Sets of students that can all be seated together form what mathematicians call a **matroid**. Its useful property: any such set can be *extended* to a maximum one. So take the best group of reserved students that fits; it can always grow into a full maximum placement. "Most students placed" and "quotas met as far as possible" never fight. The quota only changes *who* fills the seats.

**Targets.** target = floor(share × the most placements the round can make), where the most placements = min(seats, students with at least one candidate). Example: 15% of 200 → 30. *A small epsilon stops float error: 0.29 × 100 = 28.999…, which must count as 29.*

**Why only one attribute per policy.** Social category splits students into separate groups, and so does district type. That is what lets each group have its own exit node. Quotas on *both at once* overlap: one student counts towards two quotas. That breaks the pure network structure and needs integer programming (for example OR-Tools). That's the planned path for horizontal reservation (women, PwD).

**Verified:** brute force on 300 more random instances, compared by most placed, then smallest shortfall, then highest score. **Measured:** 5,000 students with four reserved groups and scarce seats take 357 ms (K = 20) or 730 ms (K = 50). Every quota is met exactly and every seat filled.

---

## 10. Correctness guarantees

| Guarantee | Mechanism |
|---|---|
| An internship is never overfilled by accepts | Transaction + `SELECT … FOR UPDATE` row lock on the internship |
| No duplicate applications | Unique index on (student, internship) |
| Only valid application status changes | State machine table, checked on every change |
| A job is queued at most once | BullMQ job ID = database row ID |
| A retried round never leaves half results | Results written in one transaction: delete old rows, insert new ones |
| A cancelled round is never overwritten by a late worker | Conditional updates: `… WHERE status = RUNNING`. Zero rows updated means stop. (This is optimistic concurrency.) |
| A round can't be published twice | Lock the round row; publish only from `COMPLETED` |
| Two rounds never hand out the same seat | Only one active round, and published allocations hold seats until decided |
| Students never see provisional results | `myAllocations` returns only `PUBLISHED` rows |
| Quotas never reduce the number of students placed | Matroid property (§9.8); verified by brute force |
| A round's results can always be explained by its rules | Policies are immutable; the round stores which policy it used |
| Past fairness reports don't change when profiles change | Each result row snapshots the student's category and district |
| A field left out of an update stays unchanged | Update inputs drop the create inputs' defaults (`PartialType(…, { omitDefaultValues: true })`) |

**Honest edge:** "only one active round" is checked in code, not enforced by a database constraint. Two admins clicking at the same millisecond could both pass the check. Fix: a partial unique index, or a Redis lock. 🔜

---

## 11. Failure handling

| Failure | What happens |
|---|---|
| ML service slow | 10 s timeout per attempt, then retry |
| ML service down | After 5 failures the breaker opens and calls fail fast with 503. Batch jobs and rounds retry 3× with backoff, then become `FAILED` with the error. *Login, browsing and applications keep working.* |
| One student's data breaks ranking | That student gets "Ranking failed: …"; everyone else continues |
| Worker crashes mid-round | BullMQ re-delivers the job. The claim step accepts a `RUNNING` round, and the results write is atomic. |
| Admin cancels during a run | The worker's final write is conditional on `RUNNING`, so the results are discarded |
| Internship closes after the run | Publish skips it with the reason "The internship closed after the round ran" |
| Two recruiters accept the last seat | The row lock serialises them; the second gets "Internship is full" |
| Stolen refresh token reused | The whole token family is revoked; the user logs in again |
| Postgres or Redis unreachable | The readiness probe fails, so the load balancer stops sending traffic; liveness keeps the pod alive |
| Unknown server error | The global exception filter hides internals from clients and logs the full error |

---

## 12. Scaling plan

**Where the bottleneck is:** ML ranking (CPU heavy, once per student). Everything else is small.

| Tier | Today | 10× | 100× (national) |
|---|---|---|---|
| **API** | One process | Stateless replicas behind a load balancer | Autoscale on CPU and RPS; CDN for public listings |
| **Workers** | Inside the API process | **Separate worker deployment** (same code) | Autoscale on queue depth; partition rounds by state or sector |
| **ML service** | One container | N pods behind a load balancer | GPU pods, **batch endpoints** (many students per call), model served by Triton or TorchServe |
| **Candidate search** | In-memory pre-rank of ≤1,000 internships per call | — | **pgvector** or a vector database: precompute internship embeddings and run nearest-neighbour search |
| **Postgres** | One instance | Read replicas for reads and stats | Partition `match_scores` by cycle; archive old cycles |
| **Redis** | One instance | Managed Redis with a replica | Redis Cluster; separate instances for the queue and the cache |
| **WebSocket** | One process | Socket.IO Redis adapter | Same, or a managed pub/sub |
| **Solver** | On the worker's event loop (<1 s) | Move to a worker thread | Rounds per state or sector solved in parallel; quotas through an ILP solver |

**Why partitioning rounds works:** internships are tied to a location and students state location preferences. So the matching graph naturally splits by region, and independent regions can be solved in parallel with no loss of quality.

---

## 13. Security model

| Threat | Defence |
|---|---|
| Brute-force login | Rate limit: 3 per second and 20 per minute on credential endpoints; bcrypt (12 rounds) |
| API abuse | Global limit: 10 per second and 200 per minute |
| Accessing others' data (IDOR) | Ownership checks on every read and write |
| Privilege escalation | Can't self-register as admin; the role comes from the signed token |
| Malicious input | Whitelist validation (unknown fields rejected); typed GraphQL inputs |
| Token theft | 15-minute access tokens; refresh rotation with reuse detection; revocation endpoint |
| Leaking internals | The error filter masks unknown errors |
| Service impersonation (API → ML) | API key compared in constant time, so the key can't be guessed from response timing |
| Personal data in logs | The audit log leaves out arguments |
| Vulnerable code patterns | CodeQL scanning in CI |
| **Known gap** | Companies can list all student profiles, including sensitive fields. Fix planned: field-level hiding (A6, data protection). 🔜 |

---

## 14. Decision log

| Decision | Alternatives | Why this one | Cost accepted |
|---|---|---|---|
| GraphQL for business APIs | REST | Role-specific data shapes; typed schema | Harder HTTP caching |
| Separate Python ML service | ML inside Node | Python ML ecosystem; independent scaling; failure isolation | A network hop; needs resilience code |
| Postgres as source of truth | MongoDB / DynamoDB | Transactions, constraints, locks for seat correctness | Vertical limits; needs partitioning at scale |
| BullMQ queue for long jobs | Do it in the request; cron | Retries, survives restarts, backpressure | Redis becomes a dependency |
| Job state in Postgres + execution in BullMQ | BullMQ only | Durable, queryable history | Two places to keep in sync |
| Stateless JWT (RS256) | Server sessions | No per-request DB hit; services verify with the public key | Can't revoke access tokens (mitigated by 15 min TTL) |
| Exact min-cost-flow solver | Greedy; OR-Tools | Optimal, fast, no heavy dependency | Custom algorithm code, mitigated by brute-force tests |
| Placements first, then score | Score only | Fits the scheme's goal of reaching more youth | High scorers sometimes get a 2nd choice |
| Human review before publish | Auto-publish | Policy outcomes are reviewable | An extra admin step |
| Reuse `MATCHED` status for allocations | A new `OFFERED` status | Ship sooner; no migration of the state machine | Soft seat holds until A2 |
| Quotas inside the min-cost-flow solver | Post-process swaps; an ILP solver | Exact, fast, no new dependency; provably keeps placements maximal | One attribute per policy (overlapping groups need ILP) |
| Quotas as *minimums* with reported shortfall | Hard quotas that leave seats empty | Never waste a seat; shortfalls stay visible | A quota can go unmet when too few students are eligible |
| Immutable policies | Editable policies | Every round is auditable against exact rules | More policy records over time |
| Snapshot groups on result rows | Join to live student data | Reports can't be rewritten by later edits | A little duplicated data |
| Workers inside the API process | Separate workers | Simple and cheap at current scale | Shares CPU with the API |

---

## 15. What's not built yet

Be upfront. "Here's what I'd do next" is a strong answer.

| Gap | Plan |
|---|---|
| Students can't accept or decline offers; no deadlines | **A2:** `OFFERED` state, deadlines, auto-expiry, waitlist |
| No notifications | **A4:** a notification queue with email, SMS and in-app adapters |
| No email verification or password reset | **A3** |
| Companies aren't verified | **A5** |
| Sensitive student data visible to companies | **A6:** field-level protection, consent, export and delete (India's DPDP Act 2023) |
| Schema auto-sync instead of migrations | **A7:** TypeORM migrations |
| Ranker trained on synthetic data | **C1:** retrain on real outcomes (applications, accepts, completions) |
| Quotas cover one attribute at a time; no gender or PwD fields | Overlapping (horizontal) reservation through an ILP solver |
| Fairness report is per round only | Trends across rounds and cycles (C12 analytics) |
| Web frontend is a static mock | Out of scope: this project focuses on the backend |

**Careful in interviews:** the README claims numbers such as "~1000 matches/second" and "<100 ms per student" that were never measured. Don't quote them. Quote the measured numbers in §19.

---

## 16. Amazon Leadership Principles: stories from this project

Use STAR (Situation, Task, Action, Result). These are based on real decisions in the code; tell them in your own words.

**Customer Obsession: "never silently drop a student"**
- **S:** An allocation round has a size limit (5,000 students).
- **T:** Decide what happens when more students are waiting.
- **A:** Instead of quietly taking the first 5,000 (which would exclude people with no trace), the system refuses the round and tells the admin to split it. Every unplaced student also gets a written reason.
- **R:** No student is ever excluded without a visible explanation.

**Dive Deep: "the bug the unit tests couldn't see"**
- **S:** The allocation feature had 40+ passing unit tests.
- **T:** Prove it works in the real system.
- **A:** I ran the full stack on real Postgres and Redis. Startup crashed: GraphQL couldn't infer a type from a `string | null` field, which unit tests with mocks never exercise. The same run surfaced an existing bug: update inputs inherited create-time defaults, so updating a student's skills silently reset their social category to GENERAL. That would quietly corrupt the fairness data.
- **R:** I fixed the crash, then fixed the data bug before building quotas on top of that data (update inputs no longer inherit defaults). The end-to-end runs now check both.

**Invent and Simplify: "the solver"**
- **S:** A generic min-cost-flow approach was correct but projected to be slow at 5,000 students.
- **T:** Find an exact method that's fast enough.
- **A:** I reframed it as adding students one at a time (Hungarian-style), with an "unplaced" exit edge whose cost makes "place more students" automatically dominate. Each search stops early.
- **R:** Exact results, under 1 second for 5,000 students, and no heavy solver dependency.

**Think Big / Invent and Simplify: "quotas without a new solver"**
- **S:** Reservation quotas usually mean bringing in an integer-programming solver.
- **A:** I noticed social categories split students into separate groups, so each group can have its own exit node with a free part and a penalty part. The same fast, exact solver then enforces quotas. A matroid argument shows quotas can never reduce the number of students placed.
- **R:** Quotas met exactly in 357 ms for 5,000 students, with no new dependency, and verified by brute force.

**Are Right, A Lot / Insist on the Highest Standards: "prove the optimiser"**
- **A:** Compared the solver against brute force on 300 random instances, with ties forced on purpose. Added determinism tests.
- **R:** Confidence that results are optimal *and* reproducible for audits.

**Bias for Action: "two-way doors"**
- **S:** Firm seat reservations need a new offer state (more work).
- **A:** Shipped allocation with soft holds using the existing `MATCHED` status, documented the limit, and planned A2. The decision is easily reversible.
- **R:** Allocation was usable immediately, without blocking on the full offer workflow.

**Ownership: "it must not break when ML breaks"**
- **A:** Timeouts, retries with jitter, a circuit breaker, per-student failure isolation, and job retries ending in a clear `FAILED` state with the reason.
- **R:** An ML outage degrades only matching. Login, browsing and applications keep working.

**Frugality**
- **A:** One Redis serves the queue, the cache and the token store (separate logical databases). Workers run in-process at current scale. No paid solver dependency.
- **R:** A small infrastructure footprint, with a clear path to split things up when needed.

**Earn Trust**
- **A:** Audit log (with no personal data), explanations for every score, reasons for every skipped or unplaced student, human review before publishing, and honest documentation of gaps.

---

## 17. Likely questions and answers

**Q: Why not just sort by score and assign greedily?**
A: Greedy can leave students unplaced who could have been placed (§9.1). We optimise globally: placements first, then total score.

**Q: What's the time complexity of your solver?**
A: Each student triggers one Dijkstra search that stops early. A student whose best choice is free costs O(K log K). The worst case, when seats are scarce, explores the student's connected component: O(E log V) per student. Measured: 632 ms for 5,000 students × 50 candidates with scarce seats.

**Q: How do you know it's optimal?**
A: It's an exact min-cost-flow method (successive shortest paths with potentials). Empirically, it matched brute force on 300 random instances.

**Q: How do you prevent double-booking a seat?**
A: Accepts lock the internship row in a transaction and re-check capacity. Allocation rounds subtract held seats, and only one round runs at a time.

**Q: What if the ML service goes down mid-round?**
A: The client retries, then the circuit breaker fails fast. If every student fails, the job throws and BullMQ retries it 3× with backoff, then marks the round `FAILED` with the error. No partial results are saved.

**Q: What if the worker crashes halfway?**
A: BullMQ re-delivers the job. The claim step accepts `RUNNING`, and results are written in a single transaction, so there are never half-written results.

**Q: Why is the ML service separate?**
A: The Python ecosystem, independent scaling (CPU/GPU), failure isolation, and independent deploys.

**Q: How would you scale to 10 million students?**
A: Separate the worker deployment and partition rounds by region. Scale ML horizontally with batch endpoints. Use pgvector for candidate retrieval. Partition `match_scores` by cycle. Use the Socket.IO Redis adapter (§12).

**Q: Why GraphQL?**
A: Three roles with different data needs, a typed schema, one round trip. REST is kept where standards require it (OAuth, JWKS, health).

**Q: Why Postgres over DynamoDB?**
A: Seat correctness needs multi-row transactions, constraints and row locks. At national scale I'd partition by cycle and region. A key-value store would push consistency logic into application code.

**Q: How do you ensure fairness?**
A: Three layers:
1. a diversity factor in the ML score;
2. **reservation quotas** enforced inside the solver, with immutable, auditable policies;
3. a **fairness report** per round: selection rate per group, impact ratio against the best-off group, and flags for groups below the four-fifths rule or unmet quotas.

The report uses snapshots, so later profile edits can't rewrite it.

**Q: Don't quotas cost you placements?**
A: No, provably. Sets of students that can be seated together form a matroid, and any such set extends to a maximum one. So meeting quotas and placing the most students never conflict. The quota only changes who fills the seats. If a quota can't be met (too few eligible students), it's reported as a shortfall; seats are never left empty.

**Q: Why not quotas on caste and gender at the same time?**
A: Each attribute splits students into separate groups, which fits the flow network. Two attributes overlap (one student counts towards both quotas), which needs integer programming. That's the plan for horizontal reservation.

**Q: How do you explain a decision to a student?**
A: Each match has per-factor reasons. Each allocation row has its score, its preference rank and, if unplaced, the reason ("no eligible internship above the minimum score", or "seats went to other students").

**Q: How are tokens secured and revoked?**
A: Access tokens are RS256 JWTs lasting 15 minutes, verified with the public key. Refresh tokens are hashed in Redis and rotated on every use, and reuse revokes the whole token family.

**Q: How do you handle the traffic spike near deadlines?**
A: The API is stateless, so add replicas. Rate limits protect the system. Heavy work is queued. Public listings could go behind a CDN.

**Q: What would you change if you started over?**
A: Migrations from day one; a dedicated `OFFERED` state for allocations; workers as their own deployment; and collecting real outcome data early so the ranker learns from reality.

**Q: How did you test it?**
A: 133 backend unit tests, including the solver's brute-force check; 14 ML tests; resolver tests for every role restriction; and an end-to-end run on real Postgres and Redis (29 checks), including retries, cancellation and WebSocket progress.

**Q: CAP: which side do you pick?**
A: Consistency for seats (reject rather than overbook). Availability for dashboards (30-second cache).

**Q: What's the biggest risk in production?**
A: The ranker was trained on synthetic data, so match quality is unproven on real outcomes. Mitigation: collect feedback events, retrain, version models, and A/B test (C1, C2).

---

## 18. Glossary

| Term | Plain meaning |
|---|---|
| **Embedding** | A list of numbers representing the meaning of text. Similar meanings give nearby numbers. |
| **Cosine similarity** | How closely two embeddings point in the same direction (1 = same meaning). |
| **Sentence-transformers / MiniLM** | A small, fast model that turns sentences into embeddings |
| **Gradient boosting** | An ML model built from many small decision trees, each fixing the previous ones' mistakes |
| **Min-cost flow** | Sending as much "flow" as possible through a network at the lowest total cost |
| **Augmenting path** | A chain of moves that fits one more unit of flow (one more student) into the solution |
| **Dijkstra's algorithm** | Finds the cheapest path in a graph with non-negative costs |
| **Potentials (Johnson)** | Per-node adjustments that keep edge costs non-negative so Dijkstra still works |
| **Idempotent** | Doing it twice has the same effect as doing it once |
| **Circuit breaker** | Stops calling a failing service for a while, so callers fail fast instead of waiting |
| **Exponential backoff + jitter** | Wait longer after each retry, with randomness so clients don't retry in sync |
| **Cache-aside** | Read the cache; on a miss, load from the database and fill the cache; delete on writes |
| **Optimistic concurrency** | Update only if the row is still in the expected state (`WHERE status = …`) |
| **Pessimistic lock** | Lock the row (`FOR UPDATE`) so others wait until you finish |
| **JWT / RS256** | A signed token; RS256 signs with a private key and verifies with a public key |
| **JWKS** | A public URL listing the keys used to verify tokens |
| **RBAC** | Role-based access control: permissions by role |
| **IDOR** | A bug where a user can access another user's record by changing an ID |
| **BullMQ** | A Node.js job queue built on Redis |
| **Liveness / readiness** | "Is the process alive?" vs "Can it serve traffic right now?" |
| **OpenTelemetry** | An open standard for traces, metrics and logs across services |
| **Selection rate** | Share of a group's students who got a seat |
| **Impact ratio** | A group's selection rate ÷ the best-off group's (1 = parity) |
| **Four-fifths rule** | A fair-hiring audit rule: an impact ratio below 0.8 suggests adverse impact |
| **Matroid** | A structure where any valid set can be grown into a maximum one. Here: sets of students that can all be seated. |
| **Vertical / horizontal reservation** | Vertical: separate quotas per social category. Horizontal: overlapping quotas (women, PwD) that apply within each category. |

---

## 19. Numbers cheat sheet

| Fact | Value |
|---|---|
| Scoring factors (weight) | Skills 30 · Qualification 20 · Location 12 · Sector 12 · Field 10 · Diversity 8 · Certifications 5 · Languages 3 (%) |
| Diversity boosts | Base 0.5; +0.2 SC/ST/OBC; +0.2 rural/aspirational; +0.1 first internship; cap 1.0 |
| Embedding model | `all-MiniLM-L6-v2` (384-dimensional) |
| Pre-rank pool | Top 100 by semantic similarity |
| Embedding cache | LRU, 5,000 entries (skills and text each) |
| Access / refresh token TTL | 15 minutes / 14 days |
| Password hashing | bcrypt, 12 rounds |
| Rate limits | 10/s and 200/min globally; 3/s and 20/min for credentials |
| ML client | 10 s timeout; 2 retries with backoff + jitter; breaker opens after 5 failures, for 30 s |
| Batch matching | ≤1,000 students per job; 4 ranked in parallel per job; worker concurrency 2; 3 attempts |
| Allocation round | ≤5,000 students and ≤1,000 internships; K = 20 (1–50); minimum score 0.3; 3 attempts; one active round |
| Solver (measured) | 52 ms to 632 ms for 5,000 students; 357 ms to 730 ms with four quotas |
| Solver verification | Matches brute force on 300 random instances, plus 300 more with quotas |
| Quota target | floor(share × min(seats, students with a candidate)) |
| Fairness flag | Impact ratio < 0.8 (groups of at least 5 students), or an unmet quota |
| Tests | 138 backend unit tests (19 suites) · 14 ML tests · end-to-end runs: 29 checks (rounds) + 28 checks (quotas and fairness) |
| Stats cache | 30 s |
| User cache | 5 min |
