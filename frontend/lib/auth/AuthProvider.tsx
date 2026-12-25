'use client';

import { useApolloClient } from '@apollo/client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LOGIN, LOGOUT, ME, REGISTER } from '../graphql/operations/auth';
import { SESSION_EXPIRED_EVENT, tokenStore } from './token-store';
import type { AuthResponse, User, UserRole } from '../types';

export interface RegisterValues {
  name: string;
  email: string;
  password: string;
  role: Extract<UserRole, 'STUDENT' | 'COMPANY'>;
}

interface AuthContextValue {
  user: User | null;
  /** True until the stored session (if any) has been checked. */
  loading: boolean;
  login(email: string, password: string): Promise<User>;
  register(values: RegisterValues): Promise<User>;
  /** Start a session from tokens handed over by the OAuth redirect. */
  completeOAuth(accessToken: string, refreshToken: string): Promise<User | null>;
  logout(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = useApolloClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async (): Promise<User | null> => {
    try {
      const { data } = await client.query<{ me: User }>({ query: ME, fetchPolicy: 'network-only' });
      return data.me;
    } catch {
      tokenStore.clear();
      return null;
    }
  }, [client]);

  const endSession = useCallback(async () => {
    tokenStore.clear();
    setUser(null);
    await client.clearStore();
  }, [client]);

  /** Store the tokens and drop any cached data from a previous user. */
  const startSession = useCallback(
    async ({ user: next, tokens }: AuthResponse): Promise<User> => {
      tokenStore.save(tokens);
      await client.clearStore();
      setUser(next);
      return next;
    },
    [client],
  );

  useEffect(() => {
    const restore = async () => {
      if (tokenStore.getAccessToken()) setUser(await fetchMe());
      setLoading(false);
    };
    void restore();

    const onExpired = () => void endSession();
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [fetchMe, endSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await client.mutate<{ login: AuthResponse }>({
        mutation: LOGIN,
        variables: { input: { email, password } },
      });
      return startSession(data!.login);
    },
    [client, startSession],
  );

  const register = useCallback(
    async (values: RegisterValues) => {
      const { data } = await client.mutate<{ register: AuthResponse }>({
        mutation: REGISTER,
        variables: { input: values },
      });
      return startSession(data!.register);
    },
    [client, startSession],
  );

  const completeOAuth = useCallback(
    async (accessToken: string, refreshToken: string) => {
      tokenStore.save({ accessToken, refreshToken });
      const me = await fetchMe();
      setUser(me);
      return me;
    },
    [fetchMe],
  );

  const logout = useCallback(async () => {
    try {
      await client.mutate({ mutation: LOGOUT });
    } catch {
      // The tokens are dropped locally either way.
    }
    await endSession();
  }, [client, endSession]);

  const value = useMemo(
    () => ({ user, loading, login, register, completeOAuth, logout }),
    [user, loading, login, register, completeOAuth, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
