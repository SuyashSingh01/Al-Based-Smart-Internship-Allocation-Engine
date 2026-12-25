import { gql } from '@apollo/client';
import { APPLICATION_FIELDS, INTERNSHIP_FIELDS, MATCH_FIELDS, STUDENT_FIELDS } from '../fragments';

export const MY_STUDENT_PROFILE = gql`
  ${STUDENT_FIELDS}
  query MyStudentProfile {
    myStudentProfile {
      ...StudentFields
    }
  }
`;

export const STUDENTS = gql`
  ${STUDENT_FIELDS}
  query Students($search: String, $skip: Int, $take: Int) {
    students(search: $search, skip: $skip, take: $take) {
      ...StudentFields
    }
  }
`;

export const CREATE_STUDENT = gql`
  ${STUDENT_FIELDS}
  mutation CreateStudent($input: CreateStudentInput!) {
    createStudent(input: $input) {
      ...StudentFields
    }
  }
`;

export const UPDATE_STUDENT = gql`
  ${STUDENT_FIELDS}
  mutation UpdateStudent($id: ID!, $input: UpdateStudentInput!) {
    updateStudent(id: $id, input: $input) {
      ...StudentFields
    }
  }
`;

export const REMOVE_STUDENT = gql`
  mutation RemoveStudent($id: ID!) {
    removeStudent(id: $id)
  }
`;

export const MY_MATCHES = gql`
  ${MATCH_FIELDS}
  ${INTERNSHIP_FIELDS}
  query MyMatches($take: Int) {
    myMatches(take: $take) {
      ...MatchFields
      internship {
        ...InternshipFields
      }
    }
  }
`;

/** Ranks the caller against open internships and saves the result; myMatches is refetched after. */
export const RUN_SINGLE_MATCH = gql`
  mutation RunSingleMatch($input: SingleMatchInput!) {
    runSingleMatch(input: $input) {
      studentId
      totalMatches
    }
  }
`;

export const MY_APPLICATIONS = gql`
  ${APPLICATION_FIELDS}
  ${INTERNSHIP_FIELDS}
  query MyApplications {
    myApplications {
      ...ApplicationFields
      internship {
        ...InternshipFields
      }
    }
  }
`;

export const MY_ALLOCATIONS = gql`
  ${INTERNSHIP_FIELDS}
  query MyAllocations {
    myAllocations {
      id
      roundId
      status
      score
      preferenceRank
      candidateCount
      reason
      createdAt
      internship {
        ...InternshipFields
      }
    }
  }
`;
