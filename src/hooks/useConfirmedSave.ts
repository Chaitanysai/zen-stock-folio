import { useRef, useState } from "react";

// The guard is synchronous so a second submit cannot race React's rerender.
export function useConfirmedSave() {
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function confirm(write: () => Promise<boolean>) {
    if (pending.current) return false;
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      if (await write()) return true;
    } catch (caught) {
      if (
        caught instanceof Error &&
        "code" in caught &&
        (caught as { code?: unknown }).code === "evidence_conflict" &&
        caught.message
      ) {
        setError(caught.message);
        return false;
      }
      // Preserve the draft for both rejected promises and declined writes.
    } finally {
      pending.current = false;
      setSaving(false);
    }
    setError("Save not confirmed. Check your connection or permissions and retry.");
    return false;
  }
  return { saving, error, setError, confirm };
}
