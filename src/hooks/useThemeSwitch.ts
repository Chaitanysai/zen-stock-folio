import { useRef } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";

let fallbackTimer: number | undefined;

export function useThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const pending = useRef<boolean | null>(null);

  function toggle() {
    const next = !(pending.current ?? dark);
    const apply = () => setTheme(next ? "dark" : "light");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply();
      return;
    }
    if (!document.startViewTransition) {
      const root = document.documentElement;
      root.classList.add("theme-fallback");
      flushSync(apply);
      window.clearTimeout(fallbackTimer);
      fallbackTimer = window.setTimeout(() => root.classList.remove("theme-fallback"), 340);
      return;
    }
    pending.current = next;
    const transition = document.startViewTransition(() => {
      if (pending.current !== next) return;
      flushSync(apply);
      pending.current = null;
    });
    // Starting another transition interrupts the previous snapshot.
    void transition.ready.catch(() => {});
  }
  return { dark, toggle };
}
