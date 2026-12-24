# API endpoints

Every endpoint with who can call it and what it is for (90 requests). Generated from `postman/build-collection.mjs`; the same definitions build `internship-api.postman_collection.json`.

- **GraphQL:** `POST {{baseUrl}}/graphql` (default `http://localhost:3000/graphql`); the endpoint column shows the operation.
- **REST:** the method and path. **ML service:** `{{mlBaseUrl}}` (default `http://localhost:8000`), with the `X-API-Key` header.

## Health & discovery

Is the backend up, and how do clients discover its token keys? No login needed.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Health (full report) | `GET /health` | Anyone (no login) | Check Postgres, Redis, the ML service and memory in one call. Returns 503 if any of them is down (e.g. the ML service is not running). |
| Liveness probe | `GET /health/liveness` | Anyone (no login) | For Docker/Kubernetes: is the process alive? Never checks dependencies, so a database outage does not cause restarts. |
| Readiness probe | `GET /health/readiness` | Anyone (no login) | For load balancers: are Postgres and Redis reachable, so this instance can take traffic? |
| Token signing keys (JWKS) | `GET /.well-known/jwks.json` | Anyone (no login) | Public keys other services use to verify our JWTs (RS256) without sharing a secret. |
| OpenID discovery document | `GET /.well-known/openid-configuration` | Anyone (no login) | Lets standard OAuth/OIDC client libraries find the token, introspection and JWKS endpoints automatically. |
| Swagger UI (REST docs) | `GET /api` | Anyone (no login) | Interactive docs for the REST endpoints (OAuth, health, JWKS). Open in a browser. Only available outside production. |

## Accounts & sign-in

Log in as each seeded role, and register fresh accounts. Each request saves its tokens into collection variables, so later requests are authorised automatically.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Log in as admin | GraphQL `mutation login` | Anyone (no login) | Get an admin access token. Saves `adminToken` and `adminRefreshToken`. Admins cannot self-register; the seed script creates this account. |
| Log in as company (Acme) | GraphQL `mutation login` | Anyone (no login) | Get a token for the seeded recruiter, who owns Acme Technologies and its internships. Saves `companyToken`. |
| Log in as student (Aarav) | GraphQL `mutation login` | Anyone (no login) | Get a token for the seeded student, who already has a profile. Saves `studentToken`. |
| Register a new student | GraphQL `mutation register` | Anyone (no login) | Self sign-up as a student (a unique email each time). Saves `newStudentToken`; this account has no profile yet. Password must be at least 8 characters. role can be STUDENT (default) or COMPANY, never ADMIN. |
| Register a new company | GraphQL `mutation register` | Anyone (no login) | Self sign-up as a company user. Saves `newCompanyToken`; this account has no company profile yet. |
| Who am I | GraphQL `query me` | Admin | Return the logged-in user (from the token). Swap the token to check any role. |
| Refresh tokens | GraphQL `mutation refreshTokens` | Anyone (no login) | Exchange a refresh token for a new token pair. The old refresh token stops working (rotation); reusing it revokes the whole session family. |

## OAuth 2.0 token service

Standard OAuth 2.0 endpoints (RFC 6749 / 7662 / 7009) for scripts and other services. REST, not GraphQL.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Token: password grant | `POST /oauth/token` | Anyone (no login) | Log in the OAuth way (form-encoded). Saves `oauthAccessToken` and `oauthRefreshToken`. |
| Token: refresh_token grant | `POST /oauth/token` | Anyone (no login) | Rotate an OAuth refresh token into a new pair. |
| Token: client_credentials grant (needs OAUTH_CLIENTS) | `POST /oauth/token` | Anyone (no login) | Machine-to-machine token for another service. Only works after you register a client in nestbackend/.env, e.g. OAUTH_CLIENTS=reporting:changeme:matching:read, and set `oauthClientId` / `oauthClientSecret` to match. Without it you get 401 invalid_client. |
| Introspect a token | `POST /oauth/introspect` | Anyone (no login) | Ask the auth server whether a token is active and what it contains (subject, role, scopes, expiry). |

## Social login (browser only)

These redirect to Google/Facebook and back. Open them in a browser, not Postman. They need GOOGLE_* / META_* credentials in nestbackend/.env.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Google sign-in (start) | `GET /auth/google` | Anyone, in a browser | Redirects to Google. After consent Google calls the callback below. |
| Google sign-in (callback) | `GET /auth/google/callback` | Anyone, in a browser | Google redirects here. The backend creates or links the user, then redirects to FRONTEND_OAUTH_REDIRECT with tokens (or returns them as JSON). |
| Meta sign-in (start) | `GET /auth/meta` | Anyone, in a browser | Redirects to Facebook login. |
| Meta sign-in (callback) | `GET /auth/meta/callback` | Anyone, in a browser | Facebook redirects here; same finish as Google. |

