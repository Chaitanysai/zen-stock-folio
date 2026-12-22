import { ShieldAlert, LogOut } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Shown when a verified account is not on the invitation allowlist. The server
 * rejects every API and Firestore operation for such an account; this screen
 * keeps the dashboard from mounting and explains the state honestly.
 */
const InvitationRequired = () => {
  const { signOut, user } = useAuth();

  return (
    <div className="atmosphere-bg flex min-h-screen items-center justify-center px-4">
      <section className="glass-elevated w-full max-w-md rounded-2xl p-7 text-center" aria-labelledby="invite-title">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary" aria-hidden="true">
          <ShieldAlert className="h-6 w-6" />
        </span>
        <h1 id="invite-title" className="mt-4 text-xl font-bold tracking-tight">Invitation required</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          ZenFolio is invitation-only. {user?.email ? <strong className="font-medium text-foreground">{user.email}</strong> : "This account"} is not on the invitation list.
          Ask the owner for an invitation, or sign out and use an invited account.
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </section>
    </div>
  );
};

export default InvitationRequired;
