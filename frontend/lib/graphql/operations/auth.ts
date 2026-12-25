import { gql } from '@apollo/client';
import { USER_FIELDS } from '../fragments';

const AUTH_RESPONSE = gql`
  ${USER_FIELDS}
  fragment AuthResponseFields on AuthResponse {
    user {
      ...UserFields
    }
    tokens {
      accessToken
      refreshToken
      accessTokenExpiresIn
    }
  }
`;

export const LOGIN = gql`
  ${AUTH_RESPONSE}
  mutation Login($input: LoginInput!) {
    login(loginInput: $input) {
      ...AuthResponseFields
    }
  }
`;

export const REGISTER = gql`
  ${AUTH_RESPONSE}
  mutation Register($input: RegisterInput!) {
    register(registerInput: $input) {
      ...AuthResponseFields
    }
  }
`;

export const REFRESH_TOKENS = gql`
  ${AUTH_RESPONSE}
  mutation RefreshTokens($refreshToken: String!) {
    refreshTokens(refreshToken: $refreshToken) {
      ...AuthResponseFields
    }
  }
`;

export const LOGOUT = gql`
  mutation Logout {
    logout
  }
`;

export const ME = gql`
  ${USER_FIELDS}
  query Me {
    me {
      ...UserFields
    }
  }
`;
