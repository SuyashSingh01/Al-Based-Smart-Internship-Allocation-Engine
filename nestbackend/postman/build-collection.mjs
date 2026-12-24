#!/usr/bin/env node
/**
 * Builds the Postman collection and the endpoint list from one set of request
 * definitions, and checks every GraphQL operation (and its example variables)
 * against src/schema.gql before writing anything.
 *
 *   cd nestbackend && node postman/build-collection.mjs
 *
 * Outputs (next to this file):
 *   internship-api.postman_collection.json   import into Postman, or give to Postman's AI
 *   ENDPOINTS.md                             every endpoint with who can call it and why
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSchema, execute, parse, validate } from 'graphql';

const here = dirname(fileURLToPath(import.meta.url));
const schema = buildSchema(readFileSync(join(here, '..', 'src', 'schema.gql'), 'utf8'));

// ============================================================================
// Request builders
// ============================================================================

const TOKENS = {
  admin: '{{adminToken}}',
  company: '{{companyToken}}',
  student: '{{studentToken}}',
  newStudent: '{{newStudentToken}}',
  newCompany: '{{newCompanyToken}}',
};
const WHO = {
  admin: 'Admin',
  company: 'Company (Acme recruiter)',
  student: 'Student (Aarav)',
  newStudent: 'Student (newly registered)',
  newCompany: 'Company (newly registered)',
  public: 'Anyone (no login)',
  ml: 'Backend service (X-API-Key)',
  browser: 'Anyone, in a browser',
};

/** A GraphQL request to {{baseUrl}}/graphql. */
function gql({ name, as = 'public', useCase, notes, query, variables, saves, poll }) {
  return {
    kind: 'graphql',
    name,
    as,
    useCase,
    notes,
    query: query.trim(),
    variables,
    saves,
    poll,
    operation: rootField(query),
  };
}

/** A REST request. `base` is 'api' ({{baseUrl}}) or 'ml' ({{mlBaseUrl}}). */
function rest({ name, as = 'public', useCase, notes, method, path, base = 'api', query, json, form, saves, checks = true }) {
  return { kind: 'rest', name, as, useCase, notes, method, path, base, query, json, form, saves, checks };
}

function folder(name, description, items) {
  return { name, description, items };
}

function rootField(query) {
  const op = parse(query).definitions.find((d) => d.kind === 'OperationDefinition');
  return `${op.operation} ${op.selectionSet.selections[0].name.value}`;
}

// ============================================================================
// Shared example data (reused across requests)
// ============================================================================

const mlStudent = (id, over = {}) => ({
  student_id: id,
  name: 'Aarav Sharma',
  skills: ['python', 'machine learning', 'sql', 'pandas'],
  qualification: 'UNDERGRADUATE',
  field_of_study: 'Computer Science',
  cgpa: 8.6,
  location_preference: ['Bangalore', 'Pune'],
  sector_interests: ['Technology'],
  social_category: 'GENERAL',
  district_type: 'URBAN',
  past_internships: 1,
  languages: ['English', 'Hindi'],
  certifications: ['TensorFlow Developer'],
  ...over,
});
const mlInternship = (id, over = {}) => ({
  internship_id: id,
  company_name: 'Acme Technologies',
  title: 'Machine Learning Intern',
  description: 'Build and evaluate ML models for demand forecasting using Python and scikit-learn.',
  required_skills: ['python', 'machine learning', 'sql'],
  preferred_skills: ['pandas', 'scikit-learn'],
  preferred_qualification: 'UNDERGRADUATE',
  sector: 'Technology',
  location: 'Bangalore',
  stipend: 15000,
  duration_months: 6,
  capacity: 3,
  filled_positions: 0,
  min_cgpa: 7.0,
  preferred_fields: ['Computer Science', 'Data Science'],
  required_languages: ['English'],
  ...over,
});
const ML_STUDENTS = [
  mlStudent('s-1'),
  mlStudent('s-2', {
    name: 'Rohit Meena',
    skills: ['excel', 'communication', 'data analysis'],
    field_of_study: 'Economics',
    cgpa: 7.1,
    location_preference: ['Jaipur', 'Delhi'],
    sector_interests: ['Healthcare', 'Government'],
    social_category: 'ST',
    district_type: 'ASPIRATIONAL',
    past_internships: 0,
    certifications: [],
  }),
];
const ML_INTERNSHIPS = [
  mlInternship('i-1'),
  mlInternship('i-2', {
    title: 'Rural Healthcare Operations Intern',
    description: 'Support district health programmes with data collection and reporting.',
    required_skills: ['excel', 'communication'],
    preferred_skills: ['data analysis'],
    sector: 'Healthcare',
    location: 'Jaipur',
    stipend: 10000,
    capacity: 6,
    min_cgpa: 5.5,
    preferred_fields: ['Economics', 'Public Health'],
    required_languages: ['Hindi'],
  }),
];

const STUDENT_PROFILE = `id name email skills qualification fieldOfStudy cgpa locationPreference sectorInterests languages certifications socialCategory districtType pastInternships`;
const ROUND_DETAIL = `id name status totalStudents totalInternships processedStudents failedStudents error createdAt completedAt policy { id name }
    summary {
      studentsConsidered allocatedStudents unallocatedStudents failedStudents studentsWithoutCandidates
      internshipsInPool seatsAvailable seatsAllocated averageScore averagePreferenceRank firstPreferenceCount
      underrepresentedStudents underrepresentedAllocated solverMilliseconds
      quotas { group share target allocated shortfall }
    }`;

// ============================================================================
// The collection, as a story you can run top to bottom on fresh seed data
// ============================================================================

