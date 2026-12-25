import { gql } from '@apollo/client';
import { FAIRNESS_GROUP_FIELDS, INTERNSHIP_FIELDS, POLICY_FIELDS, QUOTA_FIELDS, ROUND_FIELDS } from '../fragments';

export const ALLOCATION_POLICIES = gql`
  ${POLICY_FIELDS}
  query AllocationPolicies($take: Int) {
    allocationPolicies(take: $take) {
      ...PolicyFields
    }
  }
`;

export const CREATE_ALLOCATION_POLICY = gql`
  ${POLICY_FIELDS}
  mutation CreateAllocationPolicy($input: CreateAllocationPolicyInput!) {
    createAllocationPolicy(input: $input) {
      ...PolicyFields
    }
  }
`;

export const ALLOCATION_ROUNDS = gql`
  ${ROUND_FIELDS}
  query AllocationRounds($take: Int) {
    allocationRounds(take: $take) {
      ...RoundFields
    }
  }
`;

export const ALLOCATION_ROUND = gql`
  ${ROUND_FIELDS}
  query AllocationRound($id: ID!) {
    allocationRound(id: $id) {
      ...RoundFields
    }
  }
`;

export const START_ALLOCATION_ROUND = gql`
  ${ROUND_FIELDS}
  mutation StartAllocationRound($input: StartAllocationRoundInput!) {
    startAllocationRound(input: $input) {
      ...RoundFields
    }
  }
`;

export const PUBLISH_ALLOCATION_ROUND = gql`
  ${ROUND_FIELDS}
  mutation PublishAllocationRound($id: ID!) {
    publishAllocationRound(id: $id) {
      ...RoundFields
    }
  }
`;

export const CANCEL_ALLOCATION_ROUND = gql`
  ${ROUND_FIELDS}
  mutation CancelAllocationRound($id: ID!) {
    cancelAllocationRound(id: $id) {
      ...RoundFields
    }
  }
`;

export const ALLOCATION_RESULTS = gql`
  ${INTERNSHIP_FIELDS}
  query AllocationResults($roundId: ID!, $status: AllocationStatus, $skip: Int, $take: Int) {
    allocationResults(roundId: $roundId, status: $status, skip: $skip, take: $take) {
      id
      roundId
      status
      score
      preferenceRank
      candidateCount
      reason
      socialCategory
      districtType
      studentId
      internshipId
      createdAt
      student {
        id
        name
        email
      }
      internship {
        ...InternshipFields
      }
    }
  }
`;

export const ALLOCATION_FAIRNESS = gql`
  ${FAIRNESS_GROUP_FIELDS}
  ${QUOTA_FIELDS}
  query AllocationFairness($roundId: ID!) {
    allocationFairness(roundId: $roundId) {
      roundId
      considered
      allocated
      flags
      bySocialCategory {
        ...FairnessGroupFields
      }
      byDistrictType {
        ...FairnessGroupFields
      }
      quotas {
        ...QuotaFields
      }
    }
  }
`;
