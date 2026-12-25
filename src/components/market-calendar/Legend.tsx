/**
 * The legend: the five heat steps plus every non-result state.
 *
 * Its job is to be *exhaustive*, not decorative. A colour scale whose legend
 * omits a state the grid can render is worse than no legend at all, because it
 * implies the missing state means nothing. `legendEntries` enumerates from the
 * same unions the grid uses, and `legend.test.ts` asserts each one has a swatch
 * the stylesheet actually defines.
 *
 * Direction is carried by hue, so the swatches alone cannot convey it — each
 * entry states its meaning in words ("Larger gain", "Smaller loss") and the
 * grid prints a signed percentage in every cell. Hue is reinforcement here, not
 * the only channel.
 */

import { legendEntries } from "./legendEntries";

export const Legend = () => {
  const entries = legendEntries();
  const scale = entries.filter((entry) => entry.group === "scale");
  const rest = entries.filter((entry) => entry.group !== "scale");

  return (
    <div className="zf-mc-legend" aria-label="Calendar legend">
      <div className="zf-mc-legend-group">
        <span className="zf-mc-legend-cap">Daily change</span>
        {scale.map((entry) => (
          <span className="zf-mc-legend-item" key={entry.visual}>
            <span className={`zf-mc-swatch zf-mc-swatch--${entry.visual}`} aria-hidden="true" />
            {entry.text}
          </span>
        ))}
      </div>

      <div className="zf-mc-legend-group">
        <span className="zf-mc-legend-cap">No session result</span>
        {rest.map((entry) => (
          <span className="zf-mc-legend-item" key={entry.visual}>
            <span className={`zf-mc-swatch zf-mc-swatch--${entry.visual}`} aria-hidden="true" />
            {entry.text}
          </span>
        ))}
      </div>
    </div>
  );
};

export default Legend;