const FOLDERS = [
  folder('01 · Health & discovery', 'Is the backend up, and how do clients discover its token keys? No login needed.', [
    rest({ name: 'Health (full report)', method: 'GET', path: '/health', useCase: 'Check Postgres, Redis, the ML service and memory in one call. Returns 503 if any of them is down (e.g. the ML service is not running).' }),
    rest({ name: 'Liveness probe', method: 'GET', path: '/health/liveness', useCase: 'For Docker/Kubernetes: is the process alive? Never checks dependencies, so a database outage does not cause restarts.' }),
    rest({ name: 'Readiness probe', method: 'GET', path: '/health/readiness', useCase: 'For load balancers: are Postgres and Redis reachable, so this instance can take traffic?' }),
    rest({ name: 'Token signing keys (JWKS)', method: 'GET', path: '/.well-known/jwks.json', useCase: 'Public keys other services use to verify our JWTs (RS256) without sharing a secret.' }),
    rest({ name: 'OpenID discovery document', method: 'GET', path: '/.well-known/openid-configuration', useCase: 'Lets standard OAuth/OIDC client libraries find the token, introspection and JWKS endpoints automatically.' }),
    rest({ name: 'Swagger UI (REST docs)', method: 'GET', path: '/api', useCase: 'Interactive docs for the REST endpoints (OAuth, health, JWKS). Open in a browser. Only available outside production.' }),
  ]),

  folder('02 · Accounts & sign-in', 'Log in as each seeded role, and register fresh accounts. Each request saves its tokens into collection variables, so later requests are authorised automatically.', [
    gql({
      name: 'Log in as admin',
      useCase: 'Get an admin access token. Saves {{adminToken}} and {{adminRefreshToken}}.',
      notes: 'Admins cannot self-register; the seed script creates this account.',
      query: `mutation Login($email: String!, $password: String!) {
  login(loginInput: { email: $email, password: $password }) {
    user { id name email role }
    tokens { accessToken refreshToken accessTokenExpiresIn }
  }
}`,
      variables: { email: '{{adminEmail}}', password: '{{adminPassword}}' },
      saves: { adminToken: 'data.login.tokens.accessToken', adminRefreshToken: 'data.login.tokens.refreshToken' },
    }),
    gql({
      name: 'Log in as company (Acme)',
      useCase: 'Get a token for the seeded recruiter, who owns Acme Technologies and its internships. Saves {{companyToken}}.',
      query: `mutation Login($email: String!, $password: String!) {
  login(loginInput: { email: $email, password: $password }) {
    user { id name role }
    tokens { accessToken }
  }
}`,
      variables: { email: '{{companyEmail}}', password: '{{companyPassword}}' },
      saves: { companyToken: 'data.login.tokens.accessToken' },
    }),
    gql({
      name: 'Log in as student (Aarav)',
      useCase: 'Get a token for the seeded student, who already has a profile. Saves {{studentToken}}.',
      query: `mutation Login($email: String!, $password: String!) {
  login(loginInput: { email: $email, password: $password }) {
    user { id name role }
    tokens { accessToken }
  }
}`,
      variables: { email: '{{studentEmail}}', password: '{{studentPassword}}' },
      saves: { studentToken: 'data.login.tokens.accessToken' },
    }),
    gql({
      name: 'Register a new student',
      useCase: 'Self sign-up as a student (a unique email each time). Saves {{newStudentToken}}; this account has no profile yet.',
      notes: 'Password must be at least 8 characters. role can be STUDENT (default) or COMPANY, never ADMIN.',
      query: `mutation Register($input: RegisterInput!) {
  register(registerInput: $input) {
    user { id name email role }
    tokens { accessToken refreshToken }
  }
}`,
      variables: { input: { name: 'Neha Gupta', email: 'neha.{{$timestamp}}@example.com', password: 'Passw0rd!123', role: 'STUDENT' } },
      saves: { newStudentToken: 'data.register.tokens.accessToken' },
    }),
    gql({
      name: 'Register a new company',
      useCase: 'Self sign-up as a company user. Saves {{newCompanyToken}}; this account has no company profile yet.',
      query: `mutation Register($input: RegisterInput!) {
  register(registerInput: $input) {
    user { id name email role }
    tokens { accessToken }
  }
}`,
      variables: { input: { name: 'Nova Recruiter', email: 'hr.{{$timestamp}}@nova.example.com', password: 'Passw0rd!123', role: 'COMPANY' } },
      saves: { newCompanyToken: 'data.register.tokens.accessToken' },
    }),
    gql({
      name: 'Who am I',
      as: 'admin',
      useCase: 'Return the logged-in user (from the token). Swap the token to check any role.',
      query: `query Me {
  me { id name email role authProvider emailVerified lastLoginAt }
}`,
    }),
    gql({
      name: 'Refresh tokens',
      useCase: 'Exchange a refresh token for a new token pair. The old refresh token stops working (rotation); reusing it revokes the whole session family.',
      query: `mutation Refresh($refreshToken: String!) {
  refreshTokens(refreshToken: $refreshToken) {
    tokens { accessToken refreshToken }
  }
}`,
      variables: { refreshToken: '{{adminRefreshToken}}' },
      saves: { adminToken: 'data.refreshTokens.tokens.accessToken', adminRefreshToken: 'data.refreshTokens.tokens.refreshToken' },
    }),
  ]),

  folder('03 · OAuth 2.0 token service', 'Standard OAuth 2.0 endpoints (RFC 6749 / 7662 / 7009) for scripts and other services. REST, not GraphQL.', [
    rest({
      name: 'Token: password grant',
      method: 'POST',
      path: '/oauth/token',
      form: { grant_type: 'password', username: '{{adminEmail}}', password: '{{adminPassword}}' },
      useCase: 'Log in the OAuth way (form-encoded). Saves {{oauthAccessToken}} and {{oauthRefreshToken}}.',
      saves: { oauthAccessToken: 'access_token', oauthRefreshToken: 'refresh_token' },
    }),
    rest({
      name: 'Token: refresh_token grant',
      method: 'POST',
      path: '/oauth/token',
      form: { grant_type: 'refresh_token', refresh_token: '{{oauthRefreshToken}}' },
      useCase: 'Rotate an OAuth refresh token into a new pair.',
      saves: { oauthAccessToken: 'access_token', oauthRefreshToken: 'refresh_token' },
    }),
    rest({
      name: 'Token: client_credentials grant (needs OAUTH_CLIENTS)',
      method: 'POST',
      path: '/oauth/token',
      form: { grant_type: 'client_credentials', client_id: '{{oauthClientId}}', client_secret: '{{oauthClientSecret}}', scope: 'matching:read' },
      useCase: 'Machine-to-machine token for another service.',
      notes: 'Only works after you register a client in nestbackend/.env, e.g. OAUTH_CLIENTS=reporting:changeme:matching:read, and set {{oauthClientId}} / {{oauthClientSecret}} to match. Without it you get 401 invalid_client.',
      checks: false,
    }),
    rest({
      name: 'Introspect a token',
      method: 'POST',
      path: '/oauth/introspect',
      json: { token: '{{adminToken}}' },
      useCase: 'Ask the auth server whether a token is active and what it contains (subject, role, scopes, expiry).',
    }),
  ]),

  folder('04 · Social login (browser only)', 'These redirect to Google/Facebook and back. Open them in a browser, not Postman. They need GOOGLE_* / META_* credentials in nestbackend/.env.', [
    rest({ name: 'Google sign-in (start)', as: 'browser', method: 'GET', path: '/auth/google', useCase: 'Redirects to Google. After consent Google calls the callback below.', checks: false }),
    rest({ name: 'Google sign-in (callback)', as: 'browser', method: 'GET', path: '/auth/google/callback', useCase: 'Google redirects here. The backend creates or links the user, then redirects to FRONTEND_OAUTH_REDIRECT with tokens (or returns them as JSON).', checks: false }),
    rest({ name: 'Meta sign-in (start)', as: 'browser', method: 'GET', path: '/auth/meta', useCase: 'Redirects to Facebook login.', checks: false }),
    rest({ name: 'Meta sign-in (callback)', as: 'browser', method: 'GET', path: '/auth/meta/callback', useCase: 'Facebook redirects here; same finish as Google.', checks: false }),
  ]),

  folder('05 · Public browsing', 'What anyone can see without logging in.', [
    gql({
      name: 'List internships',
      useCase: 'Browse open internships, newest first. Saves the first one as {{browseInternshipId}}.',
      query: `query Internships($take: Int, $skip: Int) {
  internships(take: $take, skip: $skip) {
    id title companyName sector location durationMonths stipend capacity filledPositions minCgpa isActive requiredSkills
  }
}`,
      variables: { take: 20, skip: 0 },
      saves: { browseInternshipId: 'data.internships.0.id' },
    }),
    gql({
      name: 'Search internships with filters',
      useCase: 'Search title/company/description and filter by sector and location, showing only listings that still have seats.',
      notes: 'Filters: search, sector, location, companyId, onlyActive (default true), onlyWithCapacity (default false), skip, take (max 200).',
      query: `query SearchInternships($search: String, $sector: String, $location: String, $onlyWithCapacity: Boolean, $take: Int) {
  internships(search: $search, sector: $sector, location: $location, onlyWithCapacity: $onlyWithCapacity, take: $take) {
    id title companyName sector location capacity filledPositions
  }
}`,
      variables: { search: 'intern', sector: 'Technology', location: 'Bangalore', onlyWithCapacity: true, take: 20 },
    }),
    gql({
      name: 'Get an internship',
      useCase: 'Full details of one listing, including its company.',
      query: `query Internship($id: ID!) {
  internship(id: $id) {
    id title description companyName sector location durationMonths stipend capacity filledPositions minCgpa
    preferredQualification requiredSkills preferredSkills preferredFields requiredLanguages isActive
    company { id name website headquartersLocation }
  }
}`,
      variables: { id: '{{browseInternshipId}}' },
    }),
    gql({
      name: 'List companies',
      useCase: 'Browse the company directory, optionally searching by name. Saves the first one as {{browseCompanyId}}.',
      query: `query Companies($search: String, $take: Int) {
  companies(search: $search, take: $take) { id name sector headquartersLocation website isVerified }
}`,
      variables: { take: 20 },
      saves: { browseCompanyId: 'data.companies.0.id' },
    }),
    gql({
      name: 'Get a company',
      useCase: 'One company with its internships.',
      query: `query Company($id: ID!) {
  company(id: $id) {
    id name description sector website headquartersLocation isVerified
    internships { id title isActive capacity filledPositions }
  }
}`,
      variables: { id: '{{browseCompanyId}}' },
    }),
  ]),

  folder('06 · Company: profile & internships', 'A company sets up its profile and posts internships. Listings are always posted under the caller’s own company.', [
    gql({
      name: 'Create my company',
      as: 'newCompany',
      useCase: 'A newly registered company user creates their company profile (they become its owner). Saves {{newCompanyId}}.',
      notes: 'A company user can own only one company.',
      query: `mutation CreateCompany($input: CreateCompanyInput!) {
  createCompany(input: $input) { id name sector headquartersLocation website ownerUserId isVerified }
}`,
      variables: { input: { name: 'Nova Analytics {{$timestamp}}', sector: 'Technology', headquartersLocation: 'Hyderabad', website: 'https://nova.example.com', description: 'Data and AI consultancy.' } },
      saves: { newCompanyId: 'data.createCompany.id' },
    }),
    gql({
      name: 'My company',
      as: 'company',
      useCase: 'The caller’s own company with its listings. Saves {{companyId}}.',
      query: `query MyCompany {
  myCompany {
    id name sector website headquartersLocation isVerified
    internships { id title isActive capacity filledPositions }
  }
}`,
      saves: { companyId: 'data.myCompany.id' },
    }),
    gql({
      name: 'Update my company',
      as: 'company',
      useCase: 'Edit the company profile. Only the fields you send change.',
      query: `mutation UpdateCompany($id: ID!, $input: UpdateCompanyInput!) {
  updateCompany(id: $id, input: $input) { id name description website headquartersLocation }
}`,
      variables: { id: '{{companyId}}', input: { description: 'Product engineering company hiring interns across India.' } },
    }),
    gql({
      name: 'Post an internship',
      as: 'company',
      useCase: 'Publish a new listing with skills, location, seats and eligibility rules. Saves {{internshipId}}.',
      notes: 'durationMonths 1–12, minCgpa 0–10, capacity ≥ 1. preferredQualification: DIPLOMA | UNDERGRADUATE | POSTGRADUATE | DOCTORATE.',
      query: `mutation CreateInternship($input: CreateInternshipInput!) {
  createInternship(input: $input) { id title companyName location capacity filledPositions minCgpa isActive }
}`,
      variables: {
        input: {
          title: 'Data Science Intern',
          description: 'Build dashboards and ML models for customer analytics.',
          requiredSkills: ['python', 'sql', 'machine learning'],
          preferredSkills: ['pandas'],
          preferredQualification: 'UNDERGRADUATE',
          sector: 'Technology',
          location: 'Bangalore',
          stipend: 15000,
          durationMonths: 6,
          capacity: 2,
          minCgpa: 6.5,
          preferredFields: ['Computer Science', 'Data Science'],
          requiredLanguages: ['English'],
        },
      },
      saves: { internshipId: 'data.createInternship.id' },
    }),
    gql({
      name: 'Post a second internship',
      as: 'company',
      useCase: 'Another listing, used later to show rejecting an application and closing a listing. Saves {{secondInternshipId}}.',
      query: `mutation CreateInternship($input: CreateInternshipInput!) {
  createInternship(input: $input) { id title location capacity }
}`,
      variables: {
        input: {
          title: 'Backend Developer Intern (Node.js)',
          description: 'Develop GraphQL APIs with Node.js and PostgreSQL.',
          requiredSkills: ['javascript', 'node.js'],
          preferredSkills: ['typescript', 'postgresql'],
          preferredQualification: 'UNDERGRADUATE',
          sector: 'Technology',
          location: 'Pune',
          stipend: 12000,
          durationMonths: 3,
          capacity: 1,
          minCgpa: 6,
        },
      },
      saves: { secondInternshipId: 'data.createInternship.id' },
    }),
    gql({
      name: 'Edit an internship',
      as: 'company',
      useCase: 'Change one field (here the stipend). Fields you leave out, like capacity, stay as they are.',
      notes: 'Capacity can never go below the seats already filled. Companies can only edit their own listings.',
      query: `mutation UpdateInternship($id: ID!, $input: UpdateInternshipInput!) {
  updateInternship(id: $id, input: $input) { id title stipend capacity minCgpa isActive }
}`,
      variables: { id: '{{internshipId}}', input: { stipend: 18000 } },
    }),
    gql({
      name: 'Search student profiles',
      as: 'company',
      useCase: 'Recruiters look for candidates by name or email.',
      query: `query Students($search: String, $take: Int) {
  students(search: $search, take: $take) { id name email fieldOfStudy cgpa skills locationPreference }
}`,
      variables: { search: 'a', take: 20 },
    }),
  ]),

  folder('07 · Student: profile, AI matching & applying', 'A student builds a profile, gets AI recommendations with explanations, and applies.', [
    gql({
      name: 'Create my student profile',
      as: 'newStudent',
      useCase: 'A newly registered student fills in their profile: skills, CGPA, preferences, category and district. Saves {{newStudentId}}.',
      notes: 'cgpa 0–10. socialCategory: GENERAL | OBC | SC | ST | EWS. districtType: URBAN | RURAL | ASPIRATIONAL. One profile per user.',
      query: `mutation CreateStudent($input: CreateStudentInput!) {
  createStudent(input: $input) { ${STUDENT_PROFILE} }
}`,
      variables: {
        input: {
          name: 'Neha Gupta',
          email: 'neha.profile.{{$timestamp}}@example.com',
          skills: ['python', 'sql', 'excel'],
          qualification: 'UNDERGRADUATE',
          fieldOfStudy: 'Statistics',
          cgpa: 8.1,
          locationPreference: ['Bangalore', 'Hyderabad'],
          sectorInterests: ['Technology', 'Finance'],
          socialCategory: 'OBC',
          districtType: 'RURAL',
          pastInternships: 0,
          languages: ['English', 'Hindi'],
          certifications: ['Google Data Analytics'],
        },
      },
      saves: { newStudentId: 'data.createStudent.id' },
    }),
    gql({
      name: 'My student profile',
      as: 'student',
      useCase: 'The caller’s own profile. Saves {{studentId}}.',
      query: `query MyProfile {
  myStudentProfile { ${STUDENT_PROFILE} }
}`,
      saves: { studentId: 'data.myStudentProfile.id' },
    }),
    gql({
      name: 'Update my profile',
      as: 'student',
      useCase: 'Add skills and certifications. Fields you leave out (e.g. social category) stay unchanged.',
      query: `mutation UpdateStudent($id: ID!, $input: UpdateStudentInput!) {
  updateStudent(id: $id, input: $input) { id skills certifications socialCategory districtType }
}`,
      variables: { id: '{{studentId}}', input: { skills: ['python', 'machine learning', 'sql', 'pandas', 'scikit-learn'], certifications: ['TensorFlow Developer'] } },
    }),
    gql({
      name: 'Get AI recommendations',
      as: 'student',
      useCase: 'Rank the student against every open internship right now and save the results. Each match has 8 factor scores and plain-text reasons.',
      notes: 'Needs the ML service running ({{mlBaseUrl}}). Students always rank themselves; admins pass studentId.',
      query: `mutation RunSingleMatch($input: SingleMatchInput!) {
  runSingleMatch(input: $input) {
    studentId studentName totalMatches
    matches {
      internshipId overallScore skillScore qualificationScore locationScore sectorScore diversityScore
      explanation { skills qualification location sector diversity }
      internship { title companyName location }
    }
  }
}`,
      variables: { input: { maxMatches: 5 } },
    }),
    gql({
      name: 'My saved recommendations',
      as: 'student',
      useCase: 'Read the last saved recommendations without calling the ML service again, best score first.',
      query: `query MyMatches($take: Int) {
  myMatches(take: $take) {
    overallScore
    internship { id title companyName location }
    explanation { skills qualification location sector }
  }
}`,
      variables: { take: 10 },
    }),
    gql({
      name: 'Apply to an internship',
      as: 'student',
      useCase: 'Apply with a cover letter. If the student was already matched to it, the match score is attached so the recruiter sees why they fit. Saves {{applicationId}}.',
      notes: 'Fails if the internship is closed or full, or if the student already applied.',
      query: `mutation Apply($input: CreateApplicationInput!) {
  createApplication(input: $input) {
    id status appliedAt
    internship { id title }
    matchScore { overallScore }
  }
}`,
      variables: { input: { internshipId: '{{internshipId}}', coverLetter: 'I have built ML projects with Python and SQL and would love to join your team.' } },
      saves: { applicationId: 'data.createApplication.id' },
    }),
    gql({
      name: 'Apply to a second internship',
      as: 'student',
      useCase: 'A second application, which the company will reject later. Saves {{secondApplicationId}}.',
      query: `mutation Apply($input: CreateApplicationInput!) {
  createApplication(input: $input) { id status internship { title } }
}`,
      variables: { input: { internshipId: '{{secondInternshipId}}' } },
      saves: { secondApplicationId: 'data.createApplication.id' },
    }),
    gql({
      name: 'My applications',
      as: 'student',
      useCase: 'Track every application and its status (PENDING, MATCHED, ACCEPTED, REJECTED, WITHDRAWN).',
      query: `query MyApplications {
  myApplications {
    id status appliedAt respondedAt allocationRoundId
    internship { id title companyName }
    matchScore { overallScore }
  }
}`,
    }),
    gql({
      name: 'Get one application',
      as: 'student',
      useCase: 'One application in detail. Visible to the applicant, the internship’s company and admins only.',
      query: `query Application($id: ID!) {
  application(id: $id) { id status coverLetter appliedAt student { name } internship { title companyName } }
}`,
      variables: { id: '{{applicationId}}' },
    }),
    gql({
      name: 'Applications by student id',
      as: 'student',
      useCase: 'Same list as "My applications", by student id. Students can only pass their own id; admins can pass any.',
      query: `query ApplicationsByStudent($studentId: ID!) {
  applicationsByStudent(studentId: $studentId) { id status internship { title } }
}`,
      variables: { studentId: '{{studentId}}' },
    }),
  ]),

  folder('08 · Company: hiring decisions', 'The company reviews applicants (with match scores) and decides. Accepting takes a seat, safely even under concurrent accepts.', [
    gql({
      name: 'Applicants for my internship',
      as: 'company',
      useCase: 'Everyone who applied to one of my listings, with profile and match score. Applicants from an allocation round have allocationRoundId set.',
      query: `query Applicants($internshipId: ID!) {
  applicationsByInternship(internshipId: $internshipId) {
    id status appliedAt coverLetter allocationRoundId
    student { id name cgpa fieldOfStudy skills }
    matchScore { overallScore explanation { skills qualification } }
  }
}`,
      variables: { internshipId: '{{internshipId}}' },
    }),
    gql({
      name: 'Shortlist an application',
      as: 'company',
      useCase: 'Move an application to MATCHED (shortlisted).',
      query: `mutation UpdateApplicationStatus($id: ID!, $input: UpdateApplicationStatusInput!) {
  updateApplicationStatus(id: $id, input: $input) { id status respondedAt }
}`,
      variables: { id: '{{applicationId}}', input: { status: 'MATCHED' } },
    }),
    gql({
      name: 'Accept an application',
      as: 'company',
      useCase: 'Offer the seat: ACCEPTED, and the internship’s filled seats go up by one. Refused if the internship is already full.',
      query: `mutation UpdateApplicationStatus($id: ID!, $input: UpdateApplicationStatusInput!) {
  updateApplicationStatus(id: $id, input: $input) {
    id status respondedAt
    internship { capacity filledPositions }
  }
}`,
      variables: { id: '{{applicationId}}', input: { status: 'ACCEPTED' } },
    }),
    gql({
      name: 'Reject an application',
      as: 'company',
      useCase: 'Decline an applicant. REJECTED is final.',
      query: `mutation UpdateApplicationStatus($id: ID!, $input: UpdateApplicationStatusInput!) {
  updateApplicationStatus(id: $id, input: $input) { id status respondedAt }
}`,
      variables: { id: '{{secondApplicationId}}', input: { status: 'REJECTED' } },
    }),
    gql({
      name: 'Close an internship',
      as: 'company',
      useCase: 'Stop taking applications by setting isActive to false. Closed listings drop out of matching and allocation.',
      query: `mutation UpdateInternship($id: ID!, $input: UpdateInternshipInput!) {
  updateInternship(id: $id, input: $input) { id title isActive capacity }
}`,
      variables: { id: '{{secondInternshipId}}', input: { isActive: false } },
    }),
    gql({
      name: 'View an applicant’s profile',
      as: 'company',
      useCase: 'A recruiter opens a student’s profile.',
      query: `query Student($id: ID!) {
  student(id: $id) { id name fieldOfStudy cgpa skills certifications languages }
}`,
      variables: { id: '{{studentId}}' },
    }),
  ]),

  folder('09 · Student: after the decision', 'The student sees the outcome and can withdraw.', [
    gql({
      name: 'Check my application statuses',
      as: 'student',
      useCase: 'See the company’s decisions (one ACCEPTED, one REJECTED after the previous folder).',
      query: `query MyApplicationStatuses {
  myApplications { id status respondedAt internship { title } }
}`,
    }),
    gql({
      name: 'Withdraw an application',
      as: 'student',
      useCase: 'Withdraw; withdrawing an ACCEPTED application gives the seat back to the internship.',
      query: `mutation Withdraw($id: ID!) {
  withdrawApplication(id: $id) {
    id status
    internship { capacity filledPositions }
  }
}`,
      variables: { id: '{{applicationId}}' },
    }),
  ]),

  folder('10 · Admin: users, records & stats', 'Platform administration.', [
    gql({
      name: 'List users',
      as: 'admin',
      useCase: 'All accounts, optionally filtered by role (ADMIN, COMPANY, STUDENT).',
      query: `query Users($role: UserRole, $take: Int) {
  users(role: $role, take: $take) { id name email role authProvider emailVerified lastLoginAt }
}`,
      variables: { role: 'STUDENT', take: 20 },
    }),
    gql({
      name: 'List student profiles (admin)',
      as: 'admin',
      useCase: 'All student profiles with category and district, searchable by name or email.',
      query: `query Students($search: String, $take: Int) {
  students(search: $search, take: $take) { id name email cgpa socialCategory districtType pastInternships }
}`,
      variables: { take: 50 },
    }),
    gql({
      name: 'Get a student with applications',
      as: 'admin',
      useCase: 'One student’s full profile and their applications.',
      query: `query StudentDetail($id: ID!) {
  student(id: $id) {
    ${STUDENT_PROFILE}
    applications { id status internshipId }
  }
}`,
      variables: { id: '{{studentId}}' },
    }),
    gql({
      name: 'Create a student profile for someone',
      as: 'admin',
      useCase: 'Admins can create profiles on behalf of students (e.g. bulk onboarding). Saves {{adminCreatedStudentId}}.',
      query: `mutation CreateStudent($input: CreateStudentInput!) {
  createStudent(input: $input) { id name email socialCategory districtType }
}`,
      variables: {
        input: {
          name: 'Ravi Kumar',
          email: 'ravi.{{$timestamp}}@example.com',
          skills: ['excel', 'communication'],
          qualification: 'DIPLOMA',
          fieldOfStudy: 'Commerce',
          cgpa: 6.9,
          locationPreference: ['Jaipur'],
          sectorInterests: ['Healthcare'],
          socialCategory: 'SC',
          districtType: 'ASPIRATIONAL',
        },
      },
      saves: { adminCreatedStudentId: 'data.createStudent.id' },
    }),
    gql({
      name: 'All applications',
      as: 'admin',
      useCase: 'Every application on the platform, newest first.',
      query: `query AllApplications($take: Int) {
  applications(take: $take) { id status appliedAt student { name } internship { title companyName } }
}`,
      variables: { take: 50 },
    }),
    gql({
      name: 'Platform statistics',
      as: 'admin',
      useCase: 'Dashboard numbers: users, seats, applications by status, match quality, under-represented students matched, internships by sector. Cached for 30 seconds.',
      query: `query PlatformStats {
  platformStats {
    users students companies internships activeInternships totalSeats filledSeats applications
    applicationsByStatus { key count }
    matchScores avgMatchScore underrepresentedStudentsMatched
    internshipsBySector { key count }
  }
}`,
    }),
    gql({
      name: 'ML service health (via backend)',
      as: 'admin',
      useCase: 'Can the backend reach the ML service? true or false.',
      query: `query MlHealth {
  checkMLServiceHealth
}`,
    }),
    gql({
      name: 'Top matches for a student',
      as: 'admin',
      useCase: 'Any student’s saved recommendations, best first.',
      query: `query TopMatches($studentId: ID!, $take: Int) {
  topMatchesForStudent(studentId: $studentId, take: $take) { overallScore internship { title companyName } }
}`,
      variables: { studentId: '{{studentId}}', take: 10 },
    }),
  ]),

  folder('11 · Admin: batch matching', 'Rank many students in the background (up to 1,000 per job). Live progress is also pushed over WebSocket (see the collection description).', [
    gql({
      name: 'Start a batch match',
      as: 'admin',
      useCase: 'Queue a background ranking job and return at once. Omit studentIds to rank everyone. Saves {{jobId}}.',
      notes: 'Needs the ML service running.',
      query: `mutation StartBatchMatch($input: MatchRequestInput!) {
  startBatchMatch(input: $input) { id status totalStudents correlationId createdAt }
}`,
      variables: { input: { studentIds: ['{{studentId}}', '{{newStudentId}}'], maxMatchesPerStudent: 5, minScoreThreshold: 0.3, diversityBoost: true } },
      saves: { jobId: 'data.startBatchMatch.id' },
    }),
    gql({
      name: 'Batch job status (waits until finished)',
      as: 'admin',
      useCase: 'Progress and result of a job. In the Collection Runner this request repeats every 1.5 s until the job is COMPLETED or FAILED.',
      query: `query MatchingJobStatus($jobId: ID!) {
  matchingJobStatus(jobId: $jobId) { id status totalStudents processedStudents failedStudents error result completedAt }
}`,
      variables: { jobId: '{{jobId}}' },
      poll: { path: 'data.matchingJobStatus.status', while: ['PENDING', 'PROCESSING'] },
    }),
    gql({
      name: 'List batch jobs',
      as: 'admin',
      useCase: 'Recent batch jobs, newest first.',
      query: `query MatchingJobs($take: Int) {
  matchingJobs(take: $take) { id status totalStudents processedStudents failedStudents createdAt completedAt }
}`,
      variables: { take: 10 },
    }),
  ]),

  folder('12 · Admin: reservation policies & allocation rounds', 'Assign real seats across the whole cohort at once (an exact solver: most students placed, then quotas met, then best total score). Review, check fairness, then publish.', [
    gql({
      name: 'Create a reservation policy',
      as: 'admin',
      useCase: 'Reserve a minimum share of placements for groups. Policies can’t be edited, only replaced, so every round is auditable. Saves {{policyId}}.',
      notes: 'dimension SOCIAL_CATEGORY → groups SC, ST, OBC, EWS. dimension DISTRICT_TYPE → groups RURAL, ASPIRATIONAL. Shares are 0–1 and add up to at most 1. The shares here are illustrative.',
      query: `mutation CreateAllocationPolicy($input: CreateAllocationPolicyInput!) {
  createAllocationPolicy(input: $input) { id name dimension reservations { group share } createdAt }
}`,
      variables: {
        input: {
          name: 'Vertical reservation (example)',
          description: 'Illustrative shares: SC 15%, ST 7.5%, OBC 27%, EWS 10%.',
          dimension: 'SOCIAL_CATEGORY',
          reservations: [
            { group: 'SC', share: 0.15 },
            { group: 'ST', share: 0.075 },
            { group: 'OBC', share: 0.27 },
            { group: 'EWS', share: 0.1 },
          ],
        },
      },
      saves: { policyId: 'data.createAllocationPolicy.id' },
    }),
    gql({
      name: 'List reservation policies',
      as: 'admin',
      useCase: 'All policies, newest first.',
      query: `query AllocationPolicies {
  allocationPolicies { id name dimension reservations { group share } createdAt }
}`,
    }),
    gql({
      name: 'Get a reservation policy',
      as: 'admin',
      useCase: 'One policy.',
      query: `query AllocationPolicy($id: ID!) {
  allocationPolicy(id: $id) { id name description dimension reservations { group share } createdBy createdAt }
}`,
      variables: { id: '{{policyId}}' },
    }),
    gql({
      name: 'Start a trial round (no policy)',
      as: 'admin',
      useCase: 'Queue a round over everyone waiting and every open internship, without quotas. It is cancelled by the next request. Saves {{trialRoundId}}.',
      notes: 'Only one round can be pending or running at a time. Needs the ML service.',
      query: `mutation StartAllocationRound($input: StartAllocationRoundInput!) {
  startAllocationRound(input: $input) { id name status totalStudents totalInternships policy { name } }
}`,
      variables: { input: { name: 'Trial round (cancelled)', preferencesPerStudent: 10, minScoreThreshold: 0.3 } },
      saves: { trialRoundId: 'data.startAllocationRound.id' },
    }),
    gql({
      name: 'Cancel a round',
      as: 'admin',
      useCase: 'Discard a round that is pending, running, completed or failed. Published rounds can’t be cancelled.',
      query: `mutation CancelAllocationRound($id: ID!) {
  cancelAllocationRound(id: $id) { id status }
}`,
      variables: { id: '{{trialRoundId}}' },
    }),
    gql({
      name: 'Start a round with the policy',
      as: 'admin',
      useCase: 'Queue the real round with reservation quotas. Optional: studentIds / internshipIds to limit it. Saves {{roundId}}.',
      query: `mutation StartAllocationRound($input: StartAllocationRoundInput!) {
  startAllocationRound(input: $input) { id name status totalStudents totalInternships policy { id name } }
}`,
      variables: { input: { name: 'Summer 2027 · round 1', policyId: '{{policyId}}', preferencesPerStudent: 20, minScoreThreshold: 0.3, diversityBoost: true } },
      saves: { roundId: 'data.startAllocationRound.id' },
    }),
    gql({
      name: 'Round status (waits until finished)',
      as: 'admin',
      useCase: 'Progress and summary (placed, seats, scores, quota outcomes). In the Collection Runner this request repeats every 1.5 s until the round is COMPLETED or FAILED.',
      query: `query AllocationRound($id: ID!) {
  allocationRound(id: $id) {
    ${ROUND_DETAIL}
  }
}`,
      variables: { id: '{{roundId}}' },
      poll: { path: 'data.allocationRound.status', while: ['PENDING', 'RUNNING'] },
    }),
    gql({
      name: 'List rounds',
      as: 'admin',
      useCase: 'Recent rounds with status and publish counts.',
      query: `query AllocationRounds($take: Int) {
  allocationRounds(take: $take) { id name status totalStudents publishedCount skippedCount createdAt policy { name } }
}`,
      variables: { take: 10 },
    }),
    gql({
      name: 'Round results (one row per student)',
      as: 'admin',
      useCase: 'Who got which internship, with score and preference rank, or why they weren’t placed. Best score first.',
      query: `query AllocationResults($roundId: ID!, $take: Int) {
  allocationResults(roundId: $roundId, take: $take) {
    status score preferenceRank candidateCount reason socialCategory districtType
    student { id name }
    internship { title companyName location }
  }
}`,
      variables: { roundId: '{{roundId}}', take: 100 },
    }),
    gql({
      name: 'Only unplaced students',
      as: 'admin',
      useCase: 'Filter results by status (ALLOCATED, UNALLOCATED, PUBLISHED, SKIPPED), here everyone without a seat and the reason.',
      query: `query UnplacedStudents($roundId: ID!, $status: AllocationStatus) {
  allocationResults(roundId: $roundId, status: $status) { reason candidateCount student { name } }
}`,
      variables: { roundId: '{{roundId}}', status: 'UNALLOCATED' },
    }),
    gql({
      name: 'Fairness report',
      as: 'admin',
      useCase: 'Selection rate per social category and district, impact ratio against the best-off group, and flags for groups under the four-fifths (0.8) rule or unmet quotas.',
      query: `query AllocationFairness($roundId: ID!) {
  allocationFairness(roundId: $roundId) {
    considered allocated flags
    quotas { group share target allocated shortfall }
    bySocialCategory { group considered withCandidates allocated published selectionRate impactRatio shareOfAllocated averageScore }
    byDistrictType { group considered allocated selectionRate impactRatio }
  }
}`,
      variables: { roundId: '{{roundId}}' },
    }),
    gql({
      name: 'Publish the round',
      as: 'admin',
      useCase: 'Turn the round’s allocations into MATCHED applications. Seats are re-checked first; anything that no longer fits is skipped with a reason.',
      query: `mutation PublishAllocationRound($id: ID!) {
  publishAllocationRound(id: $id) { id status publishedCount skippedCount publishedAt }
}`,
      variables: { id: '{{roundId}}' },
    }),
    gql({
      name: 'Student: my allocations',
      as: 'student',
      useCase: 'After publishing, a student sees the internship they were allocated (provisional results stay hidden).',
      query: `query MyAllocations {
  myAllocations { status score preferenceRank roundId internship { title companyName location } }
}`,
    }),
  ]),

  folder('13 · ML service (direct)', 'The Python ML service, called directly. Normally only the backend calls it. Every route except health/ready needs the X-API-Key header ({{mlApiKey}}, which must equal API_KEY in ml-service/.env).', [
    rest({ name: 'ML: health', as: 'ml', base: 'ml', method: 'GET', path: '/api/v1/health', useCase: 'Is the ML process up?' }),
    rest({ name: 'ML: ready', as: 'ml', base: 'ml', method: 'GET', path: '/api/v1/ready', useCase: 'Is the embedding model loaded (and the trained ranker)? 503 while models load.' }),
    rest({
      name: 'ML: rank one student (two-stage)',
      as: 'ml',
      base: 'ml',
      method: 'POST',
      path: '/api/v1/matching/rank',
      useCase: 'What the backend uses: hard eligibility filter → semantic pre-rank → 8-factor scoring (or the trained ranker) → diversity-aware order.',
      json: { student: ML_STUDENTS[0], internships: ML_INTERNSHIPS, max_matches: 5, min_score: 0.3, candidate_pool_size: 100, apply_hard_filter: true, use_trained_ranker: true, diversity_boost: true },
    }),
    rest({
      name: 'ML: single match (no filter)',
      as: 'ml',
      base: 'ml',
      method: 'POST',
      path: '/api/v1/matching/single',
      useCase: 'Score one student against every internship, without the eligibility filter.',
      json: { student: ML_STUDENTS[0], internships: ML_INTERNSHIPS, max_matches: 5 },
    }),
    rest({
      name: 'ML: batch match',
      as: 'ml',
      base: 'ml',
      method: 'POST',
      path: '/api/v1/matching/batch',
      useCase: 'Score many students against many internships in one call.',
      json: { students: ML_STUDENTS, internships: ML_INTERNSHIPS, diversity_boost: true, max_matches_per_student: 5, min_score_threshold: 0.3 },
    }),
    rest({
      name: 'ML: optimise allocation (greedy)',
      as: 'ml',
      base: 'ml',
      method: 'POST',
      path: '/api/v1/matching/optimize',
      query: { diversity_boost: 'true' },
      useCase: 'A simple greedy seat assignment. Kept for experiments; the backend’s exact solver (allocation rounds) replaces it.',
      json: { students: ML_STUDENTS, internships: ML_INTERNSHIPS },
    }),
    rest({
      name: 'ML: analytics from match results',
      as: 'ml',
      base: 'ml',
      method: 'POST',
      path: '/api/v1/analytics/generate',
      useCase: 'Summaries (average score, distributions) from a list of match results.',
      json: {
        match_results: [
          {
            student_id: 's-1',
            student_name: 'Aarav Sharma',
            total_matches: 1,
            matches: [
              {
                student_id: 's-1',
                internship_id: 'i-1',
                overall_score: 0.86,
                skill_score: 0.9,
                qualification_score: 0.85,
                location_score: 1,
                sector_score: 1,
                diversity_score: 0.5,
                explanation: { skills: 'semantic=0.91, overlap=3/3', location: 'exact match', sector: 'exact match', diversity: 'none' },
              },
            ],
          },
        ],
      },
    }),
    rest({
      name: 'ML: train the ranker',
      as: 'ml',
      base: 'ml',
      method: 'POST',
      path: '/api/v1/training/train',
      useCase: 'Retrain the ranking model on generated (synthetic) data and return its metrics.',
      notes: 'Overwrites the saved ranker (models/ranker.pkl) used for all future scoring.',
      json: { n_samples: 2000, random_seed: 42 },
    }),
    rest({ name: 'ML: ranker status', as: 'ml', base: 'ml', method: 'GET', path: '/api/v1/training/status', useCase: 'Is a trained ranker loaded, which features it uses, and embedding cache stats.' }),
  ]),

  folder('14 · Clean-up & sign out', 'Deletes the extra records this run created, then signs out. Run last.', [
    gql({ name: 'Delete an application', as: 'admin', useCase: 'Admins can remove an application.', query: `mutation RemoveApplication($id: ID!) {\n  removeApplication(id: $id)\n}`, variables: { id: '{{secondApplicationId}}' } }),
    gql({ name: 'Delete a student profile', as: 'admin', useCase: 'Admins can remove a student profile (its applications go with it).', query: `mutation RemoveStudent($id: ID!) {\n  removeStudent(id: $id)\n}`, variables: { id: '{{adminCreatedStudentId}}' } }),
    gql({ name: 'Delete an internship', as: 'company', useCase: 'A company deletes one of its own listings.', query: `mutation RemoveInternship($id: ID!) {\n  removeInternship(id: $id)\n}`, variables: { id: '{{secondInternshipId}}' } }),
    gql({ name: 'Delete a company', as: 'admin', useCase: 'Admins can remove a company.', query: `mutation RemoveCompany($id: ID!) {\n  removeCompany(id: $id)\n}`, variables: { id: '{{newCompanyId}}' } }),
    rest({ name: 'Revoke a refresh token', method: 'POST', path: '/oauth/revoke', json: { token: '{{oauthRefreshToken}}' }, useCase: 'RFC 7009 revocation: the caller proves possession of the refresh token it wants revoked.' }),
    gql({ name: 'Log out', as: 'admin', useCase: 'Revoke all of the admin’s refresh tokens (access tokens expire on their own within 15 minutes).', query: `mutation Logout {\n  logout\n}` }),
  ]),
];

