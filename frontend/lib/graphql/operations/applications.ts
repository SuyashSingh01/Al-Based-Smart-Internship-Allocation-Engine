import { gql } from '@apollo/client';
import { APPLICATION_FIELDS, INTERNSHIP_FIELDS } from '../fragments';

export const CREATE_APPLICATION = gql`
  ${APPLICATION_FIELDS}
  mutation CreateApplication($input: CreateApplicationInput!) {
    createApplication(input: $input) {
      ...ApplicationFields
    }
  }
`;

export const WITHDRAW_APPLICATION = gql`
  ${APPLICATION_FIELDS}
  mutation WithdrawApplication($id: ID!) {
    withdrawApplication(id: $id) {
      ...ApplicationFields
    }
  }
`;

export const UPDATE_APPLICATION_STATUS = gql`
  ${APPLICATION_FIELDS}
  mutation UpdateApplicationStatus($id: ID!, $input: UpdateApplicationStatusInput!) {
    updateApplicationStatus(id: $id, input: $input) {
      ...ApplicationFields
    }
  }
`;

export const REMOVE_APPLICATION = gql`
  mutation RemoveApplication($id: ID!) {
    removeApplication(id: $id)
  }
`;

/** Every application on the platform (admin). */
export const ALL_APPLICATIONS = gql`
  ${APPLICATION_FIELDS}
  ${INTERNSHIP_FIELDS}
  query AllApplications($skip: Int, $take: Int) {
    applications(skip: $skip, take: $take) {
      ...ApplicationFields
      internship {
        ...InternshipFields
      }
      student {
        id
        name
        email
      }
    }
  }
`;
