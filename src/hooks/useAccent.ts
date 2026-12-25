import { useCallback, useSyncExternalStore } from "react";
import { ACCENT_STORAGE_KEY, applyAccent, readAccent, type AccentId } from "@/lib/theme/accent";

const listeners = new Set<() => void>();
let current: AccentId = readStored();
let observer: MutationObserver | null = null;

function readStored(): AccentId {
  try {
    return readAccent(typeof localStorage === "undefined" ? null : localStorage.getItem(ACCENT_STORAGE_KEY));
  } catch {
    return readAccent(null);
  }
}

function emit() {
  for (const listener of listeners) listener();
}

/**
 * Apply the stored accent and keep it applied across theme flips. Called once
 * from `main.tsx` before first paint, so the accent never depends on the
 * picker being mounted (it is hidden on small screens).
 */
export function startAccentSync(root: HTMLElement = document.documentElement): () => void {
  current = readStored();
  applyAccent(current, root);
  observer?.disconnect();
  observer = new MutationObserver(() => applyAccent(current, root));
  observer.observe(root, { attributes: true, attributeFilter: ["class"] });
  const onStorage = (event: StorageEvent) => {
    if (event.key !== ACCENT_STORAGE_KEY) return;
    current = readStored();
    applyAccent(current, root);
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    observer?.disconnect();
    observer = null;
    window.removeEventListener("storage", onStorage);
  };
}

export function setAccent(id: AccentId) {
  current = id;
  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, id);
  } catch {
    // Storage can be blocked; the accent still applies for this session.
  }
  applyAccent(id);
  emit();
}

export function useAccent() {
  const accent = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
    () => current,
  );
  const set = useCallback((id: AccentId) => setAccent(id), []);
  return { accent, setAccent: set };
}