const VARIABLES = [
  ['baseUrl', 'http://localhost:3000', 'NestJS backend (GraphQL at /graphql)'],
  ['mlBaseUrl', 'http://localhost:8000', 'Python ML service'],
  ['mlApiKey', 'your-secret-api-key-here', 'Must equal API_KEY in ml-service/.env (ML_SERVICE_API_KEY in nestbackend/.env)'],
  ['adminEmail', 'admin@internship.local', 'Seeded admin (npm run seed). Dev defaults; change if you set SEED_ADMIN_PASSWORD'],
  ['adminPassword', 'Admin@12345', ''],
  ['companyEmail', 'recruiter@acme.local', 'Seeded company user (owns Acme Technologies)'],
  ['companyPassword', 'Passw0rd!123', ''],
  ['studentEmail', 'student@internship.local', 'Seeded student (Aarav Sharma, has a profile)'],
  ['studentPassword', 'Passw0rd!123', ''],
  ['oauthClientId', 'reporting', 'Only for the client_credentials request; must match OAUTH_CLIENTS'],
  ['oauthClientSecret', 'changeme', ''],
  // Filled in by test scripts as you go:
  ...[
    'adminToken', 'adminRefreshToken', 'companyToken', 'studentToken', 'newStudentToken', 'newCompanyToken',
    'oauthAccessToken', 'oauthRefreshToken', 'browseInternshipId', 'browseCompanyId', 'companyId', 'newCompanyId',
    'internshipId', 'secondInternshipId', 'studentId', 'newStudentId', 'adminCreatedStudentId', 'applicationId',
    'secondApplicationId', 'jobId', 'policyId', 'trialRoundId', 'roundId',
  ].map((key) => [key, '', 'Set automatically by a request’s test script']),
  ['pollTries', '0', 'Internal: retry counter for the "waits until finished" requests'],
];

