import { ApolloClient, HttpLink, InMemoryCache, Observable, from } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { onError } from '@apollo/client/link/error';
import { print } from 'graphql';
import { GRAPHQL_URL } from '../config';
import { SESSION_EXPIRED_EVENT, tokenStore } from '../auth/token-store';
import { isUnauthenticated } from './errors';
import { REFRESH_TOKENS } from './operations/auth';
import type { AuthResponse } from '../types';

/** Operations that must never trigger a refresh-and-retry. */
const NO_RETRY_OPERATIONS = new Set(['Login', 'Register', 'RefreshTokens']);

let refreshInFlight: Promise<boolean> | null = null;

/** Exchange the refresh token for a new pair. Concurrent callers share one request. */
function refreshSession(): Promise<boolean> {
  refreshInFlight ??= requestNewTokens().finally(() => {
    refreshInFlight = null;
  });
  return refreshInFlight;
}

async function requestNewTokens(): Promise<boolean> {
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) return false;
  try {
    const response = await fetch(GRAPHQL_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: print(REFRESH_TOKENS), variables: { refreshToken } }),
    });
    const body = (await response.json()) as { data?: { refreshTokens?: AuthResponse } };
    const tokens = body.data?.refreshTokens?.tokens;
    if (!tokens) throw new Error('Refresh rejected');
    tokenStore.save(tokens);
    return true;
  } catch {
    tokenStore.clear();
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    return false;
  }
}

const authLink = setContext((_, { headers }) => {
  const token = tokenStore.getAccessToken();
  return { headers: { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) } };
});

/** On an expired access token: refresh once, then replay the operation. */
const refreshLink = onError(({ graphQLErrors, operation, forward }) => {
  const expired = graphQLErrors?.some(isUnauthenticated);
  if (!expired || NO_RETRY_OPERATIONS.has(operation.operationName)) return;
  if (!tokenStore.getRefreshToken()) return;

  return new Observable((observer) => {
    refreshSession()
      .then((refreshed) => {
        if (!refreshed) {
          observer.error(new Error('Your session has expired. Please log in again.'));
          return;
        }
        forward(operation).subscribe(observer);
      })
      .catch((error) => observer.error(error));
  });
});

export function createApolloClient() {
  return new ApolloClient({
    link: from([refreshLink, authLink, new HttpLink({ uri: GRAPHQL_URL })]),
    cache: new InMemoryCache({
      typePolicies: {
        // These carry no stable id; never normalise them.
        AllocationSummary: { keyFields: false },
        FairnessReport: { keyFields: false },
        PlatformStats: { keyFields: false },
      },
    }),
    defaultOptions: {
      watchQuery: { fetchPolicy: 'cache-and-network', errorPolicy: 'none' },
    },
  });
}
