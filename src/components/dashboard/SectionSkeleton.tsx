import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

/**
 * The loading state for a lazily fetched dashboard section.
 *
 * Deliberately the same vocabulary as the shell skeleton: one card grid and one
 * list, in the Sovereign Ledger spacing, so a split-out section arrives where
 * the reader expects it instead of flashing an empty pane. It is a polite live
 * region, so assistive tech hears "Loading <section>" rather than silence.
 */
export function SectionSkeleton({ label }: { label: string }) {
  return (
    <div className="zf-section-skel" role="status" aria-live="polite" aria-busy="true">
      <span className="zf-sr-only">Loading {label}</span>
      <div className="zf-skel-cards" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="zf-skel-card">
            <Skeleton width="45%" height={11} radius={4} />
            <Skeleton width="70%" height={30} radius={8} />
            <Skeleton width="38%" height={11} radius={4} />
          </div>
        ))}
      </div>
      <div className="zf-skel-card" aria-hidden="true">
        <Skeleton width="28%" height={18} radius={6} />
        <SkeletonText lines={2} widths={["64%", "48%"]} />
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="zf-skel-row">
            <Skeleton width={36} height={36} radius={999} />
            <Skeleton width="40%" height={12} radius={4} />
            <Skeleton width="20%" height={12} radius={4} />
            <Skeleton width={72} height={14} radius={4} style={{ marginLeft: "auto" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default SectionSkeleton;
