import { gql } from '@apollo/client';
import { COMPANY_FIELDS, INTERNSHIP_FIELDS } from '../fragments';

export const COMPANIES = gql`
  ${COMPANY_FIELDS}
  query Companies($search: String, $skip: Int, $take: Int) {
    companies(search: $search, skip: $skip, take: $take) {
      ...CompanyFields
    }
  }
`;

export const COMPANY = gql`
  ${COMPANY_FIELDS}
  ${INTERNSHIP_FIELDS}
  query Company($id: ID!) {
    company(id: $id) {
      ...CompanyFields
      internships {
        ...InternshipFields
      }
    }
  }
`;

export const MY_COMPANY = gql`
  ${COMPANY_FIELDS}
  query MyCompany {
    myCompany {
      ...CompanyFields
    }
  }
`;

export const CREATE_COMPANY = gql`
  ${COMPANY_FIELDS}
  mutation CreateCompany($input: CreateCompanyInput!) {
    createCompany(input: $input) {
      ...CompanyFields
    }
  }
`;

export const UPDATE_COMPANY = gql`
  ${COMPANY_FIELDS}
  mutation UpdateCompany($id: ID!, $input: UpdateCompanyInput!) {
    updateCompany(id: $id, input: $input) {
      ...CompanyFields
    }
  }
`;

export const REMOVE_COMPANY = gql`
  mutation RemoveCompany($id: ID!) {
    removeCompany(id: $id)
  }
`;
