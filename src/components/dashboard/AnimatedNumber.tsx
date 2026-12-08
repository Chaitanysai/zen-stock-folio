import { signedInr } from "@/lib/dashboard/format";

interface OdometerProps {
  /** A resolved amount. Callers never pass a stand-in for missing data. */
  value: number;
  format?: (value: number) => string;
}

/** Stable financial text: values update without rolling digit animation. */
export function OdometerInr({ value, format = signedInr }: OdometerProps) {
  return <span className="zf-count tabular-nums">{format(value)}</span>;
}
