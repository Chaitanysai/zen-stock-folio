import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Task 4 — the calendar's layout at each width the brief names.
 *
 * These assertions are made against the real stylesheet, not against a copy of
 * its rules. The requirements are about what the *cascade* does at a width, and
 * only the stylesheet can answer that; a test holding its own duplicate of the
 * breakpoints would pass while the shipped CSS drifted away from it.
 *
 * jsdom has no layout engine, so nothing here measures a rendered box. What it
 * checks is the structural fact behind each measured outcome: at 1024 the
 * columns collapse to one, below 640 the cell drops its percentage text, and the
 * sheet takes over from the desktop panel. The pixel consequences of those rules
 * are confirmed separately in a real browser.
 */

const STYLESHEET = readFileSync(resolve(__dirname, "../../styles/dashboard.css"), "utf8");

/**
 * The Market Calendar's own section of the stylesheet.
 *
 * The dashboard stylesheet carries rules for many screens and has its own
 * `@media (max-width: 640px)` block for the charts grid earlier in the file.
 * The calendar's breakpoints are asserted against the calendar's section only,
 * so a same-query block elsewhere in the cascade cannot shadow them.
 */
const CALENDAR_START = STYLESHEET.indexOf("Market Calendar — month heat grid");
if (CALENDAR_START === -1) throw new Error("Market Calendar section missing from dashboard.css");
const CALENDAR_CSS = STYLESHEET.slice(CALENDAR_START);

/** The declarations of every rule whose selector text contains `needle`,
 * concatenated, so a value can be asserted without pinning the exact selector. */
const rulesMatching = (needle: string): string => {
  const out: string[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(CALENDAR_CSS)) !== null) {
    if (m[1].includes(needle)) out.push(m[2]);
  }
  return out.join("\n");
};

/** The body of the single `@media` block beginning at `start`. */
const bodyAt = (start: number): string => {
  const open = CALENDAR_CSS.indexOf("{", start);
  let depth = 0;
  for (let j = open; j < CALENDAR_CSS.length; j += 1) {
    if (CALENDAR_CSS[j] === "{") depth += 1;
    else if (CALENDAR_CSS[j] === "}") {
      depth -= 1;
      if (depth === 0) return CALENDAR_CSS.slice(open + 1, j);
    }
  }
  throw new Error("unterminated @media block");
};

/**
 * Every `@media` block whose condition contains `condition`, concatenated.
 *
 * A breakpoint is often expressed by more than one block — the sheet swap and
 * the column collapse are two separate `@media (max-width: 1024px)` rules, and
 * `indexOf` would silently return only the first. Reading them all is what makes
 * an assertion about "at 1024" true of the whole cascade.
 */
const mediaBlocks = (condition: string): string => {
  const out: string[] = [];
  let from = 0;
  for (;;) {
    const start = CALENDAR_CSS.indexOf(condition, from);
    if (start === -1) break;
    out.push(bodyAt(start));
    from = start + condition.length;
  }
  return out.join("\n");
};

/** A single `@media` block, for a breakpoint that must be stated once. */
const mediaBlock = (condition: string): string => {
  const start = CALENDAR_CSS.indexOf(condition);
  expect(start, `no @media block for ${condition}`).toBeGreaterThan(-1);
  return bodyAt(start);
};

