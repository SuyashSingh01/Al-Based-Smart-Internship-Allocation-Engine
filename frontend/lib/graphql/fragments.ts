import { gql } from '@apollo/client';

/**
 * Shared field sets. Nested relations are requested per operation, and only
 * where the backend actually loads them (otherwise they come back null).
 */

export const USER_FIELDS = gql`
  fragment UserFields on User {
    id
    name
    email
    role
    authProvider
    avatarUrl
    emailVerified
    lastLoginAt
    createdAt
  }
`;

export const COMPANY_FIELDS = gql`
  fragment CompanyFields on Company {
    id
    name
    sector
    description
    website
    logoUrl
    headquartersLocation
    isVerified
    ownerUserId
    createdAt
  }
`;

export const INTERNSHIP_FIELDS = gql`
  fragment InternshipFields on Internship {
    id
    title
    description
    companyId
    companyName
    sector
    location
    durationMonths
    stipend
    capacity
    filledPositions
    isActive
    minCgpa
    preferredQualification
    requiredSkills
    preferredSkills
    preferredFields
    requiredLanguages
    createdAt
  }
`;

export const STUDENT_FIELDS = gql`
  fragment StudentFields on Student {
    id
    name
    email
    phone
    skills
    qualification
    fieldOfStudy
    cgpa
    locationPreference
    sectorInterests
    languages
    certifications
    pastInternships
    resumeUrl
    socialCategory
    districtType
    userId
    createdAt
  }
`;

export const MATCH_FIELDS = gql`
  fragment MatchFields on MatchScore {
    id
    studentId
    internshipId
    overallScore
    skillScore
    qualificationScore
    locationScore
    sectorScore
    fieldScore
    certificationScore
    languageScore
    diversityScore
    rankerScore
    applicationId
    createdAt
    explanation {
      skills
      qualification
      location
      sector
      field
      certifications
      languages
      diversity
      ranker
      weightedScore
    }
  }
`;

export const APPLICATION_FIELDS = gql`
  fragment ApplicationFields on Application {
    id
    status
    coverLetter
    appliedAt
    respondedAt
    allocationRoundId
    internshipId
    studentId
    matchScore {
      id
      overallScore
    }
  }
`;

export const POLICY_FIELDS = gql`
  fragment PolicyFields on AllocationPolicy {
    id
    name
    description
    dimension
    createdAt
    reservations {
      group
      share
    }
  }
`;

export const QUOTA_FIELDS = gql`
  fragment QuotaFields on QuotaOutcome {
    group
    share
    target
    allocated
    shortfall
  }
`;

export const ROUND_FIELDS = gql`
  ${POLICY_FIELDS}
  ${QUOTA_FIELDS}
  fragment RoundFields on AllocationRound {
    id
    name
    status
    diversityBoost
    minScoreThreshold
    preferencesPerStudent
    totalStudents
    totalInternships
    processedStudents
    failedStudents
    publishedCount
    skippedCount
    error
    createdAt
    startedAt
    completedAt
    publishedAt
    policy {
      ...PolicyFields
    }
    summary {
      studentsConsidered
      allocatedStudents
      unallocatedStudents
      studentsWithoutCandidates
      failedStudents
      seatsAvailable
      seatsAllocated
      internshipsInPool
      averageScore
      averagePreferenceRank
      firstPreferenceCount
      underrepresentedStudents
      underrepresentedAllocated
      solverMilliseconds
      quotas {
        ...QuotaFields
      }
    }
  }
`;

export const FAIRNESS_GROUP_FIELDS = gql`
  fragment FairnessGroupFields on FairnessGroup {
    group
    considered
    withCandidates
    allocated
    published
    selectionRate
    impactRatio
    averageScore
    averagePreferenceRank
    shareOfConsidered
    shareOfAllocated
  }
`;

export const JOB_FIELDS = gql`
  fragment JobFields on MatchingJob {
    id
    type
    status
    totalStudents
    processedStudents
    failedStudents
    error
    result
    createdAt
    completedAt
  }
`;
