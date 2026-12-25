/**
 * DEV-only auth boundary. Chooses the synthetic fixture provider or the real
 * AuthProvider. App.tsx imports this module only under `import.meta.env.DEV`,
 * so production bundles never load it.
 */
import type { ReactNode } from "react";
import { AuthProvider } from "@/contexts/AuthProvider";
import { installFixtureFetch } from "./fixtureFetch";
import FixtureAuthProvider from "./FixtureAuthProvider";
import { isVisualTestFixtureActive } from "./visualTestMode";

export default function VisualTestAuthBoundary({ children }: { children: ReactNode }) {
  if (!isVisualTestFixtureActive()) {
    return <AuthProvider>{children}</AuthProvider>;
  }
  installFixtureFetch();
  return <FixtureAuthProvider>{children}</FixtureAuthProvider>;
}