describe("Market calendar responsive layout (4)", () => {
  it("caps desktop cells at 60px (444px grid) and aligns the summary beside it without a gap", () => {
    expect(CALENDAR_CSS).toMatch(/\.zf-mc\s*\{[^}]*--mc-cell-max:\s*60px/);
    expect(CALENDAR_CSS).toMatch(
      /\.zf-mc\s*\{[^}]*--mc-grid-max:\s*calc\(7 \* var\(--mc-cell-max\) \+ 6 \* var\(--mc-gap\)\)/,
    );

    // 1440 keeps two columns: the capped calendar grid, then the summary beside it.
    expect(rulesMatching(".zf-mc-main")).toMatch(
      /grid-template-columns:\s*minmax\(0,\s*var\(--mc-grid-max\)\)\s+minmax\(268px,\s*340px\)/,
    );
    expect(rulesMatching(".zf-mc-grid-wrap")).toMatch(/max-width:\s*var\(--mc-grid-max\)/);

    // At 1024 and below it collapses to a centered, compact single column matching
    // the capped grid width, and loading skeletons center to match so the page
    // does not jump when data loads.
    const collapse = mediaBlocks("@media (max-width: 1024px)");
    expect(collapse).toMatch(
      /\.zf-mc-main\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*var\(--mc-grid-max\)\)/,
    );
    expect(collapse).toMatch(/\.zf-mc-main\s*\{[^}]*justify-content:\s*center/);
    expect(collapse).toMatch(/\.zf-mc-body-state\s+\.zf-mc-grid-wrap\s*\{[^}]*margin-inline:\s*auto/);
  });

  it("moves the detail out of the panel and into the sheet below the breakpoint", () => {
    // One surface or the other, never both, and never neither: the desktop panel
    // is hidden and the sheet revealed at the same breakpoint the columns
    // collapse at, so the interaction and the layout change together.
    const collapse = mediaBlocks("@media (max-width: 1024px)");
    expect(collapse).toMatch(/\.zf-mc-detail\s*\{\s*display:\s*none/);
    expect(collapse).toMatch(/\.zf-mc-sheet\s*\{\s*display:\s*block/);
  });

  it("drops the in-cell percentage once seven columns cannot carry it legibly", () => {
    // Below 640 the cell keeps its day number and its accessible label but sheds
    // the printed percentage, which is the honest response to a ~42px cell: the
    // detail panel and the label still state the figure, so the number is
    // relocated rather than lost.
    const narrow = mediaBlock("@media (max-width: 640px)");
    expect(narrow).toMatch(/\.zf-mc-change\s*\{\s*display:\s*none/);
    // A pending session keeps its marker visible — it is the one state whose
    // whole message is "no figure yet", so hiding its text would erase it.
    expect(narrow).toMatch(/\.zf-mc-cell--pending\s+\.zf-mc-change\s*\{\s*display:\s*block/);
    // Mobile retains the 42px sizing intent and lets the grid fit available width.
    expect(narrow).toMatch(/--mc-cell:\s*42px/);
    expect(narrow).toMatch(/\.zf-mc-main\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    expect(narrow).toMatch(/\.zf-mc-grid-wrap\s*\{[^}]*max-width:\s*100%/);
  });

  it("lets the index selector wrap instead of overflowing the bar", () => {
    // At 360 four index chips cannot sit on one line. Wrapping is what keeps the
    // page free of horizontal scroll; shrinking the text would trade an overflow
    // for an unreadable control.
    expect(rulesMatching(".zf-mc-index")).toMatch(/flex-wrap:\s*wrap/);
  });

  it("never lets the desktop detail reach a cell, at any width", () => {
    // The panel is a static block inside the grid column, so it cannot be
    // positioned over the cells at all. It must not carry sticky or absolute
    // positioning, and it must be hidden entirely once the sheet takes over.
    const detail = rulesMatching(".zf-mc-detail");
    expect(detail).not.toMatch(/position:\s*(sticky|fixed)/);
    expect(STYLESHEET).not.toMatch(/\.zf-mc-detail\s*\{[^}]*position:\s*absolute/);
  });

  it("keeps the sheet's copy of the detail free of doubled card chrome", () => {
    // The sheet is already a bordered surface; the detail inside it must drop its
    // own border and background or the two read as nested panels.
    const inSheet = rulesMatching(".zf-mc-sheet-body .zf-mc-detail");
    expect(inSheet).toMatch(/border:\s*0/);
    expect(inSheet).toMatch(/background:\s*transparent/);
  });
});
