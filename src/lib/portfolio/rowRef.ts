import type { PortfolioStock } from "@/data/sampleData";
import { positionKey } from "./valuation";

/**
 * Identity of one stored row.
 *
 * `market:ticker` names an instrument, and several rows can share it: separate
 * lots, a sold lot and its re-entry, or an accidental duplicate. Editing or
 * deleting by instrument key therefore touched every lot of that instrument.
 * A row reference adds the row's position among rows with the same instrument
 * key, so an action reaches exactly the row the user chose. The reference is
 * derived from current state at the time of the action and is never stored.
 */
export const rowRef = (stocks: readonly PortfolioStock[], index: number): string => {
  const key = positionKey(stocks[index]);
  let ordinal = 0;
  for (let i = 0; i < index; i++) if (positionKey(stocks[i]) === key) ordinal += 1;
  return `${key}#${ordinal}`;
};

/** Index of the row named by `ref`, or -1. A bare instrument key resolves only when unambiguous. */
export const findRow = (stocks: readonly PortfolioStock[], ref: string): number => {
  const hash = ref.lastIndexOf("#");
  if (hash < 0) {
    const matches = stocks.flatMap((s, i) => (positionKey(s) === ref ? [i] : []));
    return matches.length === 1 ? matches[0] : -1;
  }
  const key = ref.slice(0, hash);
  const ordinal = Number(ref.slice(hash + 1));
  if (!Number.isInteger(ordinal) || ordinal < 0) return -1;
  let seen = 0;
  for (let i = 0; i < stocks.length; i++) {
    if (positionKey(stocks[i]) !== key) continue;
    if (seen === ordinal) return i;
    seen += 1;
  }
  return -1;
};
