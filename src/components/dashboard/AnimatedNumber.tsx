import { useEffect, useRef } from "react";
import { signedInr } from "@/lib/dashboard/format";

interface OdometerProps {
  /** A resolved amount. Callers never pass a stand-in for missing data. */
  value: number;
  format?: (value: number) => string;
}

/** Stable financial text: values update without rolling digit animation. */
export function OdometerInr({ value, format = signedInr }: OdometerProps) {
  const node = useRef<HTMLSpanElement>(null);
  const text = format(value);
  const previous = useRef(text);

  useEffect(() => {
    if (previous.current === text) return;
    previous.current = text;
    const el = node.current;
    if (!el) return;
    el.dataset.updated = "true";
    const timer = window.setTimeout(() => delete el.dataset.updated, 320);
    return () => window.clearTimeout(timer);
  }, [text]);

  return <span ref={node} className="zf-count tabular-nums">{text}</span>;
}
