import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, api, type AuthUser } from '../api/sdk';
import { AuthContext, type AuthContextValue, type PendingMfa } from './authContext';
import { syncLocalDiscovery } from './syncDiscovery';

async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    return await api.me();
  } catch (error) {
    // 401 is the expected anonymous state; any other failure is also treated as signed out
    // rather than blocking the whole page behind an auth error.
    if (!(error instanceof ApiError) || error.status !== 401) {
      console.error('Failed to read the current session', error);
    }
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingMfa, setPendingMfa] = useState<PendingMfa | null>(null);

  const refresh = useCallback(async () => {
    const next = await fetchCurrentUser();
    setUser(next);
    setLoading(false);
    return next;
  }, []);

  useEffect(() => {
    // No `window` check: effects never run on the server. `loading` starts `true`, matching SSR,
    // and resolves once the client-side session probe returns. The async IIFE keeps state updates
    // inside the async callback (and out of the effect body itself).
    let cancelled = false;

    void (async () => {
      const next = await fetchCurrentUser();
      if (cancelled) return;
      setUser(next);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const completeSignIn = useCallback(async () => {
    const next = await refresh();
    if (next) {
      setPendingMfa(null);
      // Non-blocking: a failed import must never keep the user out of their own session.
      void syncLocalDiscovery();
    }
    return next;
  }, [refresh]);

  const signOut = useCallback(async () => {
    try {
      await api.logout();
    } catch (error) {
      console.error('Failed to sign out', error);
    } finally {
      setUser(null);
      setPendingMfa(null);
    }
  }, []);

  const beginMfa = useCallback((pending: PendingMfa) => setPendingMfa(pending), []);
  const clearPendingMfa = useCallback(() => setPendingMfa(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, loading, pendingMfa, refresh, beginMfa, clearPendingMfa, completeSignIn, signOut }),
    [user, loading, pendingMfa, refresh, beginMfa, clearPendingMfa, completeSignIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
