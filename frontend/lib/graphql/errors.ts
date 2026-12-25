import type { GraphQLFormattedError } from 'graphql';

interface NestOriginalError {
  message?: string | string[];
}

/** True when the backend rejected the request for a missing or expired token. */
export function isUnauthenticated(error: GraphQLFormattedError): boolean {
  return error.extensions?.code === 'UNAUTHENTICATED';
}

/**
 * The most useful message in a GraphQL error. Nest puts validation details
 * (one string per failed rule) in `extensions.originalError.message`.
 */
function messageOf(error: GraphQLFormattedError): string {
  const original = error.extensions?.originalError as NestOriginalError | undefined;
  const detail = original?.message;
  if (Array.isArray(detail)) return detail.join('. ');
  return detail ?? error.message;
}

/** A readable message for any error thrown by Apollo or fetch. */
export function errorMessage(error: unknown): string {
  if (!error) return '';
  const apolloLike = error as {
    graphQLErrors?: readonly GraphQLFormattedError[];
    networkError?: Error | null;
    message?: string;
  };
  if (apolloLike.graphQLErrors?.length) {
    return apolloLike.graphQLErrors.map(messageOf).join('. ');
  }
  if (apolloLike.networkError) {
    return 'Cannot reach the server. Check that the backend is running.';
  }
  return apolloLike.message ?? 'Something went wrong';
}