const COLLECTION_DESCRIPTION = `Every endpoint of the AI-based Smart Internship Allocation Engine, with its use case.

**APIs**
- **GraphQL** (the main API): \`POST {{baseUrl}}/graphql\`. Bodies use Postman's GraphQL mode.
- **REST**: health, OAuth 2.0 token service, JWKS, social login.
- **ML service** (Python): \`{{mlBaseUrl}}\`, protected by the \`X-API-Key\` header.

**How to use**
1. Start Postgres, Redis, the ML service and the backend, then run \`npm run seed\` once for demo data.
2. Send the requests in **02 · Accounts & sign-in** first. They save tokens into collection variables, and every other request picks the right token automatically.
3. Folders are ordered as a story (company posts → student applies → company decides → admin allocates). Each request saves the IDs the next ones need.
4. To run everything: **Run collection** with a delay of about **400 ms** between requests. Login endpoints are rate-limited to 3 per second.

**Roles:** ADMIN (seeded), COMPANY, STUDENT. Each request's description says who can call it.

**Live progress (WebSocket):** not storable in a collection. In Postman: New → Socket.IO → \`{{baseUrl}}/matching\`, add the auth \`{ "token": "{{adminToken}}" }\` in the handshake, emit \`subscribeJob\` with a job or round id, and listen for \`jobUpdate\`. Admins only.

Generated by \`nestbackend/postman/build-collection.mjs\` from the GraphQL schema. Re-run it after API changes.`;

