import { createContext } from 'react';
import type { AuthUser } from '../api/sdk';

/**
 * In-memory only: MFA is a second step of the same login attempt, and the password must not be
 * persisted anywhere (web-storage is banned by the client security lint). A page reload simply
 * restarts the login flow instead of keeping the secret around.
 */
export interface PendingMfa {
  email: string;
  password: string;
  returnTo?: string;
}

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  pendingMfa: PendingMfa | null;
  refresh: () => Promise<AuthUser | null>;
  beginMfa: (pending: PendingMfa) => void;
  clearPendingMfa: () => void;
  /** Refresh the session, then best-effort import local compare/favorites/searches into the garage. */
  completeSignIn: () => Promise<AuthUser | null>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
