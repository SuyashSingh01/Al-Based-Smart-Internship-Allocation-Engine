import type {
  ApplicationStatus,
  DistrictType,
  PolicyDimension,
  QualificationLevel,
  SocialCategory,
  UserRole,
} from './types';

export const QUALIFICATION_LEVELS: QualificationLevel[] = [
  'DIPLOMA',
  'UNDERGRADUATE',
  'POSTGRADUATE',
  'DOCTORATE',
];

export const SOCIAL_CATEGORIES: SocialCategory[] = ['GENERAL', 'OBC', 'SC', 'ST', 'EWS'];

export const DISTRICT_TYPES: DistrictType[] = ['URBAN', 'RURAL', 'ASPIRATIONAL'];

export const USER_ROLES: UserRole[] = ['STUDENT', 'COMPANY', 'ADMIN'];

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  'PENDING',
  'MATCHED',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
];

/** Groups a reservation policy may target (mirrors DIMENSION_GROUPS in the backend's student-groups.ts). */
export const POLICY_GROUPS: Record<PolicyDimension, string[]> = {
  SOCIAL_CATEGORY: ['SC', 'ST', 'OBC', 'EWS'],
  DISTRICT_TYPE: ['RURAL', 'ASPIRATIONAL'],
};

/**
 * Moves a company may make from each application status. Mirrors the
 * backend's transition rules; companies can never withdraw for a student.
 */
export const COMPANY_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  PENDING: ['MATCHED', 'ACCEPTED', 'REJECTED'],
  MATCHED: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

/** Statuses a student can still withdraw from. */
export const WITHDRAWABLE_STATUSES: ApplicationStatus[] = ['PENDING', 'MATCHED', 'ACCEPTED'];

/** How often to poll background jobs and allocation rounds while they run. */
export const POLL_INTERVAL_MS = 1500;