// ============================================================================
// Validation: every GraphQL operation and its example variables must fit the schema
// ============================================================================

const SAMPLE_VALUES = { $timestamp: '1700000000' };
const sampleFor = (name) => SAMPLE_VALUES[name] ?? (/Id$/.test(name) ? '00000000-0000-4000-8000-000000000001' : `sample-${name}`);
const fillPlaceholders = (text) => text.replace(/\{\{([$\w]+)\}\}/g, (_, name) => sampleFor(name));

async function validateGraphql(item) {
  const document = parse(item.query);
  const errors = validate(schema, document);
  if (errors.length) throw new Error(`${item.name}: ${errors.map((e) => e.message).join('; ')}`);
  const variableValues = item.variables ? JSON.parse(fillPlaceholders(JSON.stringify(item.variables))) : {};
  const result = await execute({ schema, document, variableValues, rootValue: {} });
  const variableErrors = (result.errors ?? []).filter((e) => e.message.startsWith('Variable "'));
  if (variableErrors.length) throw new Error(`${item.name}: ${variableErrors.map((e) => e.message).join('; ')}`);
}

// ============================================================================
// Postman JSON (collection format v2.1)
// ============================================================================

function auth(as) {
  if (TOKENS[as]) return { type: 'bearer', bearer: [{ key: 'token', value: TOKENS[as], type: 'string' }] };
  if (as === 'ml') {
    return {
      type: 'apikey',
      apikey: [
        { key: 'key', value: 'X-API-Key', type: 'string' },
        { key: 'value', value: '{{mlApiKey}}', type: 'string' },
        { key: 'in', value: 'header', type: 'string' },
      ],
    };
  }
  return { type: 'noauth' };
}

