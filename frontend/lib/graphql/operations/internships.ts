import { gql } from '@apollo/client';
import { APPLICATION_FIELDS, COMPANY_FIELDS, INTERNSHIP_FIELDS, STUDENT_FIELDS } from '../fragments';

export const INTERNSHIPS = gql`
  ${INTERNSHIP_FIELDS}
  query Internships(
    $search: String
    $sector: String
    $location: String
    $companyId: ID
    $onlyActive: Boolean
    $onlyWithCapacity: Boolean
    $skip: Int
    $take: Int
  ) {
    internships(
      search: $search
      sector: $sector
      location: $location
      companyId: $companyId
      onlyActive: $onlyActive
      onlyWithCapacity: $onlyWithCapacity
      skip: $skip
      take: $take
    ) {
      ...InternshipFields
    }
  }
`;

export const INTERNSHIP = gql`
  ${INTERNSHIP_FIELDS}
  ${COMPANY_FIELDS}
  query Internship($id: ID!) {
    internship(id: $id) {
      ...InternshipFields
      company {
        ...CompanyFields
      }
    }
  }
`;

export const CREATE_INTERNSHIP = gql`
  ${INTERNSHIP_FIELDS}
  mutation CreateInternship($input: CreateInternshipInput!) {
    createInternship(input: $input) {
      ...InternshipFields
    }
  }
`;

export const UPDATE_INTERNSHIP = gql`
  ${INTERNSHIP_FIELDS}
  mutation UpdateInternship($id: ID!, $input: UpdateInternshipInput!) {
    updateInternship(id: $id, input: $input) {
      ...InternshipFields
    }
  }
`;

export const REMOVE_INTERNSHIP = gql`
  mutation RemoveInternship($id: ID!) {
    removeInternship(id: $id)
  }
`;

/** Applicants with their profiles and match scores (company or admin). */
export const APPLICATIONS_BY_INTERNSHIP = gql`
  ${APPLICATION_FIELDS}
  ${STUDENT_FIELDS}
  query ApplicationsByInternship($internshipId: ID!) {
    applicationsByInternship(internshipId: $internshipId) {
      ...ApplicationFields
      student {
        ...StudentFields
      }
    }
  }
`;
