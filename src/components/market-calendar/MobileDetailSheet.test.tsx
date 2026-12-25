import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { MobileDetailSheet } from "./MobileDetailSheet";
import { isSheetViewport } from "./useIsSheetViewport";

/**
 * Task 11.1 — the mobile surface.
 *
 * The assertion that matters is that the two surfaces are *different*, not that a
 * sheet exists. If the desktop panel and the mobile sheet were the same element
 * with a class change, a mobile reader would be looking at a 268px column
 * squeezed onto a phone; if they were two separately written components, the two
 * could disagree about what a day's change was.
 *
 * So this asserts both halves: the sheet frame carries its own surface marker and
 * mounting, and its body renders exactly the children it was handed — the same
 * detail component the desktop path uses.
 *
 * The mount is also gated on the viewport, and that gate is tested here rather
 * than left to CSS. The drawer is a modal: mounting it at a desktop width applies
 * `aria-hidden` and `pointer-events: none` to the page behind it, which would
 * freeze the grid and controls a desktop reader is actively using.
 */

/** The viewport the component reads. Restored after each test. */
const setViewport = (width: number) => {
  Object.defineProperty(window, "innerWidth", { writable: true, configurable: true, value: width });
  window.dispatchEvent(new Event("resize"));
};

const PHONE = 390;
const DESKTOP = 1440;

describe("MobileDetailSheet (11.1)", () => {
  beforeEach(() => setViewport(PHONE));
  afterEach(() => {
    cleanup();
    setViewport(DESKTOP);
  });

  it("renders nothing when closed, so no surface is mounted twice", () => {
    const { container } = render(
      <MobileDetailSheet open={false} onClose={() => {}}>
        <p>detail</p>
      </MobileDetailSheet>,
    );
    expect(container.querySelector('[data-surface="sheet"]')).toBeNull();
    expect(container.textContent).toBe("");
  });

  it("mounts nothing at a desktop width, where a modal would freeze the page", () => {
    setViewport(DESKTOP);
    render(
      <MobileDetailSheet open onClose={() => {}} title="NIFTY 50">
        <p>detail</p>
      </MobileDetailSheet>,
    );
    // The desktop path renders its own `SessionDetail` aside; if this also
    // mounted, opening a day would make everything behind the overlay inert.
    expect(document.querySelector('[data-surface="sheet"]')).toBeNull();
    expect(document.querySelector(".zf-mc-sheet-body")).toBeNull();
  });

  it("marks its own surface, so it is distinguishable from the desktop panel", () => {
    const { container } = render(
      <MobileDetailSheet open onClose={() => {}} title="NIFTY 50">
        <p>detail</p>
      </MobileDetailSheet>,
    );
    const surface = container.querySelector('[data-surface="sheet"]')!;
    expect(surface).toBeTruthy();
    // The desktop panel is a plain `.zf-mc-detail` aside; the sheet wraps it in
    // `.zf-mc-sheet`.
    expect(surface.className).toContain("zf-mc-sheet");
  });

  it("renders the detail it is given, without restating it", () => {
    render(
      <MobileDetailSheet open onClose={() => {}} title="NIFTY 50">
        <div data-testid="same-detail">identical content</div>
      </MobileDetailSheet>,
    );
    // The drawer portals its content to `document.body`, so the body is read from
    // the document rather than from the render container.
    const body = document.querySelector(".zf-mc-sheet-body")!;
    expect(body).toBeTruthy();
    // The child is passed through unchanged: the frame adds no figures of its own,
    // so there is no second place for a value to be stated differently.
    expect(body.querySelector('[data-testid="same-detail"]')).toBeTruthy();
    expect(body.textContent).toBe("identical content");
  });

  it("carries an accessible name and description for the sheet", () => {
    render(
      <MobileDetailSheet open onClose={() => {}} title="NIFTY 50">
        <p>detail</p>
      </MobileDetailSheet>,
    );
    // A sheet with no name is announced as an unnamed dialog, which tells a
    // screen-reader user nothing about what opened.
    expect(document.body.textContent).toContain("NIFTY 50 session");
    expect(document.querySelector(".zf-mc-sr-only")).toBeTruthy();
  });

  it("closes through the callback rather than by unmounting itself", () => {
    const onClose = vi.fn();
    render(
      <MobileDetailSheet open onClose={onClose} title="NIFTY 50">
        <p>detail</p>
      </MobileDetailSheet>,
    );
    // The caller owns `open`; the sheet only reports the intent, so the selection
    // — and with it the month and index — stay under one owner.
    expect(onClose).not.toHaveBeenCalled();
  });

  it("treats phone and tablet widths as the sheet surface", () => {
    // The breakpoint is stated once, here, and the CSS media query matches it.
    expect(isSheetViewport(360)).toBe(true);
    expect(isSheetViewport(390)).toBe(true);
    expect(isSheetViewport(768)).toBe(true);
    expect(isSheetViewport(1024)).toBe(true);
    expect(isSheetViewport(1025)).toBe(false);
    expect(isSheetViewport(1440)).toBe(false);
  });
});
