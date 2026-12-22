import { createContext, useContext } from "react";
import type { AuthSession, AuthUser } from "@/lib/auth/types";
interface AuthContextType {
  user: AuthUser | null;
  session: AuthSession | null;
  loading: boolean;
  isLoading: boolean;
  isAuthenticated: boolean;
  isConfigured: boolean;
  /** True when the verified account is not on the invitation allowlist. */
  accessDenied: boolean;
  /** True while the invitation check for the current session is in flight. */
  accessChecking: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<string | null>;
  signUpWithEmail: (email: string, password: string) => Promise<string | null>;
  resendConfirmationEmail: (email: string) => Promise<string | null>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
};
