import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { api, setCsrfToken } from '../../lib/api';
import { AuthContext, type AuthUser } from './auth-context';

/**
 * Auth provider: restores the session on mount and exposes login/logout.
 * The context object itself lives in auth-context.ts so this file only
 * exports a component (keeps fast refresh working).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore the session on first load by asking the backend who we are.
  useEffect(() => {
    let cancelled = false;
    api
      .get<{ user: AuthUser; csrfToken: string }>('/auth/me')
      .then((result) => {
        if (!cancelled) {
          setUser(result.user);
          setCsrfToken(result.csrfToken);
        }
      })
      .catch(() => {
        // No session or backend unreachable — stay logged out.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.post<{ user: AuthUser; csrfToken: string }>('/auth/login', {
      email,
      password,
    });
    setUser(result.user);
    setCsrfToken(result.csrfToken);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      // Always clear local state, even if the request fails.
      setUser(null);
      setCsrfToken(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
