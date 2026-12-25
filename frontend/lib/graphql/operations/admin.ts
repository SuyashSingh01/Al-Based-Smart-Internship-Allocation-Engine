import { gql } from '@apollo/client';
import { JOB_FIELDS, USER_FIELDS } from '../fragments';

export const PLATFORM_STATS = gql`
  query PlatformStats {
    platformStats {
      users
      students
      companies
      internships
      activeInternships
      totalSeats
      filledSeats
      applications
      matchScores
      avgMatchScore
      underrepresentedStudentsMatched
      applicationsByStatus {
        key
        count
      }
      internshipsBySector {
        key
        count
      }
    }
  }
`;

export const ML_HEALTH = gql`
  query CheckMLServiceHealth {
    checkMLServiceHealth
  }
`;

export const USERS = gql`
  ${USER_FIELDS}
  query Users($role: UserRole, $skip: Int, $take: Int) {
    users(role: $role, skip: $skip, take: $take) {
      ...UserFields
    }
  }
`;

export const MATCHING_JOBS = gql`
  ${JOB_FIELDS}
  query MatchingJobs($take: Int) {
    matchingJobs(take: $take) {
      ...JobFields
    }
  }
`;

export const START_BATCH_MATCH = gql`
  ${JOB_FIELDS}
  mutation StartBatchMatch($input: MatchRequestInput!) {
    startBatchMatch(input: $input) {
      ...JobFields
    }
  }
`;
