const DEFAULT_API_URL = 'http://localhost:3000';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL).replace(/\/+$/, '');

export const GRAPHQL_URL = `${API_URL}/graphql`;

/** Browser entry points of the backend's social sign-in (REST, not GraphQL). */
export const OAUTH_START_URLS = {
  google: `${API_URL}/auth/google`,
  meta: `${API_URL}/auth/meta`,
} as const;
