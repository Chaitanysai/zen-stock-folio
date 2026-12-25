/**
 * DEV-only synthetic AuthContext provider. Replaces the Firebase-backed
 * AuthProvider in the visual-test harness so Firebase Auth is never initialised.
 */
import type { ComponentProps, ReactNode } from "react";
import { AuthContext } from "@/contexts/AuthContext";
import type { AuthSession, AuthUser } from "@/lib/auth/types";
import { FIXTURE_DISPLAY_NAME, FIXTURE_EMAIL, FIXTURE_USER_ID } from "./fixtureSnapshot";

type AuthValue = NonNullable<ComponentProps<typeof AuthContext.Provider>["value"]>;

const user: AuthUser = {
  id: FIXTURE_USER_ID,
  email: FIXTURE_EMAIL,
  displayName: FIXTURE_DISPLAY_NAME,
  emailVerified: true,
};

const session: AuthSession = { userId: FIXTURE_USER_ID, provider: "firebase" };

const noop = async () => {};

const value: AuthValue = {
  user,
  session,
  loading: false,
  isLoading: false,
  isAuthenticated: true,
  isConfigured: true,
  accessDenied: false,
  accessChecking: false,
  signIn: noop,
  signInWithGoogle: noop,
  signInWithEmail: async () => null,
  signUpWithEmail: async () => null,
  resendConfirmationEmail: async () => null,
  resetPassword: noop,
  signOut: noop,
  signOutUser: noop,
};

export default function FixtureAuthProvider({ children }: { children: ReactNode }) {
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
