import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, RefreshCw } from "lucide-react";

type Phase = "idle" | "loading" | "done" | "failed";

export interface RefreshControlProps {
  /** Starts a price request. */
  refresh: () => void | Promise<unknown>;
  /** True while any price request is in flight, including scheduled polls. */
  loading: boolean;
  /** The current price error, `null` when the last request returned data. */
  error: string | null;
}

const SETTLE_MS = 2400;

/**
 * Manual price refresh (H-10). The icon spins only while a request is in
 * flight; a click during a request is ignored rather than restarting it. The
 * outcome of a manual refresh is announced politely and shown for a moment.
 */
export default function RefreshControl({ refresh, loading, error }: RefreshControlProps) {
  const [phase, setPhase] = useState<Phase>("idle");
  const manual = useRef(false);
  const sawLoading = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const latest = useRef({ loading, error });
  latest.current = { loading, error };

  useEffect(() => () => clearTimeout(timer.current), []);

  const settle = (failed: boolean) => {
    manual.current = false;
    sawLoading.current = false;
    setPhase(failed ? "failed" : "done");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPhase("idle"), SETTLE_MS);
  };

  useEffect(() => {
    if (!manual.current) return;
    if (loading) {
      sawLoading.current = true;
      return;
    }
    if (sawLoading.current) settle(Boolean(error));
  }, [loading, error]);

  const busy = loading || phase === "loading";

  const onClick = async () => {
    if (busy) return;
    manual.current = true;
    sawLoading.current = false;
    clearTimeout(timer.current);
    setPhase("loading");
    try {
      await refresh();
    } catch {
      if (manual.current) settle(true);
      return;
    }
    // The hook collapses a click that lands right after another request; that
    // request never toggles `loading`, so settle on the current result here.
    if (manual.current && !sawLoading.current && !latest.current.loading) settle(Boolean(latest.current.error));
  };

  const label = busy ? "Refreshing prices" : phase === "failed" ? "Refresh failed. Try again" : "Refresh prices";
  const Icon = phase === "done" ? Check : phase === "failed" ? AlertTriangle : RefreshCw;

  return (
    <>
      <button
        type="button"
        className="shell-icon c2-refresh"
        data-phase={busy ? "loading" : phase}
        aria-label={label}
        aria-disabled={busy || undefined}
        title={phase === "failed" && error ? `Refresh failed: ${error}` : label}
        onClick={onClick}
      >
        <Icon size={18} aria-hidden />
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {phase === "done" ? "Prices refreshed" : phase === "failed" ? `Price refresh failed${error ? `: ${error}` : ""}` : ""}
      </span>
    </>
  );
}