## Public browsing

What anyone can see without logging in.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| List internships | GraphQL `query internships` | Anyone (no login) | Browse open internships, newest first. Saves the first one as `browseInternshipId`. |
| Search internships with filters | GraphQL `query internships` | Anyone (no login) | Search title/company/description and filter by sector and location, showing only listings that still have seats. Filters: search, sector, location, companyId, onlyActive (default true), onlyWithCapacity (default false), skip, take (max 200). |
| Get an internship | GraphQL `query internship` | Anyone (no login) | Full details of one listing, including its company. |
| List companies | GraphQL `query companies` | Anyone (no login) | Browse the company directory, optionally searching by name. Saves the first one as `browseCompanyId`. |
| Get a company | GraphQL `query company` | Anyone (no login) | One company with its internships. |

## Company: profile & internships

A company sets up its profile and posts internships. Listings are always posted under the caller’s own company.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Create my company | GraphQL `mutation createCompany` | Company (newly registered) | A newly registered company user creates their company profile (they become its owner). Saves `newCompanyId`. A company user can own only one company. |
| My company | GraphQL `query myCompany` | Company (Acme recruiter) | The caller’s own company with its listings. Saves `companyId`. |
| Update my company | GraphQL `mutation updateCompany` | Company (Acme recruiter) | Edit the company profile. Only the fields you send change. |
| Post an internship | GraphQL `mutation createInternship` | Company (Acme recruiter) | Publish a new listing with skills, location, seats and eligibility rules. Saves `internshipId`. durationMonths 1–12, minCgpa 0–10, capacity ≥ 1. preferredQualification: DIPLOMA \| UNDERGRADUATE \| POSTGRADUATE \| DOCTORATE. |
| Post a second internship | GraphQL `mutation createInternship` | Company (Acme recruiter) | Another listing, used later to show rejecting an application and closing a listing. Saves `secondInternshipId`. |
| Edit an internship | GraphQL `mutation updateInternship` | Company (Acme recruiter) | Change one field (here the stipend). Fields you leave out, like capacity, stay as they are. Capacity can never go below the seats already filled. Companies can only edit their own listings. |
| Search student profiles | GraphQL `query students` | Company (Acme recruiter) | Recruiters look for candidates by name or email. |

## Student: profile, AI matching & applying

A student builds a profile, gets AI recommendations with explanations, and applies.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Create my student profile | GraphQL `mutation createStudent` | Student (newly registered) | A newly registered student fills in their profile: skills, CGPA, preferences, category and district. Saves `newStudentId`. cgpa 0–10. socialCategory: GENERAL \| OBC \| SC \| ST \| EWS. districtType: URBAN \| RURAL \| ASPIRATIONAL. One profile per user. |
| My student profile | GraphQL `query myStudentProfile` | Student (Aarav) | The caller’s own profile. Saves `studentId`. |
| Update my profile | GraphQL `mutation updateStudent` | Student (Aarav) | Add skills and certifications. Fields you leave out (e.g. social category) stay unchanged. |
| Get AI recommendations | GraphQL `mutation runSingleMatch` | Student (Aarav) | Rank the student against every open internship right now and save the results. Each match has 8 factor scores and plain-text reasons. Needs the ML service running (`mlBaseUrl`). Students always rank themselves; admins pass studentId. |
| My saved recommendations | GraphQL `query myMatches` | Student (Aarav) | Read the last saved recommendations without calling the ML service again, best score first. |
| Apply to an internship | GraphQL `mutation createApplication` | Student (Aarav) | Apply with a cover letter. If the student was already matched to it, the match score is attached so the recruiter sees why they fit. Saves `applicationId`. Fails if the internship is closed or full, or if the student already applied. |
| Apply to a second internship | GraphQL `mutation createApplication` | Student (Aarav) | A second application, which the company will reject later. Saves `secondApplicationId`. |
| My applications | GraphQL `query myApplications` | Student (Aarav) | Track every application and its status (PENDING, MATCHED, ACCEPTED, REJECTED, WITHDRAWN). |
| Get one application | GraphQL `query application` | Student (Aarav) | One application in detail. Visible to the applicant, the internship’s company and admins only. |
| Applications by student id | GraphQL `query applicationsByStudent` | Student (Aarav) | Same list as "My applications", by student id. Students can only pass their own id; admins can pass any. |

