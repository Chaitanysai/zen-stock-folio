import { useEffect, useRef, useState, ReactNode } from "react";
import {
  getAuthProvider,
  isAuthProviderConfigured,
} from "@/lib/auth";
import type { AuthSession, AuthUser } from "@/lib/auth/types";
import { clearLocalPortfolioCache } from "@/hooks/usePortfolioSync";
import { getApiUrl, withAuthHeaders } from "@/lib/api";

import { AuthContext } from "./AuthContext";
export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [accessChecking, setAccessChecking] = useState(false);
  const isConfigured = isAuthProviderConfigured();
  const lastUserIdRef = useRef<string | null>(null);
  const accessSeqRef = useRef(0);

  /**
   * Server-side invitation gate mirror: asks /api/access whether the verified
   * account is invited before any dashboard data is loaded. A 403 means the
   * account is not on the allowlist; any other outcome is left to the server-
   * enforced gates on every API and Firestore rule (a network failure must not
   * fabricate a denial).
   */
  const checkAccess = (candidate: AuthUser | null) => {
    const seq = ++accessSeqRef.current;
    if (!candidate) {
      setAccessDenied(false);
      setAccessChecking(false);
      return;
    }
    setAccessChecking(true);
    void (async () => {
      let denied = false;
      try {
        const res = await fetch(getApiUrl("/api/access"), { headers: await withAuthHeaders() });
        denied = res.status === 403;
      } catch {
        denied = false;
      }
      if (seq !== accessSeqRef.current) return;
      setAccessDenied(denied);
      setAccessChecking(false);
    })();
  };

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: () => void = () => {};

    /**
     * Applies a provider user to state. A user whose address is not verified
     * is treated as signed out: the Cloudflare Functions reject an unverified
     * ID token with 403, so rendering a portfolio here would show an account
     * whose every request fails. The gate mirrors that server-side rule in the
     * UI instead of relying on the first API call to reveal it.
     */
    const visibleUser = (candidate: AuthUser | null): AuthUser | null =>
      candidate && candidate.emailVerified === false ? null : candidate;

    const applyUser = (candidate: AuthUser | null, providerName: AuthSession["provider"]) => {
      const next = visibleUser(candidate);
      setUser(next);
      setSession(next ? { userId: next.id, provider: providerName } : null);
      checkAccess(next);
    };

    getAuthProvider().then((provider) => {
      if (cancelled) return;

      provider.getCurrentUser().then((initialUser) => {
        if (cancelled) return;
        lastUserIdRef.current = visibleUser(initialUser)?.id ?? null;
        applyUser(initialUser, provider.name);
        setLoading(false);

        // Subscribed after the initial fetch, matching the original
        // getSession-then-onAuthStateChange ordering.
        unsubscribe = provider.onAuthStateChanged((nextUser) => {
          const nextUserId = visibleUser(nextUser)?.id ?? null;
          // Sign-out or account switch: drop every cached portfolio scope so
          // the next session can never render the previous account's data.
          if (lastUserIdRef.current && lastUserIdRef.current !== nextUserId) {
            clearLocalPortfolioCache();
          }
          lastUserIdRef.current = nextUserId;
          applyUser(nextUser, provider.name);
          setLoading(false);
        });
      });
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    const provider = await getAuthProvider();
    await provider.signInWithGoogle();
  };

  const signInWithEmail = async (email: string, password: string): Promise<string | null> => {
    const provider = await getAuthProvider();
    return provider.signInWithEmail(email, password);
  };

  const signUpWithEmail = async (email: string, password: string): Promise<string | null> => {
    const provider = await getAuthProvider();
    return provider.signUpWithEmail(email, password);
  };

  const resendConfirmationEmail = async (email: string): Promise<string | null> => {
    const provider = await getAuthProvider();
    return provider.resendConfirmationEmail(email);
  };

  const resetPassword = async (email: string) => {
    const provider = await getAuthProvider();
    await provider.resetPassword(email);
  };

  const signOut = async () => {
    const provider = await getAuthProvider();
    await provider.signOut();
    // Belt and braces: also clear here in case no auth event is delivered.
    clearLocalPortfolioCache();
  };

  const signIn = async (email: string, password: string) => {
    const error = await signInWithEmail(email, password);
    if (error) {
      throw new Error(error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isLoading: loading,
        isAuthenticated: !!user,
        isConfigured,
        accessDenied,
        accessChecking,
         signIn,
         signInWithGoogle,
         signInWithEmail,
         signUpWithEmail,
         resendConfirmationEmail,
         resetPassword,
         signOut,
         signOutUser: signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
