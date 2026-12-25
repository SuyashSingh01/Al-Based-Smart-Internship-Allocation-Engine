/**
 * Client-side types for the GraphQL API. They mirror
 * `nestbackend/src/schema.gql`; keep the two in sync when the schema changes.
 * Relations are optional because each query only loads some of them.
 */

export type UserRole = 'ADMIN' | 'COMPANY' | 'STUDENT';
export type QualificationLevel = 'DIPLOMA' | 'UNDERGRADUATE' | 'POSTGRADUATE' | 'DOCTORATE';
export type SocialCategory = 'GENERAL' | 'OBC' | 'SC' | 'ST' | 'EWS';
export type DistrictType = 'URBAN' | 'RURAL' | 'ASPIRATIONAL';
export type ApplicationStatus = 'PENDING' | 'MATCHED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';
export type JobStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type AllocationRoundStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'PUBLISHED'
  | 'CANCELLED';
export type AllocationStatus = 'ALLOCATED' | 'UNALLOCATED' | 'PUBLISHED' | 'SKIPPED';
export type PolicyDimension = 'SOCIAL_CATEGORY' | 'DISTRICT_TYPE';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole | null;
  authProvider: string;
  avatarUrl?: string | null;
  emailVerified: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: number;
}

export interface AuthResponse {
  user: User;
  tokens: TokenPair;
}

export interface Company {
  id: string;
  name: string;
  sector?: string | null;
  description?: string | null;
  website?: string | null;
  logoUrl?: string | null;
  headquartersLocation?: string | null;
  isVerified: boolean;
  ownerUserId?: string | null;
  createdAt: string;
  internships?: Internship[] | null;
}

export interface Internship {
  id: string;
  title: string;
  description: string;
  companyId?: string | null;
  companyName: string;
  sector: string;
  location: string;
  durationMonths: number;
  stipend?: number | null;
  capacity: number;
  filledPositions: number;
  isActive: boolean;
  minCgpa: number;
  preferredQualification: QualificationLevel;
  requiredSkills: string[];
  preferredSkills?: string[] | null;
  preferredFields?: string[] | null;
  requiredLanguages?: string[] | null;
  createdAt: string;
  company?: Company | null;
}

export interface Student {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  skills: string[];
  qualification: QualificationLevel;
  fieldOfStudy: string;
  cgpa: number;
  locationPreference: string[];
  sectorInterests: string[];
  languages?: string[] | null;
  certifications?: string[] | null;
  pastInternships: number;
  resumeUrl?: string | null;
  socialCategory: SocialCategory;
  districtType: DistrictType;
  userId?: string | null;
  createdAt: string;
  applications?: Application[] | null;
}

export interface MatchExplanation {
  skills?: string | null;
  qualification?: string | null;
  location?: string | null;
  sector?: string | null;
  field?: string | null;
  certifications?: string | null;
  languages?: string | null;
  diversity?: string | null;
  ranker?: string | null;
  weightedScore?: string | null;
}

export interface MatchScore {
  id: string;
  studentId: string;
  internshipId: string;
  overallScore: number;
  skillScore: number;
  qualificationScore: number;
  locationScore: number;
  sectorScore: number;
  fieldScore?: number | null;
  certificationScore?: number | null;
  languageScore?: number | null;
  diversityScore: number;
  rankerScore?: number | null;
  explanation?: MatchExplanation | null;
  applicationId?: string | null;
  createdAt: string;
  internship?: Internship | null;
}

export interface Application {
  id: string;
  status: ApplicationStatus;
  coverLetter?: string | null;
  appliedAt: string;
  respondedAt?: string | null;
  allocationRoundId?: string | null;
  internshipId: string;
  studentId: string;
  internship?: Internship | null;
  student?: Student | null;
  matchScore?: Pick<MatchScore, 'id' | 'overallScore'> | null;
}

export interface MatchingJobResult {
  totalStudentsProcessed?: number;
  totalMatchesGenerated?: number;
  failedStudents?: number;
}

export interface MatchingJob {
  id: string;
  type: string;
  status: JobStatus;
  totalStudents: number;
  processedStudents: number;
  failedStudents: number;
  error?: string | null;
  result?: MatchingJobResult | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface Reservation {
  group: string;
  share: number;
}

export interface AllocationPolicy {
  id: string;
  name: string;
  description?: string | null;
  dimension: PolicyDimension;
  reservations: Reservation[];
  createdAt: string;
}

export interface QuotaOutcome {
  group: string;
  share: number;
  target: number;
  allocated: number;
  shortfall: number;
}

export interface AllocationSummary {
  studentsConsidered: number;
  allocatedStudents: number;
  unallocatedStudents: number;
  studentsWithoutCandidates: number;
  failedStudents: number;
  seatsAvailable: number;
  seatsAllocated: number;
  internshipsInPool: number;
  averageScore?: number | null;
  averagePreferenceRank?: number | null;
  firstPreferenceCount: number;
  underrepresentedStudents: number;
  underrepresentedAllocated: number;
  solverMilliseconds: number;
  quotas?: QuotaOutcome[] | null;
}

export interface AllocationRound {
  id: string;
  name: string;
  status: AllocationRoundStatus;
  diversityBoost: boolean;
  minScoreThreshold: number;
  preferencesPerStudent: number;
  totalStudents: number;
  totalInternships: number;
  processedStudents: number;
  failedStudents: number;
  publishedCount: number;
  skippedCount: number;
  error?: string | null;
  policy?: AllocationPolicy | null;
  summary?: AllocationSummary | null;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  publishedAt?: string | null;
}

export interface Allocation {
  id: string;
  roundId: string;
  status: AllocationStatus;
  score?: number | null;
  preferenceRank?: number | null;
  candidateCount: number;
  reason?: string | null;
  socialCategory?: SocialCategory | null;
  districtType?: DistrictType | null;
  studentId: string;
  internshipId?: string | null;
  student?: Pick<Student, 'id' | 'name' | 'email'> | null;
  internship?: Internship | null;
  createdAt: string;
}

export interface FairnessGroup {
  group: string;
  considered: number;
  withCandidates: number;
  allocated: number;
  published: number;
  selectionRate?: number | null;
  impactRatio?: number | null;
  averageScore?: number | null;
  averagePreferenceRank?: number | null;
  shareOfConsidered: number;
  shareOfAllocated?: number | null;
}

export interface FairnessReport {
  roundId: string;
  considered: number;
  allocated: number;
  bySocialCategory: FairnessGroup[];
  byDistrictType: FairnessGroup[];
  flags: string[];
  quotas?: QuotaOutcome[] | null;
}

export interface CountByKey {
  key: string;
  count: number;
}

export interface PlatformStats {
  users: number;
  students: number;
  companies: number;
  internships: number;
  activeInternships: number;
  totalSeats: number;
  filledSeats: number;
  applications: number;
  applicationsByStatus: CountByKey[];
  matchScores: number;
  avgMatchScore?: number | null;
  underrepresentedStudentsMatched: number;
  internshipsBySector: CountByKey[];
}