function url(base, path, query) {
  const host = base === 'ml' ? '{{mlBaseUrl}}' : '{{baseUrl}}';
  const q = Object.entries(query ?? {}).map(([key, value]) => ({ key, value }));
  const raw = `${host}${path}${q.length ? `?${q.map(({ key, value }) => `${key}=${value}`).join('&')}` : ''}`;
  return { raw, host: [host], path: path.split('/').filter(Boolean), ...(q.length ? { query: q } : {}) };
}

function testScript(item) {
  const lines = [
    'const json = (() => { try { return pm.response.json(); } catch (e) { return undefined; } })();',
    "const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);",
  ];
  if (item.checks !== false) {
    lines.push("pm.test('HTTP status is 2xx', () => pm.expect(pm.response.code).to.be.within(200, 299));");
    if (item.kind === 'graphql') {
      lines.push("pm.test('No GraphQL errors', () => pm.expect(json && json.errors, JSON.stringify(json && json.errors)).to.be.undefined);");
    }
  }
  for (const [variable, path] of Object.entries(item.saves ?? {})) {
    lines.push(`{ const v = get(json, '${path}'); if (v !== undefined && v !== null) pm.collectionVariables.set('${variable}', v); }`);
  }
  if (item.poll) {
    lines.push(
      `// Collection Runner: repeat this request until the status is final (max 40 tries).`,
      `const status = get(json, '${item.poll.path}');`,
      `const tries = Number(pm.collectionVariables.get('pollTries') || 0);`,
      `if (${JSON.stringify(item.poll.while)}.includes(status) && tries < 40) {`,
      `  pm.collectionVariables.set('pollTries', tries + 1);`,
      `  setTimeout(() => {}, 1500);`,
      `  if (pm.execution && pm.execution.setNextRequest) pm.execution.setNextRequest(pm.info.requestName);`,
      `  else postman.setNextRequest(pm.info.requestName);`,
      `} else {`,
      `  pm.collectionVariables.set('pollTries', 0);`,
      `}`,
    );
  }
  return lines;
}

