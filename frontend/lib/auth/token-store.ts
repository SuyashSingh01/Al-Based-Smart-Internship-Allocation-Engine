import type { TokenPair } from '../types';

const ACCESS_KEY = 'pmis.accessToken';
const REFRESH_KEY = 'pmis.refreshToken';

/** Fired on window when the session can no longer be refreshed. */
export const SESSION_EXPIRED_EVENT = 'pmis:session-expired';

/**
 * Token storage in localStorage. Every access is guarded: storage can be
 * missing (SSR) or throw (private mode, blocked site data).
 */
function read(key: string): string | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable: the session lasts until the page reloads.
  }
}

export const tokenStore = {
  getAccessToken: () => read(ACCESS_KEY),
  getRefreshToken: () => read(REFRESH_KEY),
  save(tokens: Pick<TokenPair, 'accessToken' | 'refreshToken'>): void {
    write(ACCESS_KEY, tokens.accessToken);
    write(REFRESH_KEY, tokens.refreshToken);
  },
  clear(): void {
    write(ACCESS_KEY, null);
    write(REFRESH_KEY, null);
  },
};