## Company: hiring decisions

The company reviews applicants (with match scores) and decides. Accepting takes a seat, safely even under concurrent accepts.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Applicants for my internship | GraphQL `query applicationsByInternship` | Company (Acme recruiter) | Everyone who applied to one of my listings, with profile and match score. Applicants from an allocation round have allocationRoundId set. |
| Shortlist an application | GraphQL `mutation updateApplicationStatus` | Company (Acme recruiter) | Move an application to MATCHED (shortlisted). |
| Accept an application | GraphQL `mutation updateApplicationStatus` | Company (Acme recruiter) | Offer the seat: ACCEPTED, and the internship’s filled seats go up by one. Refused if the internship is already full. |
| Reject an application | GraphQL `mutation updateApplicationStatus` | Company (Acme recruiter) | Decline an applicant. REJECTED is final. |
| Close an internship | GraphQL `mutation updateInternship` | Company (Acme recruiter) | Stop taking applications by setting isActive to false. Closed listings drop out of matching and allocation. |
| View an applicant’s profile | GraphQL `query student` | Company (Acme recruiter) | A recruiter opens a student’s profile. |

## Student: after the decision

The student sees the outcome and can withdraw.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Check my application statuses | GraphQL `query myApplications` | Student (Aarav) | See the company’s decisions (one ACCEPTED, one REJECTED after the previous folder). |
| Withdraw an application | GraphQL `mutation withdrawApplication` | Student (Aarav) | Withdraw; withdrawing an ACCEPTED application gives the seat back to the internship. |

## Admin: users, records & stats

Platform administration.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| List users | GraphQL `query users` | Admin | All accounts, optionally filtered by role (ADMIN, COMPANY, STUDENT). |
| List student profiles (admin) | GraphQL `query students` | Admin | All student profiles with category and district, searchable by name or email. |
| Get a student with applications | GraphQL `query student` | Admin | One student’s full profile and their applications. |
| Create a student profile for someone | GraphQL `mutation createStudent` | Admin | Admins can create profiles on behalf of students (e.g. bulk onboarding). Saves `adminCreatedStudentId`. |
| All applications | GraphQL `query applications` | Admin | Every application on the platform, newest first. |
| Platform statistics | GraphQL `query platformStats` | Admin | Dashboard numbers: users, seats, applications by status, match quality, under-represented students matched, internships by sector. Cached for 30 seconds. |
| ML service health (via backend) | GraphQL `query checkMLServiceHealth` | Admin | Can the backend reach the ML service? true or false. |
| Top matches for a student | GraphQL `query topMatchesForStudent` | Admin | Any student’s saved recommendations, best first. |

## Admin: batch matching

Rank many students in the background (up to 1,000 per job). Live progress is also pushed over WebSocket (see the collection description).

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Start a batch match | GraphQL `mutation startBatchMatch` | Admin | Queue a background ranking job and return at once. Omit studentIds to rank everyone. Saves `jobId`. Needs the ML service running. |
| Batch job status (waits until finished) | GraphQL `query matchingJobStatus` | Admin | Progress and result of a job. In the Collection Runner this request repeats every 1.5 s until the job is COMPLETED or FAILED. |
| List batch jobs | GraphQL `query matchingJobs` | Admin | Recent batch jobs, newest first. |

## Admin: reservation policies & allocation rounds

