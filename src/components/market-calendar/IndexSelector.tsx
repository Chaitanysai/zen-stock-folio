/**
 * The index selector: four indices, one selected, always.
 *
 * A radio group in behaviour, not in markup shape: the buttons form one
 * `radiogroup` with `aria-checked`, because "which index am I looking at" is
 * exactly one choice and a screen reader should hear it that way. The selected
 * index drives the currency, the grouping and the exchange calendar downstream,
 * so this component owns state and nothing else.
 *
 * Every id offered here comes from the registry, and the registry order *is*
 * display order — there is no second list in this file to drift out of step.
 */

import { INDEX_DISPLAY, type IndexDisplay } from "@/lib/market/indexRegistry";

export interface IndexSelectorProps {
  /** Every index the user may choose. Defaults to the whole registry. */
  options?: readonly IndexDisplay[];
  selectedId: string;
  onSelect: (indexId: string) => void;
  /** Rendered above the group; names what the buttons choose between. */
  label?: string;
  disabled?: boolean;
}

export const IndexSelector = ({
  options = INDEX_DISPLAY,
  selectedId,
  onSelect,
  label = "Index",
  disabled = false,
}: IndexSelectorProps) => (
  <div className="zf-mc-index" role="radiogroup" aria-label={label}>
    {options.map((display) => {
      const selected = display.id === selectedId;
      return (
        <button
          key={display.id}
          type="button"
          role="radio"
          aria-checked={selected}
          // The visible text is the short name; the label names the currency
          // too, so the choice is unambiguous when short names are similar.
          aria-label={`${display.name} (${display.currency})`}
          className={`zf-mc-index-btn${selected ? " zf-mc-index-btn--on" : ""}`}
          data-index={display.id}
          disabled={disabled}
          onClick={() => {
            if (!selected) onSelect(display.id);
          }}
        >
          {display.shortName}
        </button>
      );
    })}
  </div>
);

export default IndexSelector;
