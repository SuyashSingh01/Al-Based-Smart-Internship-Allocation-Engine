# Features & Roadmap

This document has two parts:

1. **[What the system can do today](#part-1--what-the-system-can-do-today)**, role by role, as built in the code.
2. **[Roadmap](#part-2--roadmap)**: the features still to build, grouped into must-have, unique and advanced.

**Scope:** the backend only, meaning the NestJS GraphQL API (`nestbackend/src`) and the FastAPI ML service (`nestbackend/ml-service`). Everything below works through the API. The Next.js app in `frontend/` is a static prototype that shows hard-coded data and is not connected to the API. It is outside the scope of this plan.

---

## Part 1 — What the system can do today

### Roles at a glance

The system has three roles. Anyone who isn't logged in counts as a guest.

| Capability | Guest | Student | Company | Admin |
|---|:-:|:-:|:-:|:-:|
| Browse and search internships and companies | ✅ | ✅ | ✅ | ✅ |
| Register (as student or company) / log in / Google & Meta sign-in | ✅ | — | — | — |
| Create and edit their own student profile | | ✅ | | ✅ (any) |
| Run AI matching for themselves and see ranked results | | ✅ | | ✅ (any student) |
| Apply to an internship, track and withdraw applications | | ✅ | | ✅ (on behalf) |
| Create and edit a company profile | | | ✅ (own) | ✅ (any) |
| Post, edit, close and delete internships | | | ✅ (own) | ✅ (any) |
| Search student profiles | | | ✅ | ✅ |
| See applicants with their match scores; shortlist, accept, reject | | | ✅ (own listings) | ✅ |
| Run batch matching for up to 1,000 students, with live progress | | | | ✅ |
| Run allocation rounds: assign seats across all students, review, publish | | | | ✅ |
| Create reservation (quota) policies; read fairness reports | | | | ✅ |
| See their published allocation | | ✅ | | |
| Platform statistics, user list, delete records, ML health check | | | | ✅ |

Access is checked at two levels. **Role checks** decide which operations a role may call. **Ownership checks** decide which records it may touch. For example, a company can only edit its own internships and can only see applicants to its own listings. Admins can act on everything.

### Guest (not logged in)

- **Browse internships** with `internships(...)`:
  - free-text search across title, company name and description;
  - filters for sector, location and company;
  - "only active" and "only with free seats" toggles;
  - paging, up to 200 per page.
- **View one internship** with its company (`internship(id)`).
- **Browse the company directory** with search (`companies`) and view a company with its internships (`company(id)`).
- **Register** with name, email and a password of at least 8 characters, as a `STUDENT` (the default) or `COMPANY`. Nobody can register as an admin. The first admin is created by the seed script (`npm run seed`).
- **Log in** with email and password, or **sign in with Google or Meta (Facebook)**. An existing account is linked only when the provider has verified the email.

### Student

**Profile**
- Create their own profile (`createStudent`) with:
  - skills, qualification level, field of study and CGPA;
  - preferred locations and sector interests;
  - languages and certifications;
  - number of past internships;
  - phone and a résumé URL;
  - social category (General / OBC / SC / ST / EWS) and district type (Urban / Rural / Aspirational).
- View and update their profile (`myStudentProfile`, `updateStudent`). Students cannot read or change anyone else's profile.

**AI matching**
- **Get recommendations on demand** (`runSingleMatch`). The student is ranked right away against every active internship that still has free seats, or against a list of internship IDs they supply. Results are saved and returned best first. Each match includes:
  - an overall score;
  - a score for each of the 8 factors (skills, qualification, location, sector, field, certifications, languages, diversity);
  - a plain-text explanation for each factor, such as `"languages matched 1/2"` or `"district=RURAL, first-timer"`.
- **See saved recommendations** at any time (`myMatches`), sorted by score. When matching runs again, recommendations for internships that have filled up or closed are removed.

**Applications**
- **Apply** with an optional cover letter (`createApplication`). The application is rejected if:
  - the internship is closed;
  - the internship is full;
  - the student has already applied to it.

  If the student was already matched to that internship, the match score is attached to the application, so the company can see why the candidate fits.
- **Track applications** (`myApplications`). Status can be `PENDING`, `MATCHED`, `ACCEPTED`, `REJECTED` or `WITHDRAWN`.
- **Withdraw** an application (`withdrawApplication`). Withdrawing after being accepted gives the seat back to the internship.

**Allocations**
- **See their allocation** once an admin publishes a round (`myAllocations`): the internship, its score, and where it ranked in the student's list. An allocation also shows up in `myApplications` as a `MATCHED` application. Results stay hidden until the round is published.

**Account**
- `me` returns the logged-in user.
- `refreshTokens` gets a new token pair.
- `logout` cancels every refresh token the user holds.

### Company

**Company profile**
- Create a company (`createCompany`) with name, sector, description, website, logo URL and headquarters. The company is automatically owned by the user who created it.
- Update it (`updateCompany`). A company user cannot hand ownership to someone else.
- Fetch their own company with `myCompany`.

**Internships**
- **Post internships** (`createInternship`) with:
  - title and description;
  - required and preferred skills;
  - sector and location;
  - duration in months and stipend;
  - number of seats (`capacity`);
  - minimum CGPA and preferred qualification;
  - preferred fields of study;
  - required languages.

  The listing is always posted under the user's own company. The API ignores any other company ID or name sent with the request.
- **Edit, close or delete** their own listings (`updateInternship` with `isActive: false`, `removeInternship`). Capacity cannot be reduced below the number of seats already filled.

**Candidates**
- **Search student profiles** (`students`, `student(id)`).
- **Review applicants** for one of their listings (`applicationsByInternship`). Each applicant comes with their profile and match score. Students placed by an allocation round arrive as `MATCHED` applications with `allocationRoundId` set.
- **Decide on applications** (`updateApplicationStatus`):
  - `MATCHED` (shortlist), `ACCEPTED` or `REJECTED`;
  - accepting takes one seat;
  - seat counts are updated inside a database transaction that locks the internship row, so two recruiters accepting the last seat at the same moment cannot overfill it;
  - companies cannot withdraw an application for the student.

Application states and the moves allowed between them:

```
PENDING ──► MATCHED ──► ACCEPTED ──► WITHDRAWN   (seat given back)
   │           ├──────► REJECTED
   │           └──────► WITHDRAWN
   └──► ACCEPTED / REJECTED / WITHDRAWN
REJECTED and WITHDRAWN are final. Any other move is refused.
```

### Admin

Admins can do everything the other roles can, on any record. They can also:

**Batch matching**
- **Start a batch run** (`startBatchMatch`):
  - choose specific students and internships, or use everyone (up to 1,000 students);
  - set the number of matches per student (1–50) and the minimum score (0–1);
  - turn the diversity boost on or off.

  The request returns at once. The work runs in a background queue (BullMQ on Redis), four students at a time. A student whose ranking fails is recorded and skipped; the rest of the batch continues. If every student fails, for example because the ML service is down, the whole job is retried up to 3 times with increasing delays.
- **Track jobs**:
  - `matchingJobStatus(jobId)` and `matchingJobs` return status, progress counts and a per-student summary;
  - **live progress** is pushed over WebSocket: connect to the `/matching` namespace with an access token, send `subscribeJob` with the job ID, and receive `jobUpdate` events as students are processed.

**Allocation rounds** (see [How allocation rounds work](#how-allocation-rounds-work))
- **Create reservation policies** (`createAllocationPolicy`, `allocationPolicies`, `allocationPolicy`): reserve a share of placements for groups of one student attribute. That is either social category (SC, ST, OBC, EWS) or district type (RURAL, ASPIRATIONAL). Policies can't be edited, so every round can be audited against the exact rules it used.
- **Start a round** (`startAllocationRound`) with a name, optionally specific students and internships, and optionally a reservation policy. It runs in the background.
- **Follow it** with `allocationRound(id)` / `allocationRounds`, or live over the same WebSocket (`subscribeJob` with the round ID).
- **Review the provisional results** (`allocationResults`): one row per student, with the allocated internship, score and preference rank, or the reason the student wasn't placed. Filter by status.
- **Check fairness** (`allocationFairness`): see [Fairness report](#fairness-report).
- **Publish** (`publishAllocationRound`) to turn the results into applications, or **cancel** (`cancelAllocationRound`) to discard them.

**Platform**
- **Statistics** (`platformStats`):
  - counts of users, students, companies, internships and active internships;
  - total and filled seats;
  - applications by status;
  - number of matches and the average match score;
  - **students from under-represented groups who received at least one match**;
  - internships by sector.
- **List users** filtered by role (`users`).
- **Delete** students, companies and applications.
- **Check ML service health** (`checkMLServiceHealth`).

### How matching works

The backend sends each student, with the pool of internships, to the ML service (`POST /api/v1/matching/rank`). The ML service ranks them in four stages:

1. **Eligibility filter.** An internship is dropped if any of these is true:
   - the student's CGPA is below the internship's minimum;
   - the student's qualification is below a hard minimum set on the internship;
   - the internship has no free seats;
   - the student doesn't speak a required language.
2. **Semantic pre-ranking.** If more than 100 internships pass the filter, each profile and listing is turned into an embedding (a numeric representation of the text) with the `all-MiniLM-L6-v2` model. Only the 100 internships closest to the student's profile are kept. Recently computed embeddings are kept in memory (up to 5,000) so they aren't recomputed.
3. **Scoring on 8 factors.**

   | Factor | Weight | How it is measured |
   |---|---|---|
   | Skills | 30% | Similarity in meaning between skill lists, plus direct overlap |
   | Qualification | 20% | Qualification level compared with the preferred level, and CGPA |
   | Location | 12% | Text comparison: exact match 1.0, partial match 0.8, otherwise 0.3 |
   | Sector | 12% | Sector interests compared with the internship's sector |
   | Field of study | 10% | Exact match, or similarity in meaning to the preferred fields |
   | Certifications | 5% | Certifications that relate to the internship's skills |
   | Languages | 3% | Share of required languages the student speaks |
   | Diversity | 8% | Starts at 0.5. +0.2 for SC/ST/OBC, +0.2 for a rural or aspirational district, +0.1 for a first internship. Capped at 1.0 |

   A **trained ranker** (a scikit-learn model saved in `models/ranker.pkl`) is shipped in the repo. When it is loaded, its predicted probability **replaces** the weighted sum as the overall score. The weighted sum is only used when no ranker is loaded.
4. **Final ordering.** Results are sorted by score. Diversity acts as a small tie-breaker (+0.02 × the diversity score).

Weights, filters and the size of the candidate pool can be changed through environment variables (`ml-service/app/core/config.py`).

### How allocation rounds work

Matching gives each student a ranked list. An allocation round goes further and assigns actual seats across the whole cohort, so two students are never promised the same last seat.

1. **Start.** An admin starts a round. The backend records who and what is in it:
   - **Students:** everyone not yet placed, or a list the admin gives. A student is left out if they already have an `ACCEPTED` application, or still hold an allocation from an earlier round.
   - **Internships:** every active internship with a free seat, or a list the admin gives.

   Up to 5,000 students and 1,000 internships fit in one round. If more are waiting, the round is refused rather than silently dropping anyone, and the admin splits it with explicit lists. Only one round can be pending or running at a time.
2. **Rank.** The worker ranks every student with the ML service. Only each student's top *K* eligible internships (default 20) scoring above the round's minimum (default 0.3) can be allocated.
3. **Solve.** A solver assigns the seats exactly ([`allocation-solver.ts`](nestbackend/src/modules/allocation/solver/allocation-solver.ts)). Its goals, in order:
   1. place as many students as possible;
   2. meet the round's reservation quotas, if it has a policy;
   3. among those placements, get the highest total match score.

   So a strong candidate may get their second choice when that lets another student, who fits only that seat, also be placed. 5,000 students solve in under a second, with or without quotas.
4. **Review.** The round becomes `COMPLETED`. It has one result per student and a summary:
   - students placed and not placed;
   - seats available and seats used;
   - average score and average preference rank;
   - how many students got their first choice;
   - how many under-represented students were placed;
   - with a policy, each reserved group's target, placements and shortfall.

   Each result row also stores the student's social category and district type as they were at run time. Students and companies can't see anything yet.
5. **Publish.** Seats are checked again first. If an internship closed or filled up in the meantime, its lowest-scoring allocations are skipped, each with a reason. Every other allocation becomes a `MATCHED` application linked to its match score, which the company then accepts or rejects.

While a published allocation is still `MATCHED`, it **holds its seat**. Later rounds won't offer that seat again or allocate that student again, until the company decides or the student withdraws.

If the ML service is down, the round is retried 3 times and then marked `FAILED` with the error.

### Reservation quotas

A policy reserves a minimum share of a round's placements for groups of one attribute, for example SC 15%, ST 7.5%, OBC 27%, EWS 10%. These are illustrative, not defaults: each policy sets its own shares.

- **Target per group** = floor(share × the most placements the round can make), where the most placements = min(seats available, students with at least one eligible internship). Example: 15% of 200 possible placements is 30.
- **The quota changes who is placed, never how many.** A reserved student can take a seat from a higher-scoring student, but the solver never leaves a seat empty or a placeable student out to meet a quota.
- **Quotas are minimums, not caps.** Students from reserved groups can also win open seats on merit.
- **Unmet quotas are reported, not forced.** If too few students of a group are eligible, the round records the shortfall and the fairness report flags it.
- **One attribute per policy.** Social categories and district types are each a clean split of students. Combining both (overlapping groups, like India's horizontal reservation) needs a different solver; see the roadmap.

### Fairness report

`allocationFairness(roundId)` breaks a completed or published round down by social category and by district type. For each group it shows:
- how many students were considered and how many had an eligible internship;
- how many were allocated, and how many published;
- the **selection rate** (allocated ÷ considered) and the group's share of all placements;
- the **impact ratio**: the group's selection rate divided by the best-off group's (1 = parity).

It also returns plain-language **flags**:
- any group of at least 5 students whose impact ratio is below **0.8** (the "four-fifths rule" used in fair-hiring audits);
- any quota that wasn't met.

The report uses the group snapshot stored on each result row, so later profile edits don't change past reports.

**Other ML service endpoints.** These are protected by an API key, but the backend does not call them yet:
- `/matching/batch` and `/matching/single`;
- `/matching/optimize`: a greedy assignment of students to seats that respects capacity;
- `/analytics/generate`;
- `/training/train`: retrains the ranker on generated sample data;
- `/training/status`.

### Authentication and security

**Tokens**
- Tokens are JWTs signed with RS256. Access tokens last 15 minutes and refresh tokens 14 days; both durations can be changed.
- The public signing keys are published at `/.well-known/jwks.json`, with an OpenID discovery document next to them.
- Each refresh issues a new refresh token. If an old refresh token is used again, every token issued from the same login is cancelled, because the token has probably been stolen.

**Machine-to-machine access** through standard OAuth 2.0 endpoints:
- `POST /oauth/token` for the `client_credentials`, `password` and `refresh_token` grants;
- `/oauth/introspect` to check a token;
- `/oauth/revoke` to cancel a token.

**Request limits**
- 10 requests per second and 200 per minute.
- Stricter on login, register and token endpoints: 3 per second and 20 per minute.

**Other protections**
- Every input is validated, and unknown fields are rejected.
- Passwords are hashed with bcrypt (12 rounds).
- The backend authenticates to the ML service with an API key, compared in constant time.

### Reliability and operations

- **Calls to the ML service:**
  - each attempt times out after 10 seconds;
  - failed calls are retried up to 2 times, with increasing, randomised delays;
  - after 5 failures in a row, a circuit breaker stops calling the service for 30 seconds and returns 503 straight away.
- **Health endpoints:**
  - `/health/liveness`: the process is up;
  - `/health/readiness`: Postgres and Redis are reachable;
  - `/health`: everything, including the ML service and memory use;
  - the ML service has its own `/health` and `/ready`.
- **Logging and tracing:**
  - an audit log line for every API call (request ID, user, operation, outcome, duration), with arguments left out because they can contain personal data;
  - OpenTelemetry tracing;
  - Redis caching.
- **Running it:**
  - Docker Compose starts Postgres, Redis, the ML service and the backend;
  - the seed script loads demo users, a company, internships and student profiles.
- **CI:** GitHub Actions runs backend tests (16 spec files), ML service tests, a CodeQL security scan, and checks on pull request titles and size.

### Known gaps in the backend today

These are the main limitations. The roadmap below addresses them.

1. **Allocated seats are held softly.** A published allocation holds its seat against later rounds. But the company can still accept direct applicants into that seat first; publishing then skips any allocation that no longer fits. Firm seat holds come with A2.
2. **Students can't accept or decline an offer.** When a company sets an application to `ACCEPTED`, the seat is taken immediately. The student can only withdraw afterwards. Offers, including allocations, have no deadlines.
3. **The ranker learned from generated data.** It was trained on made-up profiles with formula-based labels, not on real hiring outcomes. Because it replaces the weighted score, the 8-factor weights have no effect while it is loaded.
4. **Accounts are incomplete.** Email sign-ups are never verified (`emailVerified` stays `false`), and there is no password reset.
5. **No notifications** are sent, by any channel.
6. **Companies can't be verified.** `Company.isVerified` exists but no operation sets it, so unverified companies can post listings.
7. **Sensitive data is exposed.** Company users can list every student profile, including social category, district type and phone number.
8. **No database migrations.** Tables are created and altered automatically by TypeORM (`synchronize`).
9. **Résumés are only a link.** There is no upload and no parsing.
10. **The audit trail lives only in log files**, so it can't be queried.
11. **Live updates are for admins only.** Students and companies have no real-time notifications.
12. **List queries don't return a total count.**
13. **Location is compared as text.** "Gurugram" and "Gurgaon" don't match, and distance isn't considered.
14. **Quotas cover one attribute at a time.** A policy reserves by social category *or* district type, not both together. Overlapping (horizontal) reservations, gender and PwD aren't supported yet. In the ML score, the diversity factor still gives EWS no boost.

---

## Part 2 — Roadmap

Each item says **what** to build, **why** it matters, and **what existing code it builds on**. All items are backend or ML work.

### A. Must-have: needed before real users

| # | Feature | What to build | Why |
|---|---|---|---|
| A1 | **Allocation rounds** ✅ *Done*, see [How allocation rounds work](#how-allocation-rounds-work) | New `allocation` module. An admin creates a round, which takes a snapshot of eligible students and internships. A queued job runs a **global** seat assignment that respects capacity. Instead of the current greedy loop, it uses min-cost flow or integer programming (Google OR-Tools). The admin reviews the provisional results, then publishes them. | It's the main promise of an *allocation* engine, and today only per-student recommendations exist. Builds on the batch queue, the `MatchingJob` table and ML `/optimize`. |
| A2 | **Two-sided offers** | Add `OFFERED`, `DECLINED` and `EXPIRED` states. Offers have a deadline. Students get `acceptOffer` and `declineOffer`. A delayed BullMQ job expires unanswered offers, gives the seat back, and offers it to the next person on the waitlist. | Right now a seat is taken without the student agreeing, and unclaimed seats are lost. Extends `APPLICATION_TRANSITIONS` and the seat handling. |
| A3 | **Email verification and password reset** | Single-use, signed tokens stored in Redis with an expiry. Mutations: `verifyEmail`, `requestPasswordReset`, `resetPassword`. Optionally block applying until the email is verified. | Basic account safety. The `emailVerified` field already exists. |
| A4 | **Notifications** | A `notifications` queue with email (SMTP/SES) and SMS/WhatsApp adapters. A `Notification` table with `myNotifications` and `markRead`. Triggers: status change, new offer, deadline reminder, new top match, batch job finished. | Users have no way to find out that something changed. Reuses BullMQ. |
| A5 | **Company verification** | `verifyCompany` / `rejectCompany` mutations for admins. GST/CIN and contact fields. Only verified companies can publish listings or be included in matching. | Keeps fake listings out of a government scheme. `isVerified` already exists. |
| A6 | **Protection of personal data** | Hide social category, district, phone and email from the company role at field level, until the student applies or is offered. Record consent. Add `exportMyData` and `deleteMyAccount`. Encrypt sensitive columns. | India's DPDP Act 2023 compliance, and closes gap #7. |
| A7 | **Database migrations** | TypeORM migrations, `DB_SYNCHRONIZE=false` everywhere, and a CI check that the entities and migrations match. | Automatic schema changes can destroy production data. |
| A8 | **Résumé upload** | A mutation that returns a pre-signed S3/MinIO upload URL. Type and size limits. A hook for virus scanning. The stored file is linked to the profile. | Companies expect a résumé, and it's needed for parsing (C4). |
| A9 | **Paging with totals** | Return `{ items, total, hasMore }` or Relay-style connections on every list query. | Any client needs this to page through large lists. |
| A10 | **Application rules** | `applicationDeadline` and `startDate` on internships, closed automatically by a scheduled job. A limit on how many applications a student can have open at once. | Stops students applying everywhere and listings staying open forever. |
| A11 | **Searchable audit log** | An `AuditEvent` table recording who changed what and when (status changes, deletions, policy changes), with an admin `auditLog` query. | Accountability for a public scheme. Extends `AuditInterceptor`. |

### B. Unique: what would set this system apart

| # | Feature | What to build | Why it stands out |
|---|---|---|---|
| B1 | **Reservation and quota rules** ✅ *Done for one attribute per policy*, see [Reservation quotas](#reservation-quotas) | Versioned allocation policies: percentage of seats per category (SC/ST/OBC/EWS/PwD), a share for aspirational districts, a gender share. They are enforced as hard limits inside the allocation (A1), not as a +0.2 bonus. Every round records which policy version it used. | Matches how reservation actually works in India, and makes outcomes provable and auditable. |
| B2 | **Fairness report** ✅ *Done per round*, see [Fairness report](#fairness-report) | A `fairnessReport(roundId)` query. It compares each group's selection rate with its share of applicants, by category, district and gender. It also shows the disparate-impact ratio (the "four-fifths rule") and score distributions per group. An alert fires if a group falls below a threshold. | Very few matching systems can show their results are fair. Builds on the existing `underrepresentedStudentsMatched` stat. |
| B3 | **Stable matching with preferences** | Students rank their top N internships. Companies rank their applicants, or use the ML score. Allocation uses deferred acceptance (Gale–Shapley) together with the quotas from B1. | A provable guarantee: no student and internship would both rather be matched to each other than to what they got. A strong, defensible story for a government scheme. |
| B4 | **Skill-gap and "why not" explanations** | For internships a student just missed, return exactly what was missing (CGPA gap, missing skills, language) and suggest free courses (SWAYAM, NPTEL, Skill India) mapped to each skill. | Turns a rejection into a next step. The reasons are already computed in `is_eligible` and then discarded. |
| B5 | **What-if simulator** | An admin runs a round in dry-run mode with different weights or quota policies. Two runs can be compared on placement rate, average score, fairness numbers, and which students' outcomes would change. Nothing is saved. | Lets decision-makers try a policy before using it. |
| B6 | **Location-aware matching** | Geocode locations and score by distance. Add remote/hybrid listings, willingness to relocate, and stipend compared with the local cost of living. Students from aspirational districts can prefer internships near home. | Fixes text-only location matching, and matters most for rural students. |
| B7 | **Candidate ranking for companies** | `topCandidatesForInternship(internshipId)` ranks students for a listing, with sensitive fields hidden, and suggests a shortlist. | Today matching only works from the student's side. Reuses the same scoring engine. |
| B8 | **Multilingual notifications and SMS/WhatsApp replies** | Notification templates in Hindi and regional languages. Incoming SMS/WhatsApp messages let students check their status and accept offers without a smartphone app. | Reaches the students the scheme is aimed at. API and webhook work only. |

### C. Advanced: AI, ML and platform

| # | Feature | What to build | Why |
|---|---|---|---|
| C1 | **Learning from real outcomes** | Record events for every recommendation, application, offer, acceptance and completion. Retrain the ranker on them on a schedule, using a model built to rank results (e.g. LightGBM LambdaMART). | The current ranker learned from generated data (gap #3). |
| C2 | **Model versioning** | Store each ranker with its version, metrics and a hash of its training data. Record `modelVersion` on every `MatchScore`. Support rollback, and running a new model silently or on a share of traffic before switching. | Every score can be traced and reproduced. Safe model updates. |
| C3 | **Standard skill names** | A canonical skill list (mapped to ESCO / NSQF) with synonyms, e.g. "ML" → "machine learning" and "JS" → "javascript". Inputs are normalised on save, and an autocomplete endpoint is added. | Cleaner input improves the skill, certification and field scores. |
| C4 | **Résumé parsing** | Extract skills, education and CGPA from an uploaded PDF (named-entity recognition or an LLM) to fill in the profile, which the student then confirms. | Faster onboarding and richer profiles. Depends on A8. |
| C5 | **Vector search with pgvector** | Store internship embeddings in Postgres, updated through the queue whenever a listing changes. The pre-ranking in stage 2 becomes an indexed nearest-neighbour query. | Handles 100,000+ internships without loading them all into memory. |
| C6 | **Predicting who will accept and finish** | Predict how likely each student is to accept an offer and complete the internship. Use it to size waitlists and to make extra offers where drop-outs are likely. | Fewer empty seats after allocation. |
| C7 | **Bias checks on the model** | Fairness metrics in the training pipeline (e.g. Fairlearn). Block a release if any group gets worse. Counterfactual tests: change only the category and check that the score changes only through the diversity factor. | Catches unfairness the model may have picked up. |
| C8 | **LLM-powered help** | Plain-language explanations of each match. A quality checker and writer for company job descriptions. A career-assistant endpoint that uses the student's own profile and matches. | Explanations people can actually read. Better listings lead to better matches. |
| C9 | **Live updates for every role** | GraphQL subscriptions for application status, new matches and offers. A socket.io Redis adapter so updates work across several API servers. | Extends `MatchingGateway`, which only serves admins today (gap #11). |
| C10 | **After the internship starts** | Joining confirmation, progress check-ins, feedback from mentor and intern, and completion certificates with a verification URL or QR code (optionally sent to DigiLocker). Feedback is fed into C1. | Covers the internship from application to completion, and gives the ranker better training data. |
| C11 | **Bulk import** | CSV and Excel import for colleges (students) and companies (internships), run as background jobs with a validation report for each row. | Onboarding at the scale of a national scheme. |
| C12 | **Analytics queries** | The full funnel (registered → profile complete → applied → offered → joined), supply against demand by sector, state and skill, skill-demand trends, and data for a district heatmap. | Data for the people running the scheme. |
| C13 | **Academic verification** | Verify marksheets through DigiLocker to confirm CGPA and qualification. Verified profiles get a badge and a trust weight in ranking. | Stops students inflating their CGPA. |
| C14 | **Production operations** | A Prometheus metrics endpoint, Grafana dashboards and service-level objectives. Kubernetes/Helm with separate autoscaling for the API, workers and ML service. A queue that keeps failed jobs for inspection. Rate limits per user as well as per IP. | Running reliably at national scale. |

### Suggested order

The project's name promises **allocation**, and the backend currently stops at recommendations. So the first phase completes the allocation loop.

| Phase | Focus | Items |
|---|---|---|
| **1. Make allocation real** | Complete the loop from offer to acceptance, and make it safe for real users | ~~A1~~ ✅, A2, A4, A3, A5, A6, A7 |
| **2. Fairness and quality** | Features that make it stand out, plus cleaner data | ~~B1~~ ✅, ~~B2~~ ✅, B3, B4, C3, A8, A9, A10, A11 |
| **3. Smarter models** | Learn from real results and scale up | C1, C2, C5, B5, B7, C4, C6, C7 |
| **4. Wider reach and operations** | Reach more students and run reliably | B6, B8, C8, C9, C10, C11, C12, C13, C14 |