Assign real seats across the whole cohort at once (an exact solver: most students placed, then quotas met, then best total score). Review, check fairness, then publish.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Create a reservation policy | GraphQL `mutation createAllocationPolicy` | Admin | Reserve a minimum share of placements for groups. Policies can’t be edited, only replaced, so every round is auditable. Saves `policyId`. dimension SOCIAL_CATEGORY → groups SC, ST, OBC, EWS. dimension DISTRICT_TYPE → groups RURAL, ASPIRATIONAL. Shares are 0–1 and add up to at most 1. The shares here are illustrative. |
| List reservation policies | GraphQL `query allocationPolicies` | Admin | All policies, newest first. |
| Get a reservation policy | GraphQL `query allocationPolicy` | Admin | One policy. |
| Start a trial round (no policy) | GraphQL `mutation startAllocationRound` | Admin | Queue a round over everyone waiting and every open internship, without quotas. It is cancelled by the next request. Saves `trialRoundId`. Only one round can be pending or running at a time. Needs the ML service. |
| Cancel a round | GraphQL `mutation cancelAllocationRound` | Admin | Discard a round that is pending, running, completed or failed. Published rounds can’t be cancelled. |
| Start a round with the policy | GraphQL `mutation startAllocationRound` | Admin | Queue the real round with reservation quotas. Optional: studentIds / internshipIds to limit it. Saves `roundId`. |
| Round status (waits until finished) | GraphQL `query allocationRound` | Admin | Progress and summary (placed, seats, scores, quota outcomes). In the Collection Runner this request repeats every 1.5 s until the round is COMPLETED or FAILED. |
| List rounds | GraphQL `query allocationRounds` | Admin | Recent rounds with status and publish counts. |
| Round results (one row per student) | GraphQL `query allocationResults` | Admin | Who got which internship, with score and preference rank, or why they weren’t placed. Best score first. |
| Only unplaced students | GraphQL `query allocationResults` | Admin | Filter results by status (ALLOCATED, UNALLOCATED, PUBLISHED, SKIPPED), here everyone without a seat and the reason. |
| Fairness report | GraphQL `query allocationFairness` | Admin | Selection rate per social category and district, impact ratio against the best-off group, and flags for groups under the four-fifths (0.8) rule or unmet quotas. |
| Publish the round | GraphQL `mutation publishAllocationRound` | Admin | Turn the round’s allocations into MATCHED applications. Seats are re-checked first; anything that no longer fits is skipped with a reason. |
| Student: my allocations | GraphQL `query myAllocations` | Student (Aarav) | After publishing, a student sees the internship they were allocated (provisional results stay hidden). |

## ML service (direct)

The Python ML service, called directly. Normally only the backend calls it. Every route except health/ready needs the X-API-Key header ({{mlApiKey}}, which must equal API_KEY in ml-service/.env).

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| ML: health | `GET {{mlBaseUrl}}/api/v1/health` | Backend service (X-API-Key) | Is the ML process up? |
| ML: ready | `GET {{mlBaseUrl}}/api/v1/ready` | Backend service (X-API-Key) | Is the embedding model loaded (and the trained ranker)? 503 while models load. |
| ML: rank one student (two-stage) | `POST {{mlBaseUrl}}/api/v1/matching/rank` | Backend service (X-API-Key) | What the backend uses: hard eligibility filter → semantic pre-rank → 8-factor scoring (or the trained ranker) → diversity-aware order. |
| ML: single match (no filter) | `POST {{mlBaseUrl}}/api/v1/matching/single` | Backend service (X-API-Key) | Score one student against every internship, without the eligibility filter. |
| ML: batch match | `POST {{mlBaseUrl}}/api/v1/matching/batch` | Backend service (X-API-Key) | Score many students against many internships in one call. |
| ML: optimise allocation (greedy) | `POST {{mlBaseUrl}}/api/v1/matching/optimize` | Backend service (X-API-Key) | A simple greedy seat assignment. Kept for experiments; the backend’s exact solver (allocation rounds) replaces it. |
| ML: analytics from match results | `POST {{mlBaseUrl}}/api/v1/analytics/generate` | Backend service (X-API-Key) | Summaries (average score, distributions) from a list of match results. |
| ML: train the ranker | `POST {{mlBaseUrl}}/api/v1/training/train` | Backend service (X-API-Key) | Retrain the ranking model on generated (synthetic) data and return its metrics. Overwrites the saved ranker (models/ranker.pkl) used for all future scoring. |
| ML: ranker status | `GET {{mlBaseUrl}}/api/v1/training/status` | Backend service (X-API-Key) | Is a trained ranker loaded, which features it uses, and embedding cache stats. |

## Clean-up & sign out

Deletes the extra records this run created, then signs out. Run last.

| Request | Endpoint | Who | Use case |
|---|---|---|---|
| Delete an application | GraphQL `mutation removeApplication` | Admin | Admins can remove an application. |
| Delete a student profile | GraphQL `mutation removeStudent` | Admin | Admins can remove a student profile (its applications go with it). |
| Delete an internship | GraphQL `mutation removeInternship` | Company (Acme recruiter) | A company deletes one of its own listings. |
| Delete a company | GraphQL `mutation removeCompany` | Admin | Admins can remove a company. |
| Revoke a refresh token | `POST /oauth/revoke` | Anyone (no login) | RFC 7009 revocation: the caller proves possession of the refresh token it wants revoked. |
| Log out | GraphQL `mutation logout` | Admin | Revoke all of the admin’s refresh tokens (access tokens expire on their own within 15 minutes). |