function description(item) {
  return [`**Who:** ${WHO[item.as] ?? item.as}`, `**Use case:** ${item.useCase}`, item.notes && `**Notes:** ${item.notes}`]
    .filter(Boolean)
    .join('\n\n');
}

function toPostmanRequest(item) {
  const request =
    item.kind === 'graphql'
      ? {
          method: 'POST',
          header: [],
          body: { mode: 'graphql', graphql: { query: item.query, variables: JSON.stringify(item.variables ?? {}, null, 2) } },
          url: url('api', '/graphql'),
        }
      : {
          method: item.method,
          header: item.json ? [{ key: 'Content-Type', value: 'application/json' }] : [],
          ...(item.json && { body: { mode: 'raw', raw: JSON.stringify(item.json, null, 2), options: { raw: { language: 'json' } } } }),
          ...(item.form && { body: { mode: 'urlencoded', urlencoded: Object.entries(item.form).map(([key, value]) => ({ key, value, type: 'text' })) } }),
          url: url(item.base, item.path, item.query),
        };
  return {
    name: item.name,
    event: [{ listen: 'test', script: { type: 'text/javascript', exec: testScript(item) } }],
    request: { auth: auth(item.as), ...request, description: description(item) },
    response: [],
  };
}

function toCollection() {
  return {
    info: {
      name: 'AI Internship Allocation API',
      description: COLLECTION_DESCRIPTION,
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    auth: { type: 'noauth' },
    variable: VARIABLES.map(([key, value, desc]) => ({ key, value, type: 'string', ...(desc && { description: desc }) })),
    item: FOLDERS.map((f) => ({ name: f.name, description: f.description, item: f.items.map(toPostmanRequest) })),
  };
}

// ============================================================================
// ENDPOINTS.md
// ============================================================================

function toMarkdown() {
  const total = FOLDERS.reduce((n, f) => n + f.items.length, 0);
  const lines = [
    '# API endpoints',
    '',
    `Every endpoint with who can call it and what it is for (${total} requests). Generated from \`postman/build-collection.mjs\`; the same definitions build \`internship-api.postman_collection.json\`.`,
    '',
    '- **GraphQL:** `POST {{baseUrl}}/graphql` (default `http://localhost:3000/graphql`); the endpoint column shows the operation.',
    '- **REST:** the method and path. **ML service:** `{{mlBaseUrl}}` (default `http://localhost:8000`), with the `X-API-Key` header.',
    '',
  ];
  for (const f of FOLDERS) {
    lines.push(`## ${f.name.replace(/^\d+ · /, '')}`, '', f.description, '', '| Request | Endpoint | Who | Use case |', '|---|---|---|---|');
    for (const item of f.items) {
      const endpoint = item.kind === 'graphql' ? `GraphQL \`${item.operation}\`` : `\`${item.method} ${item.base === 'ml' ? '{{mlBaseUrl}}' : ''}${item.path}\``;
      const useCase = [item.useCase, item.notes].filter(Boolean).join(' ').replace(/\|/g, '\\|').replace(/\{\{(\w+)\}\}/g, '`$1`');
      lines.push(`| ${item.name} | ${endpoint} | ${WHO[item.as] ?? item.as} | ${useCase} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// ============================================================================

const allItems = FOLDERS.flatMap((f) => f.items);
const names = allItems.map((i) => i.name);
const duplicate = names.find((n, i) => names.indexOf(n) !== i);
if (duplicate) throw new Error(`Request names must be unique (polling uses them): "${duplicate}"`);

for (const item of allItems.filter((i) => i.kind === 'graphql')) await validateGraphql(item);

writeFileSync(join(here, 'internship-api.postman_collection.json'), `${JSON.stringify(toCollection(), null, 2)}\n`);
writeFileSync(join(here, 'ENDPOINTS.md'), `${toMarkdown()}\n`);
console.log(
  `Wrote ${allItems.length} requests in ${FOLDERS.length} folders ` +
    `(${allItems.filter((i) => i.kind === 'graphql').length} GraphQL operations validated against src/schema.gql).`,
);
